// Copyright (c) Microsoft Corporation.
// ─── Search Results View Controller ─────────────────────────────────
// Fetches results from both the OneDrive cloud search API and the
// Nucleus localSearch API (Windows Search Indexer). The user can
// switch between "OneDrive" and "This PC" tabs to view each feed.
//
// URL params:
//   ?q=<search term>    — the search query
//   &skin=od4           — (optional) skin

/* eslint-disable no-undef, no-unused-vars */

(function () {
    'use strict';

    var urlParams = new URLSearchParams(window.location.search);
    var searchQuery = urlParams.get('q') || '';

    // ── Pagination state (cloud feed) ────────────────────────────
    var _nextLink = null;       // URL for next page of results (from API response)
    var _searchToken = null;    // auth token (cached for pagination)
    var _fetchingMore = false;  // guard against concurrent fetches

    // ── Dual-feed state ──────────────────────────────────────────
    var _activeSource = 'cloud';   // 'cloud' | 'local'
    var _cloudItems = [];
    var _localItems = [];
    var _localSearchDone = false;
    var _cloudSearchDone = false;

    // ── Back button ─────────────────────────────────────────────
    var backBtn = document.getElementById('search-back-btn');
    if (backBtn) {
        backBtn.addEventListener('click', function () {
            try {
                window.parent.postMessage({ type: 'navigate-to-page', page: 'webgl2.html' }, '*');
            } catch (e) {}
        });
    }

    // ── Zoom +/- buttons ────────────────────────────────────────
    var zoomOutBtn = document.getElementById('search-zoom-out');
    var zoomInBtn = document.getElementById('search-zoom-in');
    var zoomSlider = document.getElementById('zoom-slider');

    function syncZoomFromSlider() {
        if (!window.__gallery || !zoomSlider) return;
        var val = parseFloat(zoomSlider.value) / 100;
        window.__gallery.setZoom(val);
        window.__gallery.needsRender = true;
        window.__gallery.loadVisibleTextures();
    }

    if (zoomOutBtn) {
        zoomOutBtn.addEventListener('click', function () {
            if (!zoomSlider) return;
            var step = 15;
            zoomSlider.value = Math.max(Number(zoomSlider.min), Number(zoomSlider.value) - step);
            zoomSlider.dispatchEvent(new Event('input'));
        });
    }
    if (zoomInBtn) {
        zoomInBtn.addEventListener('click', function () {
            if (!zoomSlider) return;
            var step = 15;
            zoomSlider.value = Math.min(Number(zoomSlider.max), Number(zoomSlider.value) + step);
            zoomSlider.dispatchEvent(new Event('input'));
        });
    }

    // ── Transform OneDrive cloud search API response → gallery item format ──
    function transformCloudSearchResults(apiItems) {
        var items = [];
        for (var i = 0; i < apiItems.length; i++) {
            var src = apiItems[i];
            var driveItemId = src.id || '';
            var driveId = '';
            if (src.parentReference && src.parentReference.driveId) {
                driveId = src.parentReference.driveId;
            } else {
                var bang = driveItemId.indexOf('!');
                if (bang > 0) driveId = driveItemId.slice(0, bang).toLowerCase();
            }

            var width = 0, height = 0;
            if (src.image) {
                width = src.image.width || 0;
                height = src.image.height || 0;
            } else if (src.video) {
                width = src.video.width || 0;
                height = src.video.height || 0;
            }

            var takenDateTime = '';
            if (src.photo && src.photo.takenDateTime) {
                takenDateTime = src.photo.takenDateTime;
            } else if (src.createdDateTime) {
                takenDateTime = src.createdDateTime;
            }

            items.push({
                driveItemId: driveItemId,
                driveId: driveId,
                thumbnailId: null,
                name: src.name || '',
                takenDateTime: takenDateTime,
                width: width,
                height: height,
                aspectRatio: (width && height > 0) ? width / height : 1,
                isVideo: src.video ? 1 : 0,
                // Cloud search returns video.duration in microseconds;
                // the overlay expects milliseconds (divides by 1000 for seconds).
                duration: (src.video && src.video.duration) ? Math.round(src.video.duration / 1000) : 0,
                size: src.size || 0,
                lastModifiedDateTime: src.lastModifiedDateTime || '',
                createdDateTime: src.createdDateTime || '',
                isFavorite: 0,
                textureKey: driveItemId ? 'n:' + driveItemId : null
            });
        }
        return items;
    }

    // ── Transform Nucleus localSearch API response → gallery item format ──
    function transformLocalSearchResults(apiItems) {
        var items = [];
        for (var i = 0; i < apiItems.length; i++) {
            var src = apiItems[i];
            var driveItemId = src.id || '';
            var driveId = '';
            if (src.parentReference && src.parentReference.driveId) {
                driveId = src.parentReference.driveId;
            }

            // Extract localId from localItem facet (used for thumbnail loading)
            var localId = null;
            if (src.localItem && src.localItem.id) {
                var lid = src.localItem.id;
                // localItem.id may be "lid:123" (local-only) or an FSID string.
                // Only extract numeric local IDs; FSID strings use the driveItemId path instead.
                if (lid.indexOf('lid:') === 0) {
                    localId = lid.slice(4);
                }
            }

            var width = 0, height = 0;
            if (src.image) {
                width = src.image.width || 0;
                height = src.image.height || 0;
            } else if (src.video) {
                width = src.video.width || 0;
                height = src.video.height || 0;
            }

            var takenDateTime = '';
            if (src.photo && src.photo.takenDateTime) {
                takenDateTime = src.photo.takenDateTime;
            } else if (src.fileSystemInfo && src.fileSystemInfo.createdDateTime) {
                takenDateTime = src.fileSystemInfo.createdDateTime;
            } else if (src.createdDateTime) {
                takenDateTime = src.createdDateTime;
            }

            // Determine textureKey for thumbnail loading.
            // Items with driveId+driveItemId use the Nucleus cloud thumbnail path.
            // Local-only items use localId which builds a LocalId_{n} thumbnail URL.
            var textureKey = null;
            if (driveItemId && driveId) {
                textureKey = 'n:' + driveItemId;
            } else if (localId) {
                textureKey = 'n:lid:' + localId;
            } else if (driveItemId) {
                textureKey = 'n:' + driveItemId;
            }

            items.push({
                driveItemId: localId ? 'lid:' + localId : driveItemId,
                driveId: driveId || '',
                localId: localId,
                thumbnailId: null,
                name: src.name || '',
                takenDateTime: takenDateTime,
                width: width,
                height: height,
                aspectRatio: (width && height > 0) ? width / height : 1,
                isVideo: src.video ? 1 : 0,
                duration: (src.video && src.video.duration) ? src.video.duration : 0,
                size: src.size || 0,
                lastModifiedDateTime: src.lastModifiedDateTime || '',
                createdDateTime: src.createdDateTime || '',
                isFavorite: 0,
                textureKey: textureKey
            });
        }
        return items;
    }

    // ── Perform cloud search GET request ────────────────────────
    function performCloudSearch(driveId, query, token, top) {
        top = top || 70;

        var params = new URLSearchParams({
            '@s': "'" + query.replace(/'/g, "''") + "'",
            'filter': '( image ne null or video ne null )',
            'select': 'createdBy,createdDateTime,cTag,description,driveId,file,fileSystemInfo,id,image,lastModifiedDateTime,location,name,parentReference,photo,shared,sharepointIds,size,video,webUrl,searchResult',
            'top': String(top)
        });

        var url = 'https://api.onedrive.com/v1.0/drives/' + encodeURIComponent(driveId)
            + '/oneDrive.search(q=@s)?' + params.toString();

        return fetch(url, {
            headers: {
                'Authorization': 'Bearer ' + token
            }
        }).then(function (resp) {
            if (!resp.ok) throw new Error('Search failed: HTTP ' + resp.status);
            return resp.json();
        });
    }

    // ── Perform local search via Nucleus localSearch API (proxied through harness) ──
    function performLocalSearch(query, top) {
        top = top || 200;

        var params = new URLSearchParams({
            '@s': "'" + query.replace(/'/g, "''") + "'",
            'filter': '( photo ne null )',
            'top': String(top),
            'prefer': 'PhotoSearch',
            'select': 'createdBy,createdDateTime,cTag,description,driveId,file,fileSystemInfo,id,image,lastModifiedDateTime,location,name,parentReference,photo,shared,size,video,webUrl,localItem,searchResult'
        });

        // Call via relative URL — od4-fetch.js rewrites /api/* to photosapi.od4,
        // then the C++ harness proxies to Nucleus with auth + CORS headers.
        var url = '/_api/v2.0/localSearch(q=@s)?' + params.toString();

        return fetch(url).then(function (resp) {
            if (!resp.ok) throw new Error('Local search failed: HTTP ' + resp.status);
            return resp.json();
        });
    }

    // ── Allowed origins for authenticated API requests ────────
    var ALLOWED_API_HOSTS = ['graph.microsoft.com', 'my.microsoftpersonalcontent.com', 'api.onedrive.com'];

    function isAllowedApiUrl(url) {
        try {
            var parsed = new URL(url);
            return parsed.protocol === 'https:' && ALLOWED_API_HOSTS.indexOf(parsed.hostname) >= 0;
        } catch (e) { return false; }
    }

    // ── Fetch next page using the nextLink URL (cloud only) ─────
    function fetchNextPage(nextLinkUrl, token) {
        if (!isAllowedApiUrl(nextLinkUrl)) {
            return Promise.reject(new Error('Refusing to send auth token to untrusted URL: ' + nextLinkUrl));
        }
        return fetch(nextLinkUrl, {
            headers: {
                'Authorization': 'Bearer ' + token
            }
        }).then(function (resp) {
            if (!resp.ok) throw new Error('Search pagination failed: HTTP ' + resp.status);
            return resp.json();
        });
    }

    // ── Update the photo count display ──────────────────────────
    function updateCountDisplay(items, hasMore) {
        var countEl = document.getElementById('photo-count-wrap');
        if (!countEl) return;
        var videoCount = items.filter(function (it) { return it.isVideo; }).length;
        var photoCount = items.length - videoCount;
        var parts = [];
        if (photoCount > 0) parts.push(photoCount + (photoCount === 1 ? ' photo' : ' photos'));
        if (videoCount > 0) parts.push(videoCount + (videoCount === 1 ? ' video' : ' videos'));
        countEl.textContent = (parts.join(', ') || items.length + ' results')
            + (hasMore ? '+' : '');
    }

    // ── Tab switching ───────────────────────────────────────────
    function showSearchTabs() {
        var tabBar = document.getElementById('search-source-tabs');
        if (tabBar) {
            tabBar.style.display = '';
        }
    }

    function updateTabLabels() {
        var tabLocal = document.getElementById('tab-local');
        if (tabLocal) {
            tabLocal.textContent = 'This PC' + (_localSearchDone ? ' \u00b7 ' + _localItems.length : '');
        }
    }

    function setActiveTab(source) {
        _activeSource = source;
        var tabs = document.querySelectorAll('.search-source-tab');
        for (var i = 0; i < tabs.length; i++) {
            tabs[i].classList.toggle('active', tabs[i].getAttribute('data-source') === source);
        }
    }

    function switchToFeed(gallery, source) {
        setActiveTab(source);
        var items = source === 'local' ? _localItems : _cloudItems;
        var hasMore = source === 'cloud' && !!_nextLink;

        gallery.items = items;
        gallery.total = items.length;

        // Rebuild the texture key index
        if (!gallery.thumbIdToIndex) gallery.thumbIdToIndex = new Map();
        gallery.thumbIdToIndex.clear();
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            if (item.textureKey) {
                gallery.thumbIdToIndex.set(item.textureKey, i);
            }
        }

        // Mark pages as loaded
        gallery._loadedPages = new Set();
        var coveredPages = Math.ceil(items.length / (gallery.batchSize || 100));
        for (var p = 0; p < coveredPages; p++) {
            gallery._loadedPages.add(p);
        }

        if (items.length === 0) {
            document.getElementById('empty-state').style.display = '';
            document.getElementById('canvas').style.visibility = 'hidden';
            var isDone = source === 'local' ? _localSearchDone : _cloudSearchDone;
            if (!isDone) {
                document.getElementById('empty-query-text').textContent = 'Searching\u2026';
            } else {
                document.getElementById('empty-query-text').textContent =
                    source === 'local'
                        ? 'No local photos or videos matched \u201c' + searchQuery + '\u201d.'
                        : 'No photos or videos matched \u201c' + searchQuery + '\u201d.';
            }
        } else {
            document.getElementById('empty-state').style.display = 'none';
            document.getElementById('canvas').style.visibility = 'visible';
        }

        updateCountDisplay(items, hasMore);

        // Reset scroll and re-layout
        gallery.scrollY = 0;
        if (gallery.layoutMode === 'river') {
            gallery.calculateRiverLayout(0);
        } else {
            gallery.calculateLayout();
        }
        gallery.needsRender = true;
        gallery.render();
        gallery.loadVisibleTextures();
    }

    // Wire up tab click handlers
    var tabCloud = document.getElementById('tab-cloud');
    var tabLocal = document.getElementById('tab-local');
    if (tabCloud) {
        tabCloud.addEventListener('click', function () {
            if (_activeSource !== 'cloud' && window.__gallery) {
                switchToFeed(window.__gallery, 'cloud');
            }
        });
    }
    if (tabLocal) {
        tabLocal.addEventListener('click', function () {
            if (_activeSource !== 'local' && window.__gallery) {
                switchToFeed(window.__gallery, 'local');
            }
        });
    }

    // ── Override WebGLGallery initialization for search ──────────
    var _origInit = WebGLGallery.prototype.init;

    WebGLGallery.prototype.init = async function () {
        if (!searchQuery) {
            document.getElementById('loading').style.display = 'none';
            document.getElementById('empty-state').style.display = '';
            document.getElementById('empty-query-text').textContent = 'Enter a search term to find photos.';
            ViewLib.Messages.sendViewReadyToShell('search.html');
            return;
        }

        try {
            // Get auth token and driveId in parallel
            var results = await Promise.all([
                ViewLib.Auth.getToken('onedrive.readwrite'),
                ViewLib.Auth.getDriveId()
            ]);
            var token = results[0];
            var driveId = results[1];
            _searchToken = token;

            if (!driveId) {
                throw new Error('Could not determine driveId');
            }

            // Show tabs immediately so the user can switch sources while results load
            showSearchTabs();

            // Fire cloud search immediately
            var cloudPromise = performCloudSearch(driveId, searchQuery, token).then(function (data) {
                var apiItems = data.value || [];
                _nextLink = data['@odata.nextLink'] || data['@search.nextLink'] || null;
                _cloudItems = transformCloudSearchResults(apiItems);
                _cloudSearchDone = true;
                console.log('[search] cloud results: ' + _cloudItems.length + ', more: ' + !!_nextLink);
                updateTabLabels();
                return _cloudItems;
            }).catch(function (e) {
                console.error('[search] cloud search failed:', e);
                _cloudItems = [];
                _cloudSearchDone = true;
                updateTabLabels();
                return [];
            });

            // Fire local search in parallel (proxied through harness — no Nucleus ready wait needed)
            var localPromise = performLocalSearch(searchQuery).then(function (data) {
                var apiItems = data.value || [];
                _localItems = transformLocalSearchResults(apiItems);
                _localSearchDone = true;
                console.log('[search] local results: ' + _localItems.length);
                updateTabLabels();
                // If the user already switched to the local tab, refresh the gallery
                if (_activeSource === 'local' && window.__gallery && _localItems.length > 0) {
                    switchToFeed(window.__gallery, 'local');
                }
                return _localItems;
            }).catch(function (e) {
                console.error('[search] local search failed:', e);
                _localItems = [];
                _localSearchDone = true;
                updateTabLabels();
                return [];
            });

            // Wait for cloud results first (primary feed)
            var cloudItems = await cloudPromise;

            if (cloudItems.length === 0 && !_localSearchDone) {
                // Cloud returned nothing — wait for local before showing empty state
                await localPromise;
            }

            var items = _activeSource === 'local' ? _localItems : _cloudItems;

            // Auto-switch to local feed if cloud returned nothing but local has results
            if (items.length === 0 && _activeSource !== 'local' && _localItems.length > 0) {
                _activeSource = 'local';
                setActiveTab('local');
                items = _localItems;
            }

            if (items.length === 0) {
                document.getElementById('loading').style.display = 'none';
                document.getElementById('empty-state').style.display = '';
                document.getElementById('empty-query-text').textContent =
                    'No photos or videos matched \u201c' + searchQuery + '\u201d.';
                var countEl = document.getElementById('photo-count-wrap');
                if (countEl) countEl.textContent = '0 results';
                ViewLib.Messages.sendViewReadyToShell('search.html');
                return;
            }

            // Populate the gallery with the active feed
            this.items = items;
            this.total = items.length;

            // Build texture key index
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                if (item.textureKey) {
                    this.thumbIdToItem.set(item.textureKey, item);
                }
            }

            updateCountDisplay(items, _activeSource === 'cloud' && !!_nextLink);

            // Show gallery, hide loading
            document.getElementById('loading').style.display = 'none';
            document.getElementById('canvas').style.visibility = 'visible';

            // Calculate layout
            this.calculateLayout();

            // Set batchSize
            var visibleRows = Math.ceil(
                (this.canvas.height / (window.devicePixelRatio || 1)) / this.rowHeight
            ) + 5;
            var visibleItems = visibleRows * this.itemsPerRow;
            this.batchSize = Math.min(500, Math.max(100, Math.ceil(visibleItems / 50) * 50));

            // Mark initial pages as loaded
            this._loadedPages = new Set();
            var coveredPages = Math.ceil(items.length / this.batchSize);
            for (var p = 0; p < coveredPages; p++) {
                this._loadedPages.add(p);
            }

            if (this.layoutMode === 'river') {
                this.calculateRiverLayout(0);
            }

            this._entranceStartTime = performance.now();
            this.needsRender = true;
            this.render();

            // Load thumbnails via Nucleus (cloud items by driveId, local items by localId)
            var nucleusItems = items.filter(function (it) {
                return !it.thumbnailId && ((it.driveId && it.driveItemId) || it.localId);
            });
            if (nucleusItems.length > 0) {
                this.loadNucleusThumbnails(nucleusItems);
            }

            this._initComplete = true;

        } catch (e) {
            console.error('[search] init failed:', e);
            document.getElementById('loading').style.display = 'none';
            document.getElementById('empty-state').style.display = '';
            document.getElementById('empty-query-text').textContent =
                'Search failed: ' + e.message;
            var countEl = document.getElementById('photo-count-wrap');
            if (countEl) countEl.textContent = 'Error';
        }

        ViewLib.Messages.sendViewReadyToShell('search.html');
    };

    // Disable the local-DB first page load
    WebGLGallery.prototype.loadFirstPage = async function () {};

    // ── Scroll-triggered pagination (cloud feed only) ───────────
    // Re-purpose scheduleLoadVisible to fetch the next page when the
    // user scrolls near the bottom of the current results.
    WebGLGallery.prototype.scheduleLoadVisible = function () {
        if (_activeSource !== 'cloud' || !_nextLink || _fetchingMore || !this._initComplete) return;

        var viewportHeight = this.canvas.height / (window.devicePixelRatio || 1);
        var scrollBottom = this.scrollY + viewportHeight;
        var totalHeight;
        if (this.layoutMode === 'river') {
            totalHeight = this._riverTotalHeight || 0;
        } else {
            var totalRows = Math.ceil(this.total / (this.itemsPerRow || 1));
            totalHeight = this.padding + totalRows * this.rowHeight + this.padding;
        }

        // Trigger when within 2 viewports of the bottom
        if (scrollBottom < totalHeight - viewportHeight * 2) return;

        var gallery = this;
        _fetchingMore = true;
        console.log('[search] fetching next page...');

        fetchNextPage(_nextLink, _searchToken).then(function (data) {
            var apiItems = data.value || [];
            _nextLink = data['@odata.nextLink'] || data['@search.nextLink'] || null;
            _fetchingMore = false;

            if (apiItems.length === 0) {
                _nextLink = null;
                updateCountDisplay(gallery.items, false);
                return;
            }

            var newItems = transformCloudSearchResults(apiItems);
            var startIndex = gallery.items.length;

            // Append to both the gallery items array and _cloudItems
            for (var i = 0; i < newItems.length; i++) {
                var item = newItems[i];
                if (item.textureKey) {
                    gallery.thumbIdToItem.set(item.textureKey, item);
                }
                gallery.items.push(item);
                _cloudItems.push(item);
            }
            gallery.total = gallery.items.length;

            // Mark new pages as loaded
            var coveredPages = Math.ceil(gallery.items.length / gallery.batchSize);
            for (var p = 0; p < coveredPages; p++) {
                gallery._loadedPages.add(p);
            }

            // Recalculate layout to account for new items
            if (gallery.layoutMode === 'river') {
                gallery.calculateRiverLayout(0);
            } else {
                gallery.calculateLayout();
            }

            gallery.needsRender = true;
            updateCountDisplay(gallery.items, !!_nextLink);

            // Load thumbnails for newly appended items
            var nucleusItems = newItems.filter(function (it) {
                return it.driveId && it.driveItemId;
            });
            if (nucleusItems.length > 0) {
                gallery.loadNucleusThumbnails(nucleusItems);
            }

            console.log('[search] appended ' + newItems.length + ' items, total: ' + gallery.total + ', more: ' + !!_nextLink);
            updateTabLabels();
        }).catch(function (e) {
            console.error('[search] pagination failed:', e);
            _fetchingMore = false;
        });
    };

    // Disable WebSocket sync for search results
    WebGLGallery.prototype._connectSyncWebSocket = function () {};

    // Disable timeline scrubber
    if (typeof TimelineScrubber !== 'undefined') {
        TimelineScrubber.prototype.enable = function () {};
    }

    // Disable prefetch
    WebGLGallery.prototype.startPrefetch = function () {};

    // Gallery instantiation is handled by webgl2-timeline.js (tryInit),
    // which runs after this script has overridden init/loadFirstPage.

})();
