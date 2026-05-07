// Copyright (c) Microsoft Corporation.
/* eslint-disable no-undef, no-unused-vars */
// sources-photo-canvas.js — Adapter that creates a WebGLGallery instance in
// embedded mode for the sources folder photo grid.  Provides show/hide/setItems
// lifecycle methods consumed by sources-folder.js.

var SourcesPhotoCanvas = (function() {
    'use strict';

    var _gallery = null;
    var _canvasContainer = null;
    var _domGrid = null;
    var _onPhotoClick = null;
    var _onPhotoContextMenu = null;
    var _onPhotoDelete = null;
    var _onThumbnailsResolved = null;
    var _setItemsGen = 0;
    var _resizeHandler = null;
    // Y-offset of the photo canvas in the page (captured when shown).
    // Used to translate window.scrollY → gallery-space scrollTop.
    var _contentOffsetTop = 0;

    /**
     * Initialize the canvas infrastructure.  Call once after DOMContentLoaded.
     * @param {Object} callbacks
     * @param {Function} callbacks.onPhotoClick - (item, index, allItems) called on photo click
     * @param {Function} callbacks.onContextMenu - (item, x, y) called on right-click
     */
    function init(callbacks) {
        _canvasContainer = document.getElementById('photoCanvas');
        _domGrid = document.getElementById('photoGrid');
        _onPhotoClick = callbacks.onPhotoClick || function() {};
        _onPhotoContextMenu = callbacks.onContextMenu || function() {};
        _onPhotoDelete = callbacks.onDelete || function() {};
        _onThumbnailsResolved = callbacks.onThumbnailsResolved || null;
    }

    /**
     * Build a proxy object that adapts window/page scroll to the scrollContainer
     * interface expected by WebGLGallery.  The gallery's scrollY=0 corresponds to
     * the top of the photo content; the proxy translates that to/from window.scrollY
     * using the captured _contentOffsetTop.
     */
    function _buildPageScrollProxy() {
        return {
            get scrollTop() {
                return Math.max(0, window.scrollY - _contentOffsetTop);
            },
            set scrollTop(_v) {
                // No-op: in embedded page-scroll mode, the gallery reads scroll but
                // must not move the window (e.g. clampScroll on grid init would jump
                // the page past the folder header).  Direct window.scrollTo() calls
                // in updateLayout handle the one case (zoom) where we want to write.
            },
            get clientHeight() {
                return window.innerHeight;
            },
            scrollTo: function(opts) {
                var top = (typeof opts === 'object' ? (opts.top || 0) : (opts || 0));
                var behavior = (typeof opts === 'object' ? opts.behavior : undefined);
                window.scrollTo({ top: top + _contentOffsetTop, behavior: behavior });
            },
            addEventListener: function(type, fn, opts) {
                window.addEventListener(type, fn, opts);
            },
            removeEventListener: function(type, fn, opts) {
                window.removeEventListener(type, fn, opts);
            },
        };
    }

    /**
     * Set the canvas elements' CSS height to the lesser of window.innerHeight and
     * the gallery's total content height.  When the gallery has fewer rows than the
     * viewport, capping the canvas at _riverTotalHeight prevents the canvas from
     * overflowing #srcScrollContent (which is sized to _riverTotalHeight), which
     * would otherwise extend document.body.scrollHeight by window.innerHeight and
     * create blank scroll space below the last photo row.
     */
    function _fitContainerHeight() {
        var maxH = window.innerHeight;
        // Cap at actual content height when the gallery fits within one viewport.
        // River layout stores total height in _riverTotalHeight; grid layout computes it
        // from row count × (rowHeight + gap).  Using window.innerHeight before items are
        // loaded (_gallery null or totalH === 0) is safe — setItems() will correct it.
        var totalH = 0;
        if (_gallery) {
            if (_gallery.layoutMode === 'river') {
                totalH = _gallery._riverTotalHeight || 0;
            } else {
                totalH = _gallery.itemsPerRow > 0
                    ? Math.ceil(_gallery.total / _gallery.itemsPerRow) * (_gallery.rowHeight + _gallery.gap) - _gallery.gap + _gallery.padding * 2
                    : 0;
            }
        }
        var h = (totalH > 0 && totalH < maxH) ? totalH : maxH;
        var srcCanvas = document.getElementById('srcCanvas');
        var srcOverlay = document.getElementById('srcOverlayCanvas');
        if (srcCanvas) srcCanvas.style.height = h + 'px';
        if (srcOverlay) {
            srcOverlay.style.height = h + 'px';
            srcOverlay.style.marginTop = '-' + h + 'px';
        }
        // Recapture offset in case toolbar height changed (e.g. window resize)
        if (_canvasContainer) {
            _contentOffsetTop = _canvasContainer.getBoundingClientRect().top + window.scrollY;
        }
    }

    /**
     * Show the canvas grid and hide the DOM grid.
     * Creates a new WebGLGallery instance if needed.
     * @param {Object} [layoutOpts]
     * @param {string} [layoutOpts.layoutMode] - 'river' | 'grid'
     * @param {number} [layoutOpts.targetRowHeight] - row height for river layout
     * @param {number} [layoutOpts.gap] - gap between items
     * @param {number} [layoutOpts.cornerRadius] - thumbnail corner radius
     */
    function show(layoutOpts) {
        var lo = layoutOpts || {};
        _domGrid.style.display = 'none';
        _canvasContainer.style.display = '';
        // Remove the container's bottom padding while the canvas is active.
        // #container has padding-bottom: 3rem which would otherwise create extra
        // page scroll below #srcScrollContent, causing the sticky canvas to
        // un-stick and reveal blank space at the end of the gallery.
        var containerEl = document.getElementById('container');
        if (containerEl) containerEl.style.paddingBottom = '0';
        // Capture the Y-offset of the canvas container in the page now that it is
        // visible.  getBoundingClientRect() forces a synchronous reflow so the
        // value is accurate immediately after display is restored.
        _contentOffsetTop = _canvasContainer.getBoundingClientRect().top + window.scrollY;
        _fitContainerHeight();

        if (_resizeHandler) window.removeEventListener('resize', _resizeHandler);
        _resizeHandler = function() {
            _fitContainerHeight();
            if (_gallery) _gallery.resize();
        };
        window.addEventListener('resize', _resizeHandler);

        if (_gallery) {
            _gallery.destroy();
            _gallery = null;
        }

        var canvas = document.getElementById('srcCanvas');
        var overlay = document.getElementById('srcOverlayCanvas');
        // Keep the canvas transparent until the first GL frame is drawn so the
        // transition from subfolder tiles to the photo grid has no flash.
        if (canvas) canvas.style.opacity = '0';
        var scrollContainer = _buildPageScrollProxy();    // wraps window scroll
        var scrollContent = document.getElementById('srcScrollContent');

        var _initTargetH = lo.targetRowHeight || 160;
        var deleteBtn = document.getElementById('src-hover-delete-btn');
        _gallery = new WebGLGallery({
            embedded: true,
            canvas: canvas,
            overlayCanvas: overlay,
            scrollContainer: scrollContainer,
            scrollContent: scrollContent,
            layoutMode: lo.layoutMode || 'river',
            targetRowHeight: _initTargetH,
            gap: lo.gap != null ? lo.gap : 4,
            cornerRadius: lo.cornerRadius != null ? lo.cornerRadius : 0,
            padding: 8,
            deleteBtn: deleteBtn,
        });
        // Grid layout sizes cells by minItemWidth, not targetRowHeight
        if ((lo.layoutMode || 'river') === 'grid') _gallery.minItemWidth = _initTargetH;

        // Patch updateVisibleDateRange to also update the local date picker pill text.
        // The gallery writes to #folderSubrowDate (hidden sink) and sends view-date-range to
        // the shell, but in sources the picker is inside this iframe — keep it in sync here.
        (function(g) {
            var orig = g.updateVisibleDateRange.bind(g);
            var pillText = document.getElementById('od4DateRangeText');
            g.updateVisibleDateRange = function() {
                orig();
                if (pillText && g._lastVisibleDateText) pillText.textContent = g._lastVisibleDateText;
            };
        }(_gallery));

        // Wire click/context-menu via hitTest
        canvas.addEventListener('click', _handleClick);
        canvas.addEventListener('contextmenu', _handleContextMenu);

        // Wire delete button click (positioning is handled by gallery's updateDeleteButton)
        if (deleteBtn) deleteBtn.addEventListener('click', _handleDeleteClick);
    }

    function _handleClick(e) {
        if (!isActive()) return;
        var idx = _gallery.hitTest(e.clientX, e.clientY);
        if (idx >= 0 && idx < _gallery.items.length) {
            // Selection circle is handled by the gallery internally — skip to avoid opening OneUp
            if (_gallery._hitTestSelectCircle && _gallery._hitTestSelectCircle(e.clientX, e.clientY, idx)) return;
            var item = _gallery.items[idx];
            // Compute thumbnail screen rect for OneUp zoom animation
            // (mirrors webgl2-timeline.js openPhoto pattern)
            var _ir = _gallery._getItemRect(idx);
            var _cr = _gallery.canvas.getBoundingClientRect();
            var thumbRect = _ir ? {
                x: _cr.left + _ir.x,
                y: _cr.top + _ir.y - _gallery.scrollY,
                w: _ir.w,
                h: _ir.h,
            } : null;
            _onPhotoClick(item, idx, _gallery.items, thumbRect);
        }
    }

    function _handleContextMenu(e) {
        if (!isActive()) return;
        e.preventDefault();
        var idx = _gallery.hitTest(e.clientX, e.clientY);
        if (idx >= 0 && idx < _gallery.items.length) {
            _onPhotoContextMenu(_gallery.items[idx], e.clientX, e.clientY);
        }
    }

    function _handleDeleteClick(e) {
        if (!isActive()) return;
        e.stopPropagation();
        var idx = _gallery.hoveredIndex;
        if (idx >= 0 && idx < _gallery.items.length) {
            _onPhotoDelete(_gallery.items[idx], idx);
        }
    }

    /**
     * Hide the canvas grid and restore the DOM grid.
     */
    function hide() {
        if (_resizeHandler) {
            window.removeEventListener('resize', _resizeHandler);
            _resizeHandler = null;
        }
        if (_gallery) {
            _gallery.destroy();
            _gallery = null;
        }
        var canvas = document.getElementById('srcCanvas');
        if (canvas) {
            canvas.removeEventListener('click', _handleClick);
            canvas.removeEventListener('contextmenu', _handleContextMenu);
        }
        var deleteBtn = document.getElementById('src-hover-delete-btn');
        if (deleteBtn) {
            deleteBtn.style.display = 'none';
            deleteBtn.removeEventListener('click', _handleDeleteClick);
        }
        // Restore #container bottom padding
        var _containerEl = document.getElementById('container');
        if (_containerEl) _containerEl.style.paddingBottom = '';
        if (_canvasContainer) _canvasContainer.style.display = 'none';
        if (_domGrid) _domGrid.style.display = '';
    }

    /**
     * Feed photo items to the gallery.
     * @param {Array<Object>} photos — raw photo objects from the SharePoint API response
     */
    function setItems(photos) {
        if (!_gallery) return;
        var items = [];
        for (var i = 0; i < photos.length; i++) {
            var p = photos[i];
            var itemId = p.id && p.id.indexOf('LocalId_') === 0 ? 'lid:' + p.id.slice('LocalId_'.length) : p.id;
            var pDriveId = (p.parentReference && p.parentReference.driveId);
            if (!pDriveId && p.id) {
                var bang = p.id.indexOf('!');
                if (bang > 0) pDriveId = p.id.slice(0, bang).toLowerCase();
            }
            items.push({
                id: itemId,
                driveItemId: itemId,
                driveId: pDriveId || 'local',
                name: p.name || '',
                width: p.image ? p.image.width : 0,
                height: p.image ? p.image.height : 0,
                isVideo: p.video ? 1 : 0,
                duration: p.video ? p.video.duration : 0,
                takenDateTime: p.photo ? p.photo.takenDateTime : null,
                isFavorite: p.isFavorite ? 1 : 0,
                fileSystemId: p._fileSystemId || null,
                modTimeSec: p._modTimeSec || 0,
            });
        }
        // Suppress the initial loadVisibleTextures() call inside setItems()
        // so we can resolve thumbnailIds first and use the batch path.
        _gallery._suppressTextureLoad = true;
        _gallery.setItems(items);
        _gallery._suppressTextureLoad = false;
        _setItemsGen++;
        _resolveEmbeddedThumbnails(items, _setItemsGen);
        // Reveal the canvas after the first GL frame has been drawn to screen.
        // Two rAFs: first fires before the browser paints (GL render), second fires after.
        var _revealCanvas = document.getElementById('srcCanvas');
        if (_revealCanvas && _revealCanvas.style.opacity === '0') {
            requestAnimationFrame(function() {
                requestAnimationFrame(function() {
                    if (_revealCanvas) _revealCanvas.style.opacity = '';
                });
            });
        }
        // After layout, cap canvas height to actual content height so the canvas
        // does not overflow #srcScrollContent when the gallery fits in one viewport.
        // Overflow would extend document.body.scrollHeight by window.innerHeight,
        // creating blank scroll space below the last photo row.
        _fitContainerHeight();
        // Re-sync the WebGL viewport and maxScroll with the corrected canvas height.
        _gallery.resize();
        // Recapture _contentOffsetTop after all synchronous DOM changes settle.
        // #folderSubrow is hidden in showFolderBrowser() and shown by SourcesSubrow.updateDate()
        // synchronously AFTER setItems() returns, shifting #photoCanvas down by the subrow height.
        // Deferring to the next animation frame captures the final Y position with the subrow visible,
        // preventing page scroll from extending ~subrow-height past the gallery content.
        requestAnimationFrame(function() {
            if (_canvasContainer) {
                _contentOffsetTop = _canvasContainer.getBoundingClientRect().top + window.scrollY;
            }
        });
        // Sync scroll content height after layout so the page scrollbar matches the gallery's content.
        var scrollContent = document.getElementById('srcScrollContent');
        if (scrollContent) {
            var totalH = _gallery.layoutMode === 'river'
                ? _gallery._riverTotalHeight
                : Math.ceil(_gallery.total / Math.max(1, _gallery.itemsPerRow)) * (_gallery.rowHeight + _gallery.gap) - _gallery.gap + _gallery.padding * 2;
            scrollContent.style.height = totalH + 'px';
        }
        // Wire scroll-date display after layout is complete (mirrors gallery view's #visible-date-range).
        // Must be done here (not in show()) so it's not active during the initial calculateRiverLayout call.
        var _dateEl = document.getElementById('folderSubrowDate');
        if (_dateEl) {
            _gallery._visibleDateRange = _dateEl;
            _gallery._hideDateRange = false;
            _gallery._lastVisibleDateText = '';
        }
        if (_gallery.updateVisibleDateRange) _gallery.updateVisibleDateRange();
    }

    /**
     * Update layout parameters (called when zoom/density changes).
     */
    function updateLayout(layoutOpts) {
        if (!_gallery) return;
        var lo = layoutOpts || {};
        if (lo.layoutMode != null) _gallery.layoutMode = lo.layoutMode;
        if (lo.targetRowHeight != null) {
            _gallery.targetRowHeight = lo.targetRowHeight;
            // Grid layout uses minItemWidth, not targetRowHeight, to size cells
            if (_gallery.layoutMode === 'grid') _gallery.minItemWidth = lo.targetRowHeight;
        }
        if (lo.gap != null) _gallery.gap = lo.gap;
        if (lo.cornerRadius != null) _gallery.cornerRadius = lo.cornerRadius;

        // For grid: capture scroll ratio before recalculate so zoom doesn't jump the page
        var _gridScrollRatio = 0;
        if (_gallery.layoutMode === 'grid' && _gallery.maxScroll > 0) {
            _gridScrollRatio = _gallery.scrollY / _gallery.maxScroll;
        }

        // Recalculate layout
        if (_gallery.layoutMode === 'river') {
            _gallery.calculateRiverLayout(0);
        } else {
            _gallery.calculateLayout();
        }
        // Update canvas height for new content size, then sync WebGL viewport.
        _fitContainerHeight();
        _gallery.resize();
        // Update scroll content height
        var scrollContent = document.getElementById('srcScrollContent');
        if (scrollContent) {
            var totalH = _gallery.layoutMode === 'river'
                ? _gallery._riverTotalHeight
                : Math.ceil(_gallery.total / Math.max(1, _gallery.itemsPerRow)) * (_gallery.rowHeight + _gallery.gap) - _gallery.gap + _gallery.padding * 2;
            scrollContent.style.height = totalH + 'px';

            // Restore scroll ratio for grid after height change so zoom doesn't move the page
            if (_gallery.layoutMode === 'grid' && _gridScrollRatio > 0) {
                var newMaxScroll = Math.max(0, totalH - window.innerHeight);
                var newScrollY = _gridScrollRatio * newMaxScroll;
                _gallery.scrollY = newScrollY;
                _gallery.targetScrollY = newScrollY;
                window.scrollTo(0, newScrollY + _contentOffsetTop);
            }
        }
        _gallery.needsRender = true;
        _gallery.loadVisibleTextures();
    }

    /**
     * Resolve thumbnailIds for embedded items using the thumbnail_resolve SQL
     * query, then assign them to _gallery.items so loadVisibleTextures uses the
     * fast batch path instead of individual Nucleus requests.
     */
    async function _resolveEmbeddedThumbnails(items, gen) {
        if (!_gallery || !items.length) return;
        var sql = window.ViewLib && window.ViewLib.SQL;
        if (!sql) return;
        try {
            var fsIds = [], diIds = [];
            for (var i = 0; i < items.length; i++) {
                if (items[i].fileSystemId) fsIds.push(items[i].fileSystemId);
                if (items[i].driveItemId) diIds.push(items[i].driveItemId);
            }
            if (fsIds.length === 0 && diIds.length === 0) return;
            var thumbRows = await sql.named('thumbnail_resolve', {
                params: { fs_ids: JSON.stringify(fsIds), di_ids: JSON.stringify(diIds) },
                'with': { with_boxsize: {} }
            });
            if (gen !== _setItemsGen || !_gallery) return;
            // Build lookup: fileSystemId/driveItemId → best thumbnailId (smallest
            // box size that meets the display need, matching _fetchPageViaSQL logic)
            var fsThumb = {}, diThumb = {};
            for (var j = 0; j < thumbRows.length; j++) {
                var r = thumbRows[j];
                if (r.fileSystemId) {
                    if (!fsThumb[r.fileSystemId] || r.id < fsThumb[r.fileSystemId]) fsThumb[r.fileSystemId] = r.id;
                }
                if (r.driveItemId) {
                    if (!diThumb[r.driveItemId] || r.id < diThumb[r.driveItemId]) diThumb[r.driveItemId] = r.id;
                }
            }
            // Assign thumbnailIds to gallery items
            var resolved = 0;
            var resolvedMap = _onThumbnailsResolved ? {} : null;
            for (var k = 0; k < _gallery.items.length; k++) {
                var gi = _gallery.items[k];
                if (!gi || gi.thumbnailId) continue;
                var th = (items[k] && items[k].fileSystemId && fsThumb[items[k].fileSystemId]) || diThumb[gi.driveItemId];
                if (th) {
                    gi.thumbnailId = th;
                    gi.textureKey = th;
                    _gallery.thumbIdToItem.set(gi.textureKey, gi);
                    if (resolvedMap) resolvedMap[k] = th;
                    resolved++;
                }
            }
            if (resolved > 0) _gallery.loadVisibleTextures();
            if (resolvedMap && resolved > 0) _onThumbnailsResolved(resolvedMap);
        } catch (e) {
            console.warn('[sources-photo-canvas] thumbnail resolve failed:', e);
        }
    }

    /** @returns {boolean} true if the canvas gallery is currently active */
    function isActive() { return !!_gallery && _gallery._initComplete; }

    /** @returns {WebGLGallery|null} the active gallery instance */
    function getGallery() { return _gallery; }

    return {
        init: init,
        show: show,
        hide: hide,
        setItems: setItems,
        updateLayout: updateLayout,
        isActive: isActive,
        getGallery: getGallery,
    };
})();
