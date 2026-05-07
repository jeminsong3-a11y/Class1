// Copyright (c) Microsoft Corporation.
// Shell Nucleus Notification Manager (L2 shell-core)
//
// Owns a single WebSocket connection to Nucleus and manages subscriptions
// with spec-based dedup. Views subscribe via postMessage; the manager routes
// events only to callbacks registered for the matching subscription ID.
//
// Usage (shell-side, loaded in shell HTML):
//   <script src="/static/shell-core/shell-nucleus-notifications.js"></script>
//   ShellNucleus.init();   // call once after __nucleusBaseUrl is available
//
// Views subscribe via postMessage (see view-lib/nucleus-subscribe.js).

(function () {
    'use strict';

    // ── Spec hashing ────────────────────────────────────────────
    // Deterministic key from a subscription spec so identical requests
    // from different frames resolve to the same Nucleus subscription.

    function hashSpec(spec) {
        var entities = (spec.entities || []).slice().sort();
        var events = (spec.events || []).slice().sort();
        var key = 'e:' + entities.join(',') + '|v:' + events.join(',');
        if (spec.batch) {
            key += '|b:' + (spec.batch.size || 0) + ':' + (spec.batch.intervalMs || 0);
        }
        return key;
    }

    // ── State ───────────────────────────────────────────────────
    // _subs: specHash -> { nucleusId, spec, expiration, renewTimer, callbacks: Map<callbackId, {source, callback}> }
    var _subs = {};
    var _ws = null;
    var _wsReconnectTimer = null;
    var _wsReconnectDelay = 1000;
    var _maxReconnectDelay = 30000;
    var _nextCallbackId = 1;
    var _initialized = false;

    // ── Nucleus HTTP helpers ────────────────────────────────────

    function _nucleusSubscribeUrl() {
        return '/Subscriptions';
    }

    function _nucleusUnsubscribeUrl(nucleusId) {
        return '/Subscriptions/' + encodeURIComponent(nucleusId);
    }

    function _nucleusRenewUrl(nucleusId) {
        return '/Subscriptions/' + encodeURIComponent(nucleusId) + '/Renew';
    }

    function _postJson(url, body) {
        return fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        }).then(function (r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        });
    }

    // ── Subscription lifecycle ──────────────────────────────────

    function _createNucleusSubscription(spec) {
        var body = { entities: spec.entities, events: spec.events };
        if (spec.batch) body.batch = spec.batch;
        return _postJson(_nucleusSubscribeUrl(), body);
    }

    function _deleteNucleusSubscription(nucleusId) {
        return fetch(_nucleusUnsubscribeUrl(nucleusId), { method: 'DELETE' }).catch(function () {});
    }

    function _renewNucleusSubscription(nucleusId) {
        return _postJson(_nucleusRenewUrl(nucleusId), {});
    }

    function _scheduleRenewal(specHash, entry) {
        if (entry.renewTimer) clearTimeout(entry.renewTimer);
        if (!entry.expiration) return;

        var expiresAt = new Date(entry.expiration).getTime();
        var now = Date.now();
        // Renew at 80% of the TTL to avoid expiration races
        var delay = Math.max((expiresAt - now) * 0.8, 5000);

        entry.renewTimer = setTimeout(function () {
            _renewNucleusSubscription(entry.nucleusId)
                .then(function (data) {
                    entry.expiration = data.expiration;
                    _scheduleRenewal(specHash, entry);
                })
                .catch(function () {
                    // Renewal failed — resubscribe from scratch
                    _resubscribe(specHash, entry);
                });
        }, delay);
    }

    function _resubscribe(specHash, entry) {
        _createNucleusSubscription(entry.spec)
            .then(function (data) {
                entry.nucleusId = data.id;
                entry.expiration = data.expiration;
                _scheduleRenewal(specHash, entry);
                _sendSubscriptionActive(entry.nucleusId);
            })
            .catch(function () {
                // Retry after a delay — store timer so destroy()/unsubscribe can cancel
                entry.retryTimer = setTimeout(function () {
                    entry.retryTimer = null;
                    _resubscribe(specHash, entry);
                }, 5000);
            });
    }

    // ── WebSocket ───────────────────────────────────────────────

    function _buildWsUrl() {
        var base = window.__nucleusBaseUrl || '';
        var wsToken = window.__nucleusWsToken || '';
        if (!base) return null;

        // Convert http(s) to ws(s)
        var wsBase = base.replace(/^http/, 'ws');
        return wsBase + '/WebSocket/Notifications?authToken=' + encodeURIComponent(wsToken);
    }

    function _connectWs() {
        if (_ws && _ws.readyState <= 1) return; // CONNECTING or OPEN

        var url = _buildWsUrl();
        if (!url) {
            // Nucleus not ready yet — retry
            if (_wsReconnectTimer) clearTimeout(_wsReconnectTimer);
            _wsReconnectTimer = setTimeout(_connectWs, _wsReconnectDelay);
            return;
        }

        _ws = new WebSocket(url);

        _ws.onopen = function () {
            console.log('[nucleus-notify] ws connected');
            _wsReconnectDelay = 1000; // reset backoff

            // Activate all existing subscriptions on the new connection
            Object.keys(_subs).forEach(function (specHash) {
                var entry = _subs[specHash];
                if (entry.nucleusId) {
                    _sendSubscriptionActive(entry.nucleusId);
                }
            });
        };

        _ws.onmessage = function (evt) {
            try {
                var msg = JSON.parse(evt.data);
                _dispatchEvents(msg);
            } catch (e) {
                console.warn('[nucleus-notify] parse error:', e);
            }
        };

        _ws.onclose = function () {
            console.log('[nucleus-notify] ws closed, reconnecting in ' + _wsReconnectDelay + 'ms');
            _ws = null;
            _wsReconnectTimer = setTimeout(_connectWs, _wsReconnectDelay);
            _wsReconnectDelay = Math.min(_wsReconnectDelay * 2, _maxReconnectDelay);
        };

        _ws.onerror = function () {}; // onclose fires after onerror
    }

    function _sendSubscriptionActive(nucleusId) {
        if (_ws && _ws.readyState === 1) {
            _ws.send(JSON.stringify({ type: 'subscriptionActive', subscriptionId: nucleusId }));
        }
    }

    // ── Event dispatch ──────────────────────────────────────────

    function _dispatchEvents(msg) {
        if (!msg.subscription || !msg.events) return;
        var nucleusId = msg.subscription.id;
        var events = msg.events;

        // Find the entry that matches this nucleusId
        var specHash = _findSpecHashByNucleusId(nucleusId);
        if (!specHash) return; // unknown subscription

        var entry = _subs[specHash];
        if (!entry) return;

        // Forward events to all registered callbacks for this subscription
        entry.callbacks.forEach(function (cb) {
            try {
                if (cb.source && cb.source.postMessage) {
                    cb.source.postMessage({
                        type: 'nucleus-event',
                        subscriptionId: nucleusId,
                        specHash: specHash,
                        events: events,
                        eventCount: msg.eventCount || events.length,
                    }, '*');
                }
            } catch (e) {
                // iframe may have been destroyed
            }
        });
    }

    function _findSpecHashByNucleusId(nucleusId) {
        var keys = Object.keys(_subs);
        for (var i = 0; i < keys.length; i++) {
            if (_subs[keys[i]].nucleusId === nucleusId) return keys[i];
        }
        return null;
    }

    // ── Subscribe / Unsubscribe (called from postMessage) ──────

    function subscribe(spec, source) {
        var specHash = hashSpec(spec);
        var callbackId = _nextCallbackId++;

        if (_subs[specHash]) {
            // Dedup: reuse existing Nucleus subscription, add callback
            _subs[specHash].callbacks.set(callbackId, { source: source });
            return callbackId;
        }

        // New subscription
        var newEntry = {
            nucleusId: null,
            spec: spec,
            expiration: null,
            renewTimer: null,
            callbacks: new Map(),
        };
        newEntry.callbacks.set(callbackId, { source: source });
        _subs[specHash] = newEntry;

        // Create on Nucleus
        _createNucleusSubscription(spec)
            .then(function (data) {
                newEntry.nucleusId = data.id;
                newEntry.expiration = data.expiration;
                _scheduleRenewal(specHash, newEntry);
                _sendSubscriptionActive(data.id);
            })
            .catch(function (err) {
                console.warn('[nucleus-notify] subscribe failed:', err);
                // Retry — store timer so destroy()/unsubscribe can cancel
                newEntry.retryTimer = setTimeout(function () {
                    newEntry.retryTimer = null;
                    _resubscribe(specHash, newEntry);
                }, 3000);
            });

        // Ensure WS is connected
        _connectWs();

        return callbackId;
    }

    function unsubscribe(callbackId) {
        var keys = Object.keys(_subs);
        for (var i = 0; i < keys.length; i++) {
            var entry = _subs[keys[i]];
            if (entry.callbacks.has(callbackId)) {
                entry.callbacks.delete(callbackId);
                if (entry.callbacks.size === 0) {
                    // Last consumer gone — clean up Nucleus subscription
                    if (entry.renewTimer) clearTimeout(entry.renewTimer);
                    if (entry.retryTimer) clearTimeout(entry.retryTimer);
                    if (entry.nucleusId) _deleteNucleusSubscription(entry.nucleusId);
                    delete _subs[keys[i]];
                }
                return;
            }
        }
    }

    // ── Shell-local subscribe (for shell-level consumers like status pill) ──

    function subscribeLocal(spec, callback) {
        var specHash = hashSpec(spec);
        var callbackId = _nextCallbackId++;

        // Create a synthetic "source" that invokes the callback directly
        var localSource = {
            postMessage: function (msg) {
                if (msg.type === 'nucleus-event') {
                    try { callback(msg.events); } catch (e) {}
                }
            }
        };

        if (_subs[specHash]) {
            _subs[specHash].callbacks.set(callbackId, { source: localSource });
            return callbackId;
        }

        var newEntry = {
            nucleusId: null,
            spec: spec,
            expiration: null,
            renewTimer: null,
            callbacks: new Map(),
        };
        newEntry.callbacks.set(callbackId, { source: localSource });
        _subs[specHash] = newEntry;

        _createNucleusSubscription(spec)
            .then(function (data) {
                newEntry.nucleusId = data.id;
                newEntry.expiration = data.expiration;
                _scheduleRenewal(specHash, newEntry);
                _sendSubscriptionActive(data.id);
            })
            .catch(function (err) {
                console.warn('[nucleus-notify] local subscribe failed:', err);
                newEntry.retryTimer = setTimeout(function () {
                    newEntry.retryTimer = null;
                    _resubscribe(specHash, newEntry);
                }, 3000);
            });

        _connectWs();

        return callbackId;
    }

    // ── Iframe lifecycle: clean up when iframes are removed ─────

    function _cleanupSource(source) {
        var keys = Object.keys(_subs);
        for (var i = 0; i < keys.length; i++) {
            var entry = _subs[keys[i]];
            var toRemove = [];
            entry.callbacks.forEach(function (cb, cbId) {
                if (cb.source === source) toRemove.push(cbId);
            });
            for (var j = 0; j < toRemove.length; j++) {
                entry.callbacks.delete(toRemove[j]);
            }
            if (entry.callbacks.size === 0) {
                if (entry.renewTimer) clearTimeout(entry.renewTimer);
                if (entry.nucleusId) _deleteNucleusSubscription(entry.nucleusId);
                delete _subs[keys[i]];
            }
        }
    }

    // ── PostMessage listener (subscribe, unsubscribe, and iframe unload) ──

    function _handleMessage(e) {
        if (!e.data) return;

        if (e.data.type === 'nucleus-subscribe') {
            var cbId = subscribe(e.data.spec, e.source);
            try {
                e.source.postMessage({
                    type: 'nucleus-subscribe-ack',
                    callbackId: cbId,
                    requestId: e.data.requestId,
                }, '*');
            } catch (err) {}
        }
        else if (e.data.type === 'nucleus-unsubscribe') {
            unsubscribe(e.data.callbackId);
        }
        else if (e.data.type === 'nucleus-unload') {
            _cleanupSource(e.source);
        }
    }

    // ── Init / Destroy ──────────────────────────────────────────

    function init() {
        if (_initialized) return;
        _initialized = true;
        window.addEventListener('message', _handleMessage);

        // Wait for Nucleus URL to be available before connecting
        if (window.__nucleusReady) {
            window.__nucleusReady.then(function () { _connectWs(); });
        } else if (window.__nucleusBaseUrl) {
            _connectWs();
        }
        // If neither is available yet, _connectWs will retry on its own
    }

    function destroy() {
        _initialized = false;
        window.removeEventListener('message', _handleMessage);
        if (_wsReconnectTimer) clearTimeout(_wsReconnectTimer);
        if (_ws) { _ws.onclose = null; _ws.close(); _ws = null; }

        // Clean up all subscriptions
        Object.keys(_subs).forEach(function (specHash) {
            var entry = _subs[specHash];
            if (entry.renewTimer) clearTimeout(entry.renewTimer);
            if (entry.retryTimer) clearTimeout(entry.retryTimer);
            if (entry.nucleusId) _deleteNucleusSubscription(entry.nucleusId);
        });
        _subs = {};
    }

    // ── Public API ──────────────────────────────────────────────

    window.ShellNucleus = {
        init: init,
        destroy: destroy,
        subscribe: subscribe,
        subscribeLocal: subscribeLocal,
        unsubscribe: unsubscribe,
        // Exposed for testing
        _hashSpec: hashSpec,
        _getSubs: function () { return _subs; },
        _getWs: function () { return _ws; },
        _cleanupSource: _cleanupSource,
        _dispatchEvents: _dispatchEvents,
    };

})();
