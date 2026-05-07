// Copyright (c) Microsoft Corporation.
/**
 * vibe-telemetry.js (platform layer — L1)
 *
 * Self-contained IIFE. No imports — L1 rule.
 * Exposes window.vibeLog and window.vibeTelemetry.
 *
 * vibeLog    — structured log sink (verbose/info/warn/error/critical)
 * vibeTelemetry — QoS event sink with ring buffer + batched postMessage transport
 *
 * Must be loaded BEFORE webview2-bridge.js and log-ingest.js.
 */
(function () {
    'use strict';

    // Capture original console methods BEFORE any proxy wraps them
    var _origConsole = {
        log:   console.log.bind(console),
        warn:  console.warn.bind(console),
        error: console.error.bind(console),
    };

    // ── Ring buffer ──────────────────────────────────────────────────────────
    var RING_CAPACITY   = 256;
    var FLUSH_THRESHOLD = 200;   // immediate flush when size reaches this
    var MAX_BATCH       = 64;    // max entries per postMessage call

    // Pre-activation buffer (unbounded array, used before bridge is ready)
    var _preActivation = [];
    var _bridgeActive  = false;

    // History buffer — accumulates all entries independent of flush state.
    // Used exclusively by _logSnapshot() so tests can read entries even after
    // they've been drained from the ring (e.g. by _flushImmediate on errors).
    var HIST_CAPACITY = 512;
    var _hist = [];

    // Ring (only used after activation)
    var _ring    = new Array(RING_CAPACITY);
    var _head    = 0;  // next write slot
    var _tail    = 0;  // oldest unread slot
    var _size    = 0;
    var _dropped = 0;  // canary only — should never increment in normal operation

    var _flushScheduled = false;

    // ── Helpers ──────────────────────────────────────────────────────────────
    function _now() { return Date.now(); }

    function _canSend() {
        return _bridgeActive &&
               typeof window.chrome !== 'undefined' &&
               typeof window.chrome.webview !== 'undefined' &&
               typeof window.chrome.webview.postMessage === 'function';
    }

    // ── Enqueue ──────────────────────────────────────────────────────────────
    function _enqueue(entry) {
        // Always record in history (independent of ring/flush state)
        _hist.push(entry);
        if (_hist.length > HIST_CAPACITY) _hist.shift();

        if (!_bridgeActive) {
            _preActivation.push(entry);
            return;
        }

        if (_size >= RING_CAPACITY) {
            // Should never happen due to threshold flush, but defend anyway
            _dropped++;
            return;
        }

        _ring[_head] = entry;
        _head = (_head + 1) % RING_CAPACITY;
        _size++;

        if (_size >= FLUSH_THRESHOLD) {
            _flushImmediate();
        } else if (!_flushScheduled) {
            _scheduleFlush();
        }
    }

    // ── Flush ─────────────────────────────────────────────────────────────────
    function _drainBatch() {
        var batch = [];
        var count = Math.min(_size, MAX_BATCH);
        for (var i = 0; i < count; i++) {
            batch.push(_ring[_tail]);
            _ring[_tail] = undefined;
            _tail = (_tail + 1) % RING_CAPACITY;
            _size--;
        }
        return batch;
    }

    function _sendBatch(entries) {
        if (!_canSend() || entries.length === 0) return;
        try {
            window.chrome.webview.postMessage({
                type: 'web-telemetry',
                data: { dropped: _dropped, entries: entries }
            });
            _dropped = 0;
        } catch (e) {
            _origConsole.error('[vibe-telemetry] postMessage failed', e);
        }
    }

    function _flushImmediate() {
        // Drain the ring in MAX_BATCH chunks until below threshold
        while (_size > 0 && _canSend()) {
            var batch = _drainBatch();
            try {
                _sendBatch(batch);
            } catch (e) {
                // Re-enqueue the batch if sending fails
                for (var i = 0; i < batch.length; i++) {
                    _enqueue(batch[i]);
                }
                throw e; // Re-throw the error after re-enqueuing
            }
        }
    }

    function _flush() {
        _flushScheduled = false;
        if (!_canSend()) return;
        _sendBatch(_drainBatch());
        // If entries remain, reschedule
        if (_size > 0) {
            _scheduleFlush();
        }
    }

    function _scheduleFlush() {
        if (_flushScheduled) return;
        _flushScheduled = true;
        if (typeof requestIdleCallback === 'function') {
            requestIdleCallback(_flush, { timeout: 2000 });
        } else {
            setTimeout(_flush, 2000);
        }
    }

    // Flush on tab hide / suspend
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'hidden') {
            _flushImmediate();
        }
    });

    // ── Bridge activation ────────────────────────────────────────────────────
    function _onBridgeActivated() {
        _bridgeActive = true;
        // Drain pre-activation buffer into ring (which will flush immediately if large)
        var pre = _preActivation.splice(0);
        for (var i = 0; i < pre.length; i++) {
            _enqueue(pre[i]);
        }
        // Flush whatever is now in the ring
        _flushImmediate();
    }

    // ── vibeLog ───────────────────────────────────────────────────────────────
    function _log(level, component, message) {
        // Always emit to original console
        var consoleMethod = (level === 'warn') ? _origConsole.warn
                          : (level === 'error' || level === 'critical') ? _origConsole.error
                          : _origConsole.log;
        consoleMethod('[' + component + '] ' + message);

        var entry = { k: 'log', t: _now(), lvl: level, cmp: component, msg: message };

        // error/critical: flush immediately after enqueue
        if (level === 'error' || level === 'critical') {
            _enqueue(entry);
            _flushImmediate();
        } else {
            _enqueue(entry);
        }
    }

    window.vibeLog = {
        verbose:  function (cmp, msg) { _log('verbose',  cmp, msg); },
        info:     function (cmp, msg) { _log('info',     cmp, msg); },
        warn:     function (cmp, msg) { _log('warn',     cmp, msg); },
        error:    function (cmp, msg) { _log('error',    cmp, msg); },
        critical: function (cmp, msg) { _log('critical', cmp, msg); },
    };

    // ── vibeTelemetry ─────────────────────────────────────────────────────────
    var ResultType = Object.freeze({
        Success:           'Success',
        ExpectedFailure:   'ExpectedFailure',
        UnexpectedFailure: 'UnexpectedFailure',
    });

    var _validResultTypes = { Success: true, ExpectedFailure: true, UnexpectedFailure: true };

    function _send(opts) {
        if (!opts || !opts.scenario || !opts.component || !opts.apiName || !opts.resultType) {
            _log('error', 'vibeTelemetry', 'send() called with missing required fields');
            return;
        }
        if (!_validResultTypes[opts.resultType]) {
            _log('error', 'vibeTelemetry', 'send() called with invalid resultType: ' + opts.resultType);
            return;
        }

        // Every telemetry event also logs
        _log('info', opts.component,
            opts.apiName + ' ' + opts.resultType +
            (opts.duration != null ? ' (' + opts.duration + 'ms)' : '') +
            ' [scenario=' + opts.scenario + ' rc=' + (opts.resultCode || 0) + ']');

        var entry = {
            k:   'qos',
            t:   _now(),
            s:   opts.scenario,
            cmp: opts.component,
            api: opts.apiName,
            rt:  opts.resultType,
            rc:  opts.resultCode != null ? String(opts.resultCode) : '',
        };
        if (opts.duration != null) {
            entry.dur = opts.duration;
        }

        // Failures flush immediately
        if (opts.resultType !== 'Success') {
            _enqueue(entry);
            _flushImmediate();
        } else {
            _enqueue(entry);
        }
    }

    window.vibeTelemetry = {
        ResultType: ResultType,
        send:       _send,

        // Internal hook called by webview2-bridge on activation
        _onBridgeActivated: _onBridgeActivated,

        // Test surface (always available — E2E tests use these)
        _flush:    function () { _flushImmediate(); },
        _dropped:  function () { return _dropped; },
        _logSnapshot: function () {
            // Returns all entries from the history buffer (never cleared on flush).
            // This allows tests to inspect entries regardless of when the ring
            // was last drained to C++.
            return _hist.slice();
        },
    };

})();
