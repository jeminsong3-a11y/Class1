// Copyright (c) Microsoft Corporation.
/**
 * ViewLib.NucleusSubscribe — subscribe to Nucleus entity change notifications.
 *
 * Thin adapter for view iframes. Sends subscribe requests to the shell's
 * ShellNucleus notification manager via postMessage and routes incoming
 * events to the registered callback.
 *
 * Usage:
 *   <script src="/static/view-lib/nucleus-subscribe.js"></script>
 *
 *   var unsub = ViewLib.NucleusSubscribe({
 *       entities: ['GalleryItem'],
 *       events: ['ItemAdded', 'ItemUpdated'],
 *       batch: { size: 1000, intervalMs: 1000 },  // optional
 *   }, function(events) {
 *       // events: array of {name, entity: {name, id}, attributes}
 *   });
 *
 *   // Later, to unsubscribe:
 *   unsub();
 */
(function () {
    'use strict';

    if (!window.ViewLib) window.ViewLib = {};

    var _nextRequestId = 1;
    // _pending: requestId -> { callback }  (waiting for ack from shell)
    var _pending = {};
    // _active: callbackId -> { callback }  (confirmed subscriptions)
    var _active = {};
    var _listenerInstalled = false;

    function _installListener() {
        if (_listenerInstalled) return;
        _listenerInstalled = true;

        window.addEventListener('message', function (e) {
            if (!e.data || e.source !== window.parent) return;

            // Shell acknowledged our subscribe request — map callbackId to callback
            if (e.data.type === 'nucleus-subscribe-ack' && e.data.requestId != null) {
                var p = _pending[e.data.requestId];
                if (p) {
                    _active[e.data.callbackId] = { callback: p.callback };
                    delete _pending[e.data.requestId];
                }
            }

            // Event batch from shell — route to the right callback
            if (e.data.type === 'nucleus-event' && e.data.subscriptionId) {
                // All active callbacks whose subscription matches get the events.
                // The shell already scoped events to the subscription, so we
                // invoke all local callbacks for any nucleus-event we receive
                // (there's typically just one per spec in a given iframe).
                Object.keys(_active).forEach(function (cbId) {
                    try {
                        _active[cbId].callback(e.data.events);
                    } catch (err) {
                        console.warn('[nucleus-subscribe] callback error:', err);
                    }
                });
            }
        });

        // Notify shell on unload so it can clean up our subscriptions
        window.addEventListener('beforeunload', function () {
            try {
                window.parent.postMessage({ type: 'nucleus-unload' }, '*');
            } catch (err) {}
        });
    }

    /**
     * Subscribe to Nucleus notifications.
     *
     * @param {Object}   spec     - { entities: string[], events: string[], batch?: { size, intervalMs } }
     * @param {Function} callback - Called with an array of event objects for each batch.
     * @returns {Function} Unsubscribe function.
     */
    function nucleusSubscribe(spec, callback) {
        _installListener();

        var requestId = _nextRequestId++;
        _pending[requestId] = { callback: callback };

        // Send subscribe request to shell
        try {
            window.parent.postMessage({
                type: 'nucleus-subscribe',
                spec: spec,
                requestId: requestId,
            }, '*');
        } catch (e) {}

        // Return unsubscribe function
        var unsubscribed = false;
        return function () {
            if (unsubscribed) return;
            unsubscribed = true;

            // Find the callbackId for this request
            if (_pending[requestId]) {
                delete _pending[requestId];
                return;
            }
            var cbId = null;
            Object.keys(_active).forEach(function (id) {
                // Match by callback reference
                if (_active[id].callback === callback) cbId = id;
            });
            if (cbId !== null) {
                delete _active[cbId];
                try {
                    window.parent.postMessage({
                        type: 'nucleus-unsubscribe',
                        callbackId: parseInt(cbId, 10),
                    }, '*');
                } catch (e) {}
            }
        };
    }

    window.ViewLib.NucleusSubscribe = nucleusSubscribe;

})();
