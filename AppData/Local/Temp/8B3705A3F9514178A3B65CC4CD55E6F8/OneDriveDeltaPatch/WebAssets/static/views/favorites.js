// Copyright (c) Microsoft Corporation.
// Favorites view — extracted from favorites.html inline script.
(function() {
    'use strict';

    // ─── Elements ────────────────────────────────────────────────────
    const loadingEl = document.getElementById('loading');
    const containerEl = document.getElementById('container');
    const emptyStateEl = document.getElementById('emptyState');
    const gridEl = document.getElementById('favGrid');
    const sentinelEl = document.getElementById('sentinel');

    // ─── State ───────────────────────────────────────────────────────
    let allItems = [];
    let offset = 0;
    const PAGE_SIZE = 200;
    let loading = false;
    let allLoaded = false;
    let sortBy = localStorage.getItem('favSortBy') || 'takenDateTime';
    var ZOOM_STEPS = [140, 160, 180, 200, 240, 280];
    var zoomIdx = parseInt(localStorage.getItem('favZoomIdx') || '2', 10);
    if (zoomIdx < 0 || zoomIdx >= ZOOM_STEPS.length) zoomIdx = 2;

    // ─── Selection state ──────────────────────────────────────────────
    var favSelected = new Set(); // indices into allItems
    var _lastClickIdx = -1;
    var _selBar = null;

    function _ensureSelBar() {
        if (_selBar) return;
        _selBar = document.createElement('div');
        _selBar.className = 'fav-selection-bar';
        _selBar.style.display = 'none';
        _selBar.innerHTML = '<span class="fav-sel-count"></span><button class="fav-sel-clear">Clear</button>';
        document.body.appendChild(_selBar);
        _selBar.querySelector('.fav-sel-clear').addEventListener('click', function() { favClearSelection(); });
    }

    function favUpdateSelBar() {
        _ensureSelBar();
        if (favSelected.size > 0) {
            _selBar.querySelector('.fav-sel-count').textContent = favSelected.size + ' selected';
            _selBar.style.display = 'flex';
        } else {
            _selBar.style.display = 'none';
        }
    }

    function favClearSelection() {
        favSelected.clear();
        var tiles = gridEl.querySelectorAll('.fav-tile.selected');
        for (var i = 0; i < tiles.length; i++) tiles[i].classList.remove('selected');
        _lastClickIdx = -1;
        favUpdateSelBar();
    }

    function favSelectAll() {
        var tiles = gridEl.querySelectorAll('.fav-tile');
        for (var i = 0; i < tiles.length; i++) {
            favSelected.add(parseInt(tiles[i].dataset.idx, 10));
            tiles[i].classList.add('selected');
        }
        favUpdateSelBar();
    }

    // ─── Hover video state ───────────────────────────────────────────
    const hoverVideo = document.createElement('video');
    hoverVideo.muted = true;
    hoverVideo.playsInline = true;
    hoverVideo.preload = 'none';
    hoverVideo.loop = true;
    hoverVideo.className = 'fav-hover-video';
    document.body.appendChild(hoverVideo);

    let _hvTimer = null;
    let _hvTile = null;
    const HOVER_VIDEO_DELAY = 300;

    hoverVideo.addEventListener('error', function() {
        hoverVideo.style.display = 'none';
        _hvTile = null;
    });

    function _startHoverVideo(tile, item) {
        if (_hvTile === tile) return;
        _stopHoverVideo();
        _hvTimer = setTimeout(function() {
            _hvTimer = null;
            _hvTile = tile;
            var rect = tile.getBoundingClientRect();
            hoverVideo.style.top = rect.top + 'px';
            hoverVideo.style.left = rect.left + 'px';
            hoverVideo.style.width = rect.width + 'px';
            hoverVideo.style.height = rect.height + 'px';
            hoverVideo.style.display = 'block';
            hoverVideo.src = '/api/video/' + (item.thumbnailId || item.driveItemId);
            var p = hoverVideo.play();
            if (p && p.catch) p.catch(function() {
                hoverVideo.style.display = 'none';
                _hvTile = null;
            });
        }, HOVER_VIDEO_DELAY);
    }

    function _stopHoverVideo() {
        if (_hvTimer) { clearTimeout(_hvTimer); _hvTimer = null; }
        if (_hvTile) {
            hoverVideo.pause();
            hoverVideo.removeAttribute('src');
            hoverVideo.load();
            hoverVideo.style.display = 'none';
            _hvTile = null;
        }
    }

    // ─── Stale tracking ────────────────────────────────────────────────
    var _stale = false;

    // ─── Theme + favorite-changed listener (sync, before any async) ──
    window.addEventListener('message', function(e) {
        if (!e.data) return;
        if (e.data.type === 'theme-changed') {
            document.documentElement.setAttribute('data-theme', e.data.theme);
            // theme-changed is sent every time a cached iframe is re-shown;
            // if data is stale, refresh now that the user is looking at us
            if (_stale) {
                console.log('[favorites] stale refresh triggered');
                _stale = false;
                reloadGrid();
            }
        }
        if (e.data.type === 'set-sort' && e.data.sortBy) {
            if (e.data.sortBy !== sortBy) {
                sortBy = e.data.sortBy;
                localStorage.setItem('favSortBy', sortBy);
                updateSortMenuChecks();
                reloadGrid();
            }
        }
        if (e.data.type === 'zoom') {
            if (e.data.direction === 'out' && zoomIdx > 0) {
                zoomIdx--;
                localStorage.setItem('favZoomIdx', zoomIdx);
                applyZoom();
            } else if (e.data.direction === 'in' && zoomIdx < ZOOM_STEPS.length - 1) {
                zoomIdx++;
                localStorage.setItem('favZoomIdx', zoomIdx);
                applyZoom();
            }
        }
        if (e.data.type === 'favorite-changed') {
            // A favorite was toggled elsewhere — mark stale so we refresh
            // when re-shown (via theme-changed which fires on every iframe show).
            _stale = true;
        }
    });

    // ─── Send status to shell ────────────────────────────────────────
    function sendStatus(text) {
        window.parent.postMessage({ type: 'status', text: text }, '*');
    }

    // ─── Fetch favorites ─────────────────────────────────────────────
    async function loadPage() {
        if (loading || allLoaded) return;
        loading = true;

        try {
            var url = '/api/thumbnails?favorites=1&sortOrder=desc' +
                '&limit=' + PAGE_SIZE + '&offset=' + offset;
            if (sortBy === 'favoritedDateTime') url += '&sortBy=favoritedDateTime';
            const resp = await fetch(url);
            if (!resp.ok) throw new Error('Failed to load favorites');
            const data = await resp.json();
            const items = data.items || [];

            if (items.length < PAGE_SIZE) allLoaded = true;
            offset += items.length;
            allItems = allItems.concat(items);

            renderItems(items);

            if (allItems.length === 0 && allLoaded) {
                emptyStateEl.style.display = 'flex';
                gridEl.style.display = 'none';
            } else {
                emptyStateEl.style.display = 'none';
                gridEl.style.display = '';
            }

            sendStatus(allItems.length + ' favorite' + (allItems.length !== 1 ? 's' : ''));
        } catch (err) {
            console.error('[favorites] load error:', err);
            sendStatus('Failed to load favorites');
        } finally {
            loading = false;
            loadingEl.classList.add('hidden');
            containerEl.style.display = '';
        }
    }

    // ─── Build photo object for shell messages ─────────────────────
    function _photoObj(item) {
        return {
            id: item.thumbnailId || item.driveItemId,
            name: item.name || '',
            date: item.takenDateTime || '',
            driveId: item.driveId || null,
            driveItemId: item.driveItemId || null,
            isVideo: item.isVideo || 0,
            duration: item.duration || null,
            width: item.width || null,
            height: item.height || null,
        };
    }

    // ─── Render items ────────────────────────────────────────────────
    function renderItems(items) {
        const fragment = document.createDocumentFragment();

        var baseIdx = allItems.length - items.length;
        for (var ii = 0; ii < items.length; ii++) {
            const item = items[ii];
            var tileIdx = baseIdx + ii;
            const tile = document.createElement('div');
            tile.className = 'fav-tile';
            tile.dataset.driveItemId = item.driveItemId || '';
            tile.dataset.driveId = item.driveId || '';
            tile.dataset.thumbnailId = item.thumbnailId || '';
            tile.dataset.name = item.name || '';
            tile.dataset.idx = tileIdx;

            // Thumbnail image — fetch blob then assign via object URL
            // (same pattern as albums.js for cloud thumbnails; direct img.src
            // to the in-process /api/thumbnail/ endpoint can fail in iframes).
            const img = document.createElement('img');
            img.alt = item.name || 'Photo';
            img.onload = function() {
                this.classList.add('loaded');
                // Revoke blob URL after decode to free memory
                if (this.src.startsWith('blob:')) URL.revokeObjectURL(this.src);
            };
            tile.appendChild(img);
            if (item.thumbnailId) {
                (function(el, tid) {
                    fetch('/api/thumbnail/' + tid)
                        .then(function(r) { return r.ok ? r.blob() : null; })
                        .then(function(b) { if (b) el.src = URL.createObjectURL(b); });
                })(img, item.thumbnailId);
            }

            // Video badge + duration (always visible, outside hover overlay)
            if (item.isVideo) {
                const badge = document.createElement('div');
                badge.className = 'fav-video-badge';
                badge.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
                if (item.duration) {
                    const dur = document.createElement('span');
                    dur.className = 'fav-video-duration';
                    var secs = Math.round((item.duration || 0) / 1000);
                    var m = Math.floor(secs / 60);
                    var s = secs % 60;
                    dur.textContent = m + ':' + (s < 10 ? '0' : '') + s;
                    badge.appendChild(dur);
                }
                tile.appendChild(badge);

                // Hover video playback
                tile.addEventListener('mouseenter', function() {
                    _startHoverVideo(tile, item);
                });
                tile.addEventListener('mouseleave', function() {
                    _stopHoverVideo();
                });
            }

            // Hover actions overlay (info + star, top-right)
            const actions = document.createElement('div');
            actions.className = 'fav-actions';

            // Info button — matches webgl2 style: circle + "i" SVG
            const infoBtn = document.createElement('div');
            infoBtn.className = 'fav-info-btn';
            infoBtn.title = 'Info';
            infoBtn.innerHTML = '<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.35" fill="rgba(0,0,0,0.15)" stroke="rgba(255,255,255,0.7)" stroke-width="1.2"/><text x="14" y="19.5" text-anchor="middle" font-size="16.5" font-weight="600" font-family="-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,sans-serif" fill="#fff">i</text></svg>';
            infoBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                window.parent.postMessage({
                    type: 'open-details-pane',
                    photo: _photoObj(item),
                }, '*');
            });
            actions.appendChild(infoBtn);

            // Star (unfavorite) button — matches webgl2 filled star SVG
            const starBtn = document.createElement('div');
            starBtn.className = 'fav-star-btn';
            starBtn.title = 'Remove from favorites';
            starBtn.innerHTML = '<svg viewBox="0 0 20 20"><path d="M9.1 2.9a1 1 0 0 1 1.8 0l1.93 3.91 4.31.63a1 1 0 0 1 .56 1.7l-3.12 3.05.73 4.3a1 1 0 0 1-1.45 1.05L10 15.51l-3.86 2.03a1 1 0 0 1-1.45-1.05l.74-4.3L2.3 9.14a1 1 0 0 1 .56-1.7l4.31-.63L9.1 2.9Z" fill="#fff" stroke="rgba(255,255,255,0.6)" stroke-width="0.3"/></svg>';
            starBtn.addEventListener('click', function(e) {
                e.stopPropagation();
                unfavoriteItem(tile, item);
            });
            actions.appendChild(starBtn);

            tile.appendChild(actions);

            // Click → selection or one-up overlay
            (function(currentTile, currentItem, currentIdx) {
                currentTile.addEventListener('click', function(ev) {
                    if (ev.target.closest('.fav-info-btn') || ev.target.closest('.fav-star-btn')) return;
                    _stopHoverVideo();
                    if (ev.ctrlKey || ev.metaKey) {
                        // Toggle selection
                        if (favSelected.has(currentIdx)) {
                            favSelected.delete(currentIdx);
                            currentTile.classList.remove('selected');
                        } else {
                            favSelected.add(currentIdx);
                            currentTile.classList.add('selected');
                        }
                        _lastClickIdx = currentIdx;
                        favUpdateSelBar();
                        return;
                    }
                    if (ev.shiftKey && _lastClickIdx >= 0) {
                        // Range selection
                        var start = Math.min(_lastClickIdx, currentIdx);
                        var end = Math.max(_lastClickIdx, currentIdx);
                        var allTiles = gridEl.querySelectorAll('.fav-tile');
                        for (var si = 0; si < allTiles.length; si++) {
                            var ti = parseInt(allTiles[si].dataset.idx, 10);
                            if (ti >= start && ti <= end) {
                                favSelected.add(ti);
                                allTiles[si].classList.add('selected');
                            }
                        }
                        favUpdateSelBar();
                        return;
                    }
                    // Normal click — if selection active, clear it; otherwise open one-up
                    if (favSelected.size > 0) {
                        favClearSelection();
                        return;
                    }
                    window.parent.postMessage({
                        type: 'photo-selected',
                        photo: _photoObj(currentItem),
                    }, '*');
                });
            })(tile, item, tileIdx);

            fragment.appendChild(tile);
        }

        gridEl.appendChild(fragment);
    }

    // ─── Unfavorite flow ─────────────────────────────────────────────
    async function unfavoriteItem(tile, item) {
        // Optimistic removal
        tile.classList.add('removing');

        try {
            var reqUrl = '/SharePoint/_api/v2.1/favorites/driveItems/removeFavorite';
            var reqBody = JSON.stringify({ value: [{ id: item.driveItemId }] });
            const resp = await fetch(reqUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Scenario': 'BrowsePhoto' },
                body: reqBody
            });

            // Remove from DOM after animation
            setTimeout(function() {
                tile.remove();
                // Remove from allItems
                const idx = allItems.findIndex(function(i) {
                    return i.driveItemId === item.driveItemId;
                });
                if (idx >= 0) {
                    allItems.splice(idx, 1);
                    offset = Math.max(0, offset - 1);
                }
                // Show empty state if grid is now empty
                if (allItems.length === 0) {
                    emptyStateEl.style.display = 'flex';
                    gridEl.style.display = 'none';
                }
                sendStatus(allItems.length + ' favorite' + (allItems.length !== 1 ? 's' : ''));
            }, 300);

            if (!resp.ok && resp.status !== 204) {
                throw new Error('removeFavorite failed');
            }
            // Notify shell so gallery star state updates
            window.parent.postMessage({
                type: 'favorite-changed',
                driveItemId: item.driveItemId,
                isFavorite: 0
            }, '*');
        } catch (err) {
            console.error('[favorites] unfavorite error:', err);
            // Revert: remove the animation class
            tile.classList.remove('removing');
        }
    }

    // ─── Sort controls ─────────────────────────────────────────────────
    var sortByBtn = document.getElementById('sortByBtn');
    var sortMenu = document.getElementById('sortMenu');
    var sortMenuItems = sortMenu.querySelectorAll('.sort-menu-item');

    function updateSortMenuChecks() {
        sortMenuItems.forEach(function(el) {
            var isActive = el.dataset.sort === sortBy;
            el.classList.toggle('active', isActive);
            var check = el.querySelector('.check-icon');
            if (isActive && !check) {
                el.insertAdjacentHTML('afterbegin',
                    '<svg class="check-icon" viewBox="0 0 16 16"><path d="M2 8l4 4 8-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>');
            } else if (!isActive && check) {
                check.remove();
            }
        });
    }

    function reloadGrid() {
        _stopHoverVideo();
        favClearSelection();
        allItems = [];
        offset = 0;
        allLoaded = false;
        gridEl.innerHTML = '';
        loadingEl.classList.remove('hidden');
        loadPage();
    }

    sortByBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        var isOpen = !sortMenu.classList.toggle('hidden');
        sortByBtn.setAttribute('aria-expanded', String(isOpen));
    });

    sortMenuItems.forEach(function(el) {
        el.addEventListener('click', function(e) {
            e.stopPropagation();
            var newSort = el.dataset.sort;
            sortMenu.classList.add('hidden');
            sortByBtn.setAttribute('aria-expanded', 'false');
            if (newSort === sortBy) return;
            sortBy = newSort;
            localStorage.setItem('favSortBy', sortBy);
            updateSortMenuChecks();
            reloadGrid();
        });
    });

    document.addEventListener('click', function() {
        sortMenu.classList.add('hidden');
        sortByBtn.setAttribute('aria-expanded', 'false');
    });

    updateSortMenuChecks();

    // ─── Zoom controls ──────────────────────────────────────────────────
    var zoomOutBtn = document.getElementById('zoomOutBtn');
    var zoomInBtn = document.getElementById('zoomInBtn');

    function applyZoom() {
        gridEl.style.gridTemplateColumns =
            'repeat(auto-fill, minmax(' + ZOOM_STEPS[zoomIdx] + 'px, 1fr))';
        zoomOutBtn.disabled = zoomIdx <= 0;
        zoomInBtn.disabled = zoomIdx >= ZOOM_STEPS.length - 1;
    }

    zoomOutBtn.addEventListener('click', function() {
        if (zoomIdx > 0) {
            zoomIdx--;
            localStorage.setItem('favZoomIdx', zoomIdx);
            applyZoom();
        }
    });

    zoomInBtn.addEventListener('click', function() {
        if (zoomIdx < ZOOM_STEPS.length - 1) {
            zoomIdx++;
            localStorage.setItem('favZoomIdx', zoomIdx);
            applyZoom();
        }
    });

    applyZoom();

    // ─── Keyboard shortcuts (Ctrl+A / Ctrl+D / Escape) ────────────────
    document.addEventListener('keydown', function(e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'a' && !(e.target instanceof Element && e.target.closest('input,textarea'))) {
            e.preventDefault();
            favSelectAll();
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'd' && !(e.target instanceof Element && e.target.closest('input,textarea'))) {
            e.preventDefault();
            if (favSelected.size > 0) favClearSelection();
        }
        if (e.key === 'Escape' && favSelected.size > 0) {
            favClearSelection();
        }
    });

    // ─── Infinite scroll via IntersectionObserver ─────────────────────
    if ('IntersectionObserver' in window) {
        var observer = new IntersectionObserver(function(entries) {
            if (entries[0].isIntersecting && !loading && !allLoaded) {
                loadPage();
            }
        }, { rootMargin: '200px' });
        observer.observe(sentinelEl);
    }

    // ─── Init ────────────────────────────────────────────────────────
    loadPage();
})();
