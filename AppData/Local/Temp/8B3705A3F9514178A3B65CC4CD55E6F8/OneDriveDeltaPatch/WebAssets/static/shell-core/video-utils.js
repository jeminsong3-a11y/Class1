// Copyright (c) Microsoft Corporation.
// ─── Video Utilities (L2) ───────────────────────────────────────────────────
// Shared helpers for video content URL construction and LeanPlayer creation.
// Used by one-up.js (L2) and shell-details.js (L3).

/**
 * Check whether a video item needs DASH streaming (vs progressive).
 * True for dehydrated items (local placeholder, content in cloud) and
 * cloud-only items (no local file at all — has driveId but no fileSystemId).
 */
// eslint-disable-next-line no-unused-vars -- called from one-up.js, webgl2-timeline.js
function videoNeedsDash(photo) {
    if (photo.isDehydrated || photo.placeholderState === 1) return true;
    // Cloud-only: has a cloud driveId but no local fileSystemId
    if (photo.driveId && !photo.fileSystemId && !photo.localId) return true;
    return false;
}

/**
 * Build a Nucleus content URL from a photo/video object.
 * Cloud items:  /SharePoint/_api/v2.1/drives/{driveId}/items/{driveItemId}/content
 * Local items:  /SharePoint/_api/v2.1/drives/local/items/LocalId_{N}/content
 * Returns null if no valid URL can be constructed.
 */
// eslint-disable-next-line no-unused-vars -- called from one-up.js, shell-details.js
function videoContentUrl(photo) {
    var driveItemId = photo.driveItemId || photo.id;
    var driveId = photo.driveId || null;
    if (!driveId && typeof driveItemId === 'string') {
        var bang = driveItemId.indexOf('!');
        if (bang > 0) driveId = driveItemId.slice(0, bang).toLowerCase();
    }
    // Use absolute photosapi.od4 origin because <video> element requests bypass
    // od4-fetch.js interception — they must go directly through the C++ proxy.
    var base = 'http://photosapi.od4/SharePoint/_api/v2.1/drives/';
    if (typeof driveItemId === 'string' && driveItemId.indexOf('lid:') === 0) {
        return base + 'local/items/LocalId_' + driveItemId.slice(4) + '/content';
    }
    if (driveId && driveItemId) {
        var siteUrl = 'https://my.microsoftpersonalcontent.com/personal/' + driveId.toLowerCase();
        return base + driveId + '/items/' + driveItemId + '/content?siteUrl=' + encodeURIComponent(siteUrl);
    }
    return null;
}

/**
 * Build a direct SPO DASH manifest URL for dehydrated/cloud-only videos.
 * Goes to onedrive.live.com (the SPO download origin used by the old web app).
 * The C++ proxy intercepts and forwards with CORS headers.
 * Returns null if no valid URL can be constructed.
 */
// eslint-disable-next-line no-unused-vars -- called from one-up.js
function videoDashUrl(photo) {
    var driveItemId = photo.driveItemId || photo.id;
    var driveId = photo.driveId || null;
    if (!driveId && typeof driveItemId === 'string') {
        var bang = driveItemId.indexOf('!');
        if (bang > 0) driveId = driveItemId.slice(0, bang).toLowerCase();
    }
    if (!driveId || !driveItemId) return null;
    return 'https://onedrive.live.com/personal/' + driveId.toLowerCase() +
        '/_api/v2.1/drives/' + driveId + '/items/' + driveItemId +
        '/content?format=dash&pretranscode=0&transcodeahead=0&part=index&ccat=2';
}

/**
 * Get a DASH engine factory via WebView2 bridge auth, then call the callback.
 * Shared by createVideoPlayer (details pane) and one-up _loadPlayer.
 * @param {function} onFactory - Called with (engineFactory) when auth succeeds.
 * @param {function} onError - Called with (errorMsg) on failure.
 */
// eslint-disable-next-line no-unused-vars -- called from one-up.js
function getDashEngineFactory(onFactory, onError) {
    var wv = (window.chrome && window.chrome.webview) || (window.top && window.top.chrome && window.top.chrome.webview);
    if (!wv) { onError("This video can't be played right now"); return null; }
    var authId = 'dash-auth-' + Date.now();
    var authHandler = function (e) {
        if (e.data && e.data.id === authId && e.data.type === 'result') {
            wv.removeEventListener('message', authHandler);
            if (e.data.data && e.data.data.result === 'token') {
                var token = e.data.data.token;
                onFactory(function () {
                    return LeanPlayerCore.dashlingPlaybackEngineDefinition.factory({
                        getManifestUrl: function (videoId) { return videoId; },
                        getRequestParametersAsync: function (reqUrl, requestType) {
                            var headers = {};
                            if (requestType === 'manifest') {
                                headers['Authorization'] = 'Bearer ' + token;
                                headers['Prefer'] = 'noredirect';
                            }
                            return Promise.resolve({ url: reqUrl, headers: headers });
                        }
                    });
                });
            } else {
                onError("This video can't be played right now");
            }
        }
    };
    wv.addEventListener('message', authHandler);
    wv.postMessage({ type: 'command', id: authId, data: { command: 'authenticate', resource: 'onedrive.readwrite' } });
    return { handler: authHandler, wv: wv };
}

/**
 * Create a LeanPlayer instance inside a host element for a given photo/video.
 *
 * @param {HTMLElement} hostElement - Container that LeanPlayer renders into.
 * @param {object} photo - Photo object with driveItemId/driveId/id, width, height.
 * @param {object} [opts]
 * @param {number} [opts.width]   - Player width (default: photo.width or 320).
 * @param {number} [opts.height]  - Player height (default: photo.height or 240).
 * @param {boolean} [opts.muted]  - Start muted (default: true).
 * @param {boolean} [opts.autoplay] - Auto-play on creation (default: false).
 * @param {function} [opts.onReady] - Called when first frames render.
 * @param {function} [opts.onError] - Called with error message string.
 * @returns {{ destroy: function, player: object }|null} Handle, or null if URL invalid.
 */
// eslint-disable-next-line no-unused-vars -- called from shell-details.js
function createVideoPlayer(hostElement, photo, opts) {
    var isDehydrated = videoNeedsDash(photo);
    var url = isDehydrated ? videoDashUrl(photo) : videoContentUrl(photo);
    if (!url) return null;

    opts = opts || {};
    var w = opts.width || photo.width || 320;
    var h = opts.height || photo.height || 240;
    var muted = opts.muted !== false;
    var failed = false;
    var pollInterval = null;
    var fallbackTimer = null;
    var leanPlayer = null;

    var UNSUPPORTED_MSG = "OneDrive doesn't support playing this video";
    var SERVER_ERROR_MSG = "This video can't be played right now";

    function cleanup() {
        if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
        if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
    }

    function showError(msg) {
        if (failed) return;
        failed = true;
        cleanup();
        if (leanPlayer) { try { leanPlayer.destroy(); } catch (e) {} leanPlayer = null; }
        hostElement.innerHTML = '';
        var div = document.createElement('div');
        div.className = 'video-unsupported';
        div.textContent = msg;
        hostElement.appendChild(div);
        if (opts.onError) opts.onError(msg);
    }

    function checkPlayback() {
        if (failed || !leanPlayer) return;
        var vid = hostElement.querySelector('video');
        if (!vid) { showError(UNSUPPORTED_MSG); return; }
        var q = vid.getVideoPlaybackQuality && vid.getVideoPlaybackQuality();
        if ((q && q.totalVideoFrames > 0) || (!q && vid.currentTime > 0)) {
            if (opts.onReady) opts.onReady();
            return;
        }
        showError(UNSUPPORTED_MSG);
    }

    hostElement.innerHTML = '';

    // For dehydrated videos, get an auth token then create DASH player.
    // For hydrated videos, use progressive engine (no auth needed — C++ proxy handles it).
    function createPlayer(engineFactory) {
        leanPlayer = LeanPlayerCore.createLeanPlayerCore({
            hostElement: hostElement,
            videoSource: { id: url, dimensions: { width: w, height: h } },
            engineFactory: engineFactory,
            loadPlayer: true,
            controls: true,
            playsInline: true,
            onVideoLoaded: function () {
                if (failed) return;
                var checks = 0;
                pollInterval = setInterval(function () {
                    checks++;
                    if (failed || !leanPlayer) { clearInterval(pollInterval); pollInterval = null; return; }
                    var v = hostElement.querySelector('video');
                    var q = v && v.getVideoPlaybackQuality && v.getVideoPlaybackQuality();
                    if (q && q.totalVideoFrames > 0) {
                        clearInterval(pollInterval); pollInterval = null;
                        if (opts.onReady) opts.onReady();
                    } else if (checks >= 10) {
                        clearInterval(pollInterval); pollInterval = null;
                        checkPlayback();
                    }
                }, 200);
            },
            onLoadFailure: function (err) {
                showError((err && err.feedbackMessage) || UNSUPPORTED_MSG);
            }
        });

        leanPlayer.setMuted(muted);
        if (opts.autoplay) {
            leanPlayer.play().catch(function () {});
        }

        // Fallback if loadeddata never fires.
        // DASH streaming needs more time (manifest + segments) than progressive.
        fallbackTimer = setTimeout(checkPlayback, isDehydrated ? 30000 : 5000);
    }

    if (isDehydrated && LeanPlayerCore.dashlingPlaybackEngineDefinition) {
        getDashEngineFactory(
            function (engineFactory) { if (!failed) createPlayer(engineFactory); },
            function (msg) { showError(msg); }
        );
    } else {
        // Hydrated: use progressive engine via Nucleus proxy
        createPlayer(function () {
            return LeanPlayerCore.progressivePlaybackEngineDefinition.factory({
                getDownloadUrl: function (id) { return id; }
            });
        });
    }

    return {
        player: leanPlayer,
        destroy: function () {
            cleanup();
            if (leanPlayer) { try { leanPlayer.destroy(); } catch (e) {} leanPlayer = null; }
            hostElement.innerHTML = '';
        }
    };
}
