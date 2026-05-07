// Copyright (c) Microsoft Corporation.
/* eslint-disable no-undef, no-unused-vars */
WebGLGallery.prototype.resortInPlace = async function(order) {
    const t0 = performance.now();
    this.sortOrder = order;
    this.sortQuery = order !== 'desc' ? `&sortOrder=${order}` : '';

    // Update button
    const arrow = document.querySelector('#sort-btn .sort-arrow');
    if (arrow) arrow.textContent = order === 'desc' ? '\u2193' : '\u2191';
    const btn = document.getElementById('sort-btn');
    if (btn) btn.title = order === 'desc' ? 'Showing newest first' : 'Showing oldest first';

    // Clear items and page tracking — re-fetch from server in new order.
    // Textures (keyed by thumbnailId) stay on the GPU.
    const preservedTextures = this.textures.size;
    this.items = new Array(this.total);
    this.thumbIdToItem = new Map();
    if (typeof _rebuildIdMap === 'function') _rebuildIdMap();
    this._loadedPages = new Set();
    // Reverse the existing cache instead of re-querying (instant vs 800ms+)
    if (this._sortedIdCache) {
        this._sortedIdCache.reverse();
    } else {
        await this._buildSortedIdCache();
    }

    // Reset scroll to top
    this.targetScrollY = 0;
    this.scrollY = 0;
    if (this.scrollContainer) this.scrollContainer.scrollTop = 0;

    // Recalculate layout
    if (this.layoutMode === 'river') {
        this.calculateRiverLayout(0);
    } else {
        this.calculateLayout();
    }

    // Fetch first page of data in new sort order
    this._lastAction = 'resort';
    await this.loadViewportItems();
    this.needsRender = true;
    this.loadVisibleTextures();
    this._lastVisibleDateText = '';  // force refresh — sort order changed
    this.updateVisibleDateRange();

    // Update scrubber if active — reverse existing boundaries instead of re-querying
    if (this._scrubber && this._scrubber.enabled) {
        if (this._scrubber.yearBoundaries && this._scrubber.yearBoundaries.length > 0
            && this._scrubber._boundariesSortOrder && this._scrubber._boundariesSortOrder !== this.sortOrder) {
            this._scrubber.yearBoundaries.reverse();
            // Recompute startIndex from reversed counts
            var idx = 0;
            for (var si = 0; si < this._scrubber.yearBoundaries.length; si++) {
                this._scrubber.yearBoundaries[si].startIndex = idx;
                idx += this._scrubber.yearBoundaries[si].count;
            }
            if (this._scrubber.monthBoundaries) {
                this._scrubber.monthBoundaries.reverse();
                idx = 0;
                for (var mi = 0; mi < this._scrubber.monthBoundaries.length; mi++) {
                    this._scrubber.monthBoundaries[mi].startIndex = idx;
                    idx += this._scrubber.monthBoundaries[mi].count;
                }
            }
            this._scrubber._boundariesSortOrder = this.sortOrder;
            this._scrubber.renderLabels();
        } else if (!this._scrubber.yearBoundaries || !this._scrubber.yearBoundaries.length) {
            this._scrubber.fetchYearBoundaries();
        }
        // else: boundaries already match current sort order, no change needed
    }

    console.log(`[perf] resortInPlace(${order}): re-fetched in ${(performance.now() - t0).toFixed(0)}ms, ${preservedTextures} textures preserved on GPU`);
};

WebGLGallery.prototype.setZoom = function(newZoom) {
    const scrollRatio = this.maxScroll > 0 ? this.targetScrollY / this.maxScroll : 0;

    this.zoomLevel = newZoom;
    this.minItemWidth = this.baseItemWidth * this.zoomLevel;

    localStorage.setItem('webglZoomLevel', this.zoomLevel.toString());

    if (this.layoutMode === 'river') {
        // Map zoom [0.25..1.5] → targetRowHeight [100..400px]
        this.targetRowHeight = 100 + (newZoom - 0.7) / (1.5 - 0.7) * 300;
        localStorage.setItem('webglRiverRowHeight', this.targetRowHeight.toString());
        this.calculateRiverLayout(0);
    } else {
        this.calculateLayout();
    }

    this.targetScrollY = scrollRatio * this.maxScroll;
    this.scrollY = this.targetScrollY;
    if (this.scrollContainer) {
        this.scrollContainer.scrollTop = this.targetScrollY;
    }

    this.needsRender = true;
    this.loadVisibleTextures();
    this.scheduleLoadVisible();
    if (this._scrubber && this._scrubber.enabled) this._scrubber.updateAnchorMarker();
};

WebGLGallery.prototype.resize = function() {
    const dpr = window.devicePixelRatio || 1;
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    // Sync overlay canvas resolution (CSS size set by sticky layout)
    if (this.overlayCanvas) {
        this.overlayCanvas.width = rect.width;
        this.overlayCanvas.height = rect.height;
    }

    if (this.layoutMode === 'river') {
        this.calculateRiverLayout(0);
    } else {
        this.calculateLayout();
    }

    // After layout shift, ensure selected photo is still visible
    if (this.selectedIndex >= 0) {
        this.scrollToSelected();
    }
    if (this._scrubber && this._scrubber.enabled) {
        this._scrubber.renderLabels();
        this._scrubber.updateAnchorMarker();
    }
};

WebGLGallery.prototype.scrollToSelected = function() {
    if (this.selectedIndex < 0 || !this.scrollContainer) return;
    let itemTop, itemBottom;
    if (this.layoutMode === 'river') {
        const r = this._riverLayout[this.selectedIndex];
        if (!r) return;
        itemTop = r.y;
        itemBottom = r.y + r.h;
    } else {
        const row = Math.floor(this.selectedIndex / this.itemsPerRow);
        itemTop = this.padding + row * this.rowHeight;
        itemBottom = itemTop + this.itemSize;
    }
    const viewTop = this.scrollContainer.scrollTop;
    const viewHeight = this.scrollContainer.clientHeight;
    const viewBottom = viewTop + viewHeight;

    if (itemTop < viewTop) {
        this.scrollContainer.scrollTop = itemTop;
    } else if (itemBottom > viewBottom) {
        this.scrollContainer.scrollTop = itemBottom - viewHeight;
    }
};

// Jump ~1 viewport of rows in river mode, keeping same column position
WebGLGallery.prototype._riverJumpRows = function(fromIndex, direction, viewportHeight) {
    const cur = this._riverLayout[fromIndex];
    if (!cur) return fromIndex;
    const curMidX = cur.x + cur.w / 2;
    // Find current row
    let curRow = -1;
    for (let ri = 0; ri < this._riverRowStart.length; ri++) {
        if (this._riverRowStart[ri] <= fromIndex && this._riverRowEnd[ri] > fromIndex) {
            curRow = ri;
            break;
        }
    }
    if (curRow < 0) return fromIndex;
    // Walk rows to find one ~1 viewport away
    let accumulated = 0;
    let targetRow = curRow;
    if (direction > 0) {
        for (let ri = curRow + 1; ri < this._riverRowStart.length; ri++) {
            const rowItem = this._riverLayout[this._riverRowStart[ri]];
            if (rowItem) accumulated = rowItem.y - cur.y;
            if (accumulated >= viewportHeight * 0.9) { targetRow = ri; break; }
            targetRow = ri;
        }
    } else {
        for (let ri = curRow - 1; ri >= 0; ri--) {
            const rowItem = this._riverLayout[this._riverRowStart[ri]];
            if (rowItem) accumulated = cur.y - rowItem.y;
            if (accumulated >= viewportHeight * 0.9) { targetRow = ri; break; }
            targetRow = ri;
        }
    }
    if (targetRow === curRow) return fromIndex;
    // Find item in target row closest to same x position
    let bestIdx = this._riverRowStart[targetRow];
    let bestDist = Infinity;
    for (let k = this._riverRowStart[targetRow]; k < this._riverRowEnd[targetRow]; k++) {
        const rk = this._riverLayout[k];
        if (rk) {
            const dist = Math.abs(rk.x + rk.w / 2 - curMidX);
            if (dist < bestDist) { bestDist = dist; bestIdx = k; }
        }
    }
    return bestIdx;
};

WebGLGallery.prototype.navigateToPhoto = function(photoId) {
    const item = this.thumbIdToItem.get(photoId);
    let idx = item != null ? this.items.indexOf(item) : -1;
    if (idx < 0) {
        idx = this.items.findIndex(it => it && it.thumbnailId === photoId);
    }
    if (idx >= 0) {
        this.selectedIndex = idx;
        this.detailsPaneOpen = true;
        this.needsRender = true;
        this.scrollToSelected();
    }
};

WebGLGallery.prototype.calculateLayout = function() {
    const viewportWidth = this.canvas.width / (window.devicePixelRatio || 1);

    this.itemsPerRow = Math.max(1, Math.floor((viewportWidth - 2 * this.padding + this.gap) / (this.minItemWidth + this.gap)));
    this.itemSize = (viewportWidth - 2 * this.padding - this.gap * (this.itemsPerRow - 1)) / this.itemsPerRow;
    this.rowHeight = this.itemSize + this.gap;

    const itemCount = this._unfilteredItems ? this.items.length : (this.total || this.items.length);
    const totalRows = Math.ceil(itemCount / this.itemsPerRow);
    const totalHeight = this.padding + totalRows * this.rowHeight + this.padding;
    const viewportHeight = this.canvas.height / (window.devicePixelRatio || 1);
    this.maxScroll = Math.max(0, totalHeight - viewportHeight);

    // Cache layout row on each item for O(1) texture-eviction lookups
    const ipr = this.itemsPerRow;
    for (let i = 0; i < this.items.length; i++) {
        if (this.items[i]) this.items[i]._layoutRow = Math.floor(i / ipr);
    }

    if (this.scrollContent) {
        this.scrollContent.style.height = `${totalHeight}px`;
    }

    this.clampScroll();
    this.updateVisibleDateRange();
};

WebGLGallery.prototype._maybeResizeBatch = function() {
    // Recompute batchSize on dramatic window resize (e.g. snap to half-screen).
    // Only act if the new value differs by >25% to avoid churn.
    if (!this.rowHeight || !this.itemsPerRow) return;
    const vpHeight = this.canvas.height / (window.devicePixelRatio || 1);
    const visibleItems = (Math.ceil(vpHeight / this.rowHeight) + 5) * this.itemsPerRow;
    const ideal = Math.min(500, Math.max(100, Math.ceil(visibleItems / 50) * 50));
    if (Math.abs(ideal - this.batchSize) / this.batchSize < 0.25) return;
    const old = this.batchSize;
    this.batchSize = ideal;
    // Rebuild page tracking with the new batch size
    this._loadedPages = new Set();
    for (let i = 0; i < this.items.length; i += this.batchSize) {
        const page = Math.floor(i / this.batchSize);
        // Mark page as loaded only if all its slots are populated
        const end = Math.min(i + this.batchSize, this.items.length);
        let allLoaded = true;
        for (let j = i; j < end; j++) {
            if (!this.items[j]) { allLoaded = false; break; }
        }
        if (allLoaded) this._loadedPages.add(page);
    }
    console.log(`[perf] batchSize ${old} → ${ideal} (resize)`);
};

WebGLGallery.prototype.clampScroll = function() {
    this.targetScrollY = Math.max(0, Math.min(this.targetScrollY, this.maxScroll));
    if (this.scrollContainer) {
        this.scrollContainer.scrollTop = this.targetScrollY;
    }
};

// ---- RIVER LAYOUT HELPERS ----

WebGLGallery.prototype._getItemAspect = function(index) {
    const item = this.items[index];
    if (item && item.aspectRatio) return item.aspectRatio;
    const texData = item && item.textureKey ? this.textures.get(item.textureKey) : null;
    if (texData && texData.height > 0) return texData.width / texData.height;
    return 1.0;
};

// Binary search: returns index of last row whose top Y <= targetY
WebGLGallery.prototype._riverBinarySearch = function(targetY) {
    const arr = this._riverRowY;
    if (!arr.length) return 0;
    let lo = 0, hi = arr.length - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (arr[mid] <= targetY) lo = mid; else hi = mid - 1;
    }
    return lo;
};

// Returns { startIndex, endIndex } of visible items in river mode
WebGLGallery.prototype._riverVisibleRange = function(scrollY, viewportHeight, buffer) {
    if (!this._riverRowY.length) return { startIndex: 0, endIndex: 0 };
    const topY = scrollY - buffer * (this.targetRowHeight + this.gap);
    const botY = scrollY + viewportHeight + buffer * (this.targetRowHeight + this.gap);

    const startRow = Math.max(0, this._riverBinarySearch(Math.max(0, topY)));
    let endRow = startRow;
    while (endRow < this._riverRowY.length - 1 && this._riverRowY[endRow] < botY) endRow++;

    const startIndex = this._riverRowStart[startRow] !== undefined ? this._riverRowStart[startRow] : 0;
    const endIndex = this._riverRowEnd[Math.min(endRow, this._riverRowEnd.length - 1)] || this._riverLayoutCount;
    return { startIndex: Math.max(0, startIndex), endIndex: Math.min(this.items.length, endIndex) };
};

// Unified rect accessor — scroll-absolute coords
WebGLGallery.prototype._getItemRect = function(index) {
    if (this.layoutMode === 'river') {
        return this._riverLayout[index] || null;
    }
    const row = Math.floor(index / this.itemsPerRow);
    const col = index % this.itemsPerRow;
    return {
        x: this.padding + col * (this.itemSize + this.gap),
        y: this.padding + row * this.rowHeight,
        w: this.itemSize,
        h: this.itemSize
    };
};

// Row-packing algorithm: fills rows to contentWidth at targetRowHeight
WebGLGallery.prototype.calculateRiverLayout = function(fromIndex = 0) {
    const viewportWidth = this.canvas.width / (window.devicePixelRatio || 1);
    const contentWidth = viewportWidth - 2 * this.padding;
    const targetH = this.targetRowHeight;
    const gap = this.gap;
    const items = this.items;
    const n = items.length;

    if (fromIndex === 0) {
        this._riverLayout = [];
        this._riverRowY = [];
        this._riverRowStart = [];
        this._riverRowEnd = [];
        this._riverTotalHeight = 0;
        this._riverLayoutCount = 0;
    }

    let rowY = fromIndex === 0
        ? this.padding
        : (this._riverRowY.length > 0
            ? this._riverRowY[this._riverRowY.length - 1] + (this._riverRowEnd.length > 0
                ? (this._riverLayout[this._riverRowEnd[this._riverRowEnd.length - 1] - 1] || { h: targetH }).h + gap
                : targetH + gap)
            : this.padding);

    // If resuming, recompute rowY from last row
    if (fromIndex > 0 && this._riverRowEnd.length > 0) {
        const lastRowIdx = this._riverRowEnd.length - 1;
        const lastItemInRow = this._riverRowEnd[lastRowIdx] - 1;
        const lastRect = this._riverLayout[lastItemInRow];
        rowY = lastRect ? lastRect.y + lastRect.h + gap : rowY;
    }

    let i = fromIndex;
    while (i < n) {
        // Build a row: accumulate items until natural widths would exceed contentWidth
        const rowStart = i;
        let rowNaturalW = 0;
        let j = i;
        while (j < n) {
            const ar = items[j] ? this._getItemAspect(j) : 1.0;
            const natW = ar * targetH;
            // Always include first item; stop before adding subsequent items that overflow
            if (j > rowStart && rowNaturalW + gap + natW > contentWidth) break;
            rowNaturalW += (j > rowStart ? gap : 0) + natW;
            j++;
        }
        const rowEnd = j; // exclusive
        const isLastRow = (rowEnd >= n);

        if (rowEnd === rowStart) { i++; continue; } // skip null slot

        // Compute natural width sum (excluding gaps) for scaling
        let naturalWidthSum = 0;
        for (let k = rowStart; k < rowEnd; k++) {
            naturalWidthSum += (items[k] ? this._getItemAspect(k) : 1.0) * targetH;
        }
        const gapsInRow = rowEnd - rowStart - 1;
        const usableW = contentWidth - gapsInRow * gap;

        // Compute row height
        let rowHeight;
        if (isLastRow) {
            rowHeight = targetH;
            // Single wide item: fit to width
            if (rowEnd - rowStart === 1) {
                const ar = items[rowStart] ? this._getItemAspect(rowStart) : 1.0;
                if (ar * targetH > contentWidth) rowHeight = contentWidth / ar;
            }
        } else {
            // Full row: scale to fill contentWidth
            const scale = usableW / naturalWidthSum;
            rowHeight = targetH * scale;
        }
        rowHeight = Math.round(rowHeight);

        // Register this row
        this._riverRowY.push(rowY);
        this._riverRowStart.push(rowStart);
        this._riverRowEnd.push(rowEnd);

        // Assign per-item rects
        const scale = isLastRow ? 1 : usableW / naturalWidthSum;
        const rowIdx = this._riverRowY.length - 1;
        let xCursor = this.padding;
        for (let k = rowStart; k < rowEnd; k++) {
            const ar = items[k] ? this._getItemAspect(k) : 1.0;
            let itemW;
            if (k === rowEnd - 1 && !isLastRow) {
                // Last item in a full row: assign remaining pixels to avoid float gaps
                itemW = this.padding + contentWidth - xCursor;
            } else {
                itemW = Math.round(ar * targetH * scale);
            }
            this._riverLayout[k] = { x: xCursor, y: rowY, w: Math.max(1, itemW), h: rowHeight };
            if (items[k]) items[k]._layoutRow = rowIdx;
            xCursor += itemW + gap;
        }

        rowY += rowHeight + gap;
        i = rowEnd;
    }

    this._riverLayoutCount = n;
    this._riverTotalHeight = rowY + this.padding;
    this.maxScroll = Math.max(0, this._riverTotalHeight - this.canvas.height / (window.devicePixelRatio || 1));

    if (this.scrollContent) {
        this.scrollContent.style.height = `${this._riverTotalHeight}px`;
    }
    this.updateVisibleDateRange();
};

WebGLGallery.prototype._scheduleRiverRelayout = function() {
    if (this._riverRelayoutTimer) clearTimeout(this._riverRelayoutTimer);
    this._riverRelayoutTimer = setTimeout(() => {
        this._riverRelayoutTimer = null;
        this.calculateRiverLayout(0);
        this.needsRender = true;
    }, 100);
};

WebGLGallery.prototype._switchLayoutMode = function() {
    // Reset selection/hover
    this.selectedIndex = -1;
    this.hoveredIndex = -1;
    document.getElementById('selection-ring').style.display = 'none';
    document.getElementById('info-btn').style.display = 'none';
    document.getElementById('fav-btn-wrap').style.display = 'none';
    this.updateHoverVideo();

    const scrollRatio = this.maxScroll > 0 ? this.targetScrollY / this.maxScroll : 0;

    if (this.layoutMode === 'river') {
        this._riverLayout = [];
        this._riverRowY = [];
        this._riverRowStart = [];
        this._riverRowEnd = [];
        this._riverTotalHeight = 0;
        this._riverLayoutCount = 0;
        this.calculateRiverLayout(0);
    } else {
        this.calculateLayout();
    }

    // Restore approximate scroll position
    const newScroll = Math.round(scrollRatio * this.maxScroll);
    this.targetScrollY = newScroll;
    this.scrollY = newScroll;
    if (this.scrollContainer) {
        this.scrollContainer.scrollTop = newScroll;
    }

    this.needsRender = true;
    this.loadVisibleTextures();
    this.scheduleLoadVisible();
};

WebGLGallery.prototype.init = async function() {
    // Reset init flag so empty-state checks don't fire prematurely during reload
    this._initComplete = false;
    // Reset sorted-ID cache so reloadWithFilters picks up new filter params
    this._sortedIdCache = null;
    // First page metadata + thumbnails. On 503 (DB not ready), return — WS ItemAdded retries init().
    try { await this.loadFirstPage(); } catch (e) {
        if (this._wsItemAddedSeen) { // WS saw items while waiting for 503 — retry now
            try { await this.loadFirstPage(); } catch (e2) { return; }
        } else { return; }
    } // Update title if date-filtered or collection-filtered (dateFilter=1 = shell Filters pane)
    const isShellDateFilter = new URLSearchParams(window.location.search).get('dateFilter') === '1';
    if (this.startDate && !isShellDateFilter) {
        const d = new Date(this.startDate);
        const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
        document.querySelector('h1').textContent = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
    } else if (this.collection) {
        try {
            const colResp = await fetch(`/api/collections/${encodeURIComponent(this.collection)}`);
            const col = await colResp.json();
            if (col && col.name) document.querySelector('h1').textContent = col.name;
        } catch (e) {}
    }
    document.getElementById('loading').style.display = 'none';
    document.getElementById('canvas').style.visibility = 'visible';
    this.calculateLayout();
    // Set batchSize once based on viewport; locked for the session to avoid invalidating page tracking.
    const visibleRows = Math.ceil(
        (this.canvas.height / (window.devicePixelRatio || 1)) / this.rowHeight
    ) + 5; // +5 buffer rows
    const visibleItems = visibleRows * this.itemsPerRow;
    this.batchSize = Math.min(500, Math.max(100, Math.ceil(visibleItems / 50) * 50));
    // Re-mark loaded pages fully covered by the first-page response.
    this._loadedPages = new Set();
    const fpCount = this.items.filter(x => x).length;
    for (let p = 0; p < Math.floor(fpCount / this.batchSize); p++) {
        this._loadedPages.add(p);
    }
    if (this.layoutMode === 'river') {
        this.calculateRiverLayout(0);
    }
    this._entranceStartTime = performance.now();
    this.needsRender = true;
    this.render();
    this.loadVisibleTextures();  // fetch nucleus thumbnails for items not in first-page blob payload

    this._initComplete = true;
    // Drain pre-init WS queue — _ingestSyncBatch deduplicates against first-page items.
    if (this._wsPreInitQueue && this._wsPreInitQueue.length > 0) {
        var queued = this._wsPreInitQueue;
        this._wsPreInitQueue = [];
        this._ingestSyncBatch(queued);
    }
    // Perf gate: signal FCI to shell via W3C User Timing (WebGL canvas is invisible to FCP/LCP).
    if (window.parent !== window) {
        const fciMark = performance.mark('vibe:fci');
        ViewLib.Messages.sendToShell({ type: 'vibe:fci', value: fciMark.startTime });
    }
    // Kick off loading for the partially-covered page beyond the first-page
    // response so items just past the initial payload don't stay as gray placeholders.
    this.scheduleLoadVisible();

    this.registerViewSettings();

    // Enable timeline scrubber (default on, user can opt out) — skip when gallery is empty
    if (this._scrubber && localStorage.getItem('webglTimelineScrubber') !== 'false' && this.total > 0) {
        this._scrubber.enable();
    }

    // Show empty-filter overlay if filters produced zero results
    this._updateEmptyState();

    // Flush any queued navigate-to-photo from shell
    if (this._pendingNavigatePhoto) {
        const pid = this._pendingNavigatePhoto;
        this._pendingNavigatePhoto = null;
        this.navigateToPhoto(pid);
    }

    if (this.prefetchEnabled) {
        setTimeout(() => this.startPrefetch(), 2000);
    }
};

WebGLGallery.prototype.loadFirstPage = async function() {
    // Pause sync streaming while we replace items with fresh DB data (prevents duplicates/corruption).
    // Streaming resumes from subsequent WS events after init() sets _initComplete=true.
    if (this._syncStreaming) this._stopSyncStreaming();
    // Calculate limit based on viewport size and zoom level
    const vpWidth = this.canvas.width / (window.devicePixelRatio || 1);
    const vpHeight = this.canvas.height / (window.devicePixelRatio || 1);
    const cols = Math.max(1, Math.floor((vpWidth - 2 * this.padding + this.gap) / (this.minItemWidth + this.gap)));
    const cellSize = (vpWidth - 2 * this.padding - this.gap * (cols - 1)) / cols;
    const rows = Math.ceil(vpHeight / (cellSize + this.gap));
    // Fetch enough to fill viewport + 2 extra rows, clamped to [200, 800]
    // Benchmark override: parent shell can set __benchLimit (zero overhead when not benchmarking)
    const benchLimit = (window.parent !== window && window.parent.__benchLimit) || null;
    const limit = benchLimit || Math.min(800, Math.max(200, cols * (rows + 2)));

    var sql = window.ViewLib && window.ViewLib.SQL;
    if (sql) {
        await this._loadFirstPageSQL(limit);
    } else {
        await this._loadFirstPageBinary(limit);
    }
};

WebGLGallery.prototype._loadFirstPageSQL = async function(limit) {
    var sql = window.ViewLib.SQL;
    performance.mark('vibe:thumb:fetch-start');

    // Build the sorted-ID cache first (includes filter clauses)
    await this._buildSortedIdCache();

    var total = this._sortedIdCache ? this._sortedIdCache.length : 0;
    if (total === 0) {
        this.items = [];
        this.total = 0;
        updatePhotoCount(0, this.mediaType);
        performance.mark('vibe:thumb:fetch-end');
        performance.mark('vibe:thumb:decode-end');
        return;
    }

    // Fetch first page of items using the cache
    var result = await this._fetchPageViaSQL(0, limit);
    var items = result ? result.items : [];
    performance.mark('vibe:thumb:fetch-end');

    // Assign textureKey + build index
    for (var i = 0; i < items.length; i++) {
        var item = items[i];
        if (item.driveItemId && !item.driveId) {
            var bang = item.driveItemId.indexOf('!');
            if (bang > 0) item.driveId = item.driveItemId.slice(0, bang).toLowerCase();
        }
        item.textureKey = item.thumbnailId || (item.driveItemId ? 'n:' + item.driveItemId : null);
        if (item.textureKey) {
            this.thumbIdToItem.set(item.textureKey, item);
        }
        if (item.width && item.height && item.height > 0) {
            item.aspectRatio = item.width / item.height;
        }
    }

    this.items = new Array(total);
    for (var j = 0; j < items.length; j++) this.items[j] = items[j];
    this.total = total;
    if (typeof _rebuildIdMap === 'function') _rebuildIdMap();
    this._initialSyncActive = !!this._wsItemAddedSeen;

    if (this.layoutMode === 'river' && this.scrollContent) {
        var estRows = Math.ceil(total / 3.5);
        var estHeight = this.padding + estRows * (this.targetRowHeight + this.gap) + this.padding;
        this.scrollContent.style.height = estHeight + 'px';
    }

    if (!this._prefetchUserChosen) {
        var autoDefault = total <= 1000;
        this.prefetchEnabled = autoDefault;
        localStorage.setItem('webglPrefetchAutoDefault', autoDefault.toString());
    }

    this._loadedPages = new Set();
    var coveredPages = Math.ceil(items.length / this.batchSize);
    for (var p = 0; p < coveredPages; p++) {
        this._loadedPages.add(p);
    }

    updatePhotoCount(total, this.mediaType);

    // Load thumbnail images via batch endpoint
    var thumbIds = [];
    for (var k = 0; k < items.length; k++) {
        if (items[k].thumbnailId) thumbIds.push(items[k].thumbnailId);
    }

    if (thumbIds.length > 0) {
        await this.loadBatch(thumbIds);
    }
    performance.mark('vibe:thumb:decode-end');

    this.notifyStatus('textures', this.textures.size);
};

WebGLGallery.prototype._loadFirstPageBinary = async function(limit) {
    performance.mark('vibe:thumb:fetch-start');
    const resp = await fetch(`/api/first-page?limit=${limit}${this.dateQuery}${this.collectionQuery}${this.folderQuery}${this.peopleQuery}${this.sortQuery}${this.mediaTypeQuery}${this.dimQuery}${this.nlQuery}${this.favoritesQuery}`);
    if (!resp.ok) {
        const err = await resp.text();
        let msg = 'Failed to load photos';
        try { msg = JSON.parse(err).error || msg; } catch {}
        const e = Object.assign(new Error(msg), { _status: resp.status });
        document.getElementById('loading').querySelector('p').textContent =
            resp.status === 503 ? 'Sorting your photos\u2026' : msg;
        throw e;
    }
    const buffer = await resp.arrayBuffer();
    performance.mark('vibe:thumb:fetch-end');
    const view = new DataView(buffer);
    let off = 0;

    // Parse metadata JSON
    const metaLen = view.getUint32(off, true); off += 4;
    const metaJson = new TextDecoder().decode(new Uint8Array(buffer, off, metaLen));
    off += metaLen;
    const { items, total } = JSON.parse(metaJson);

    // Assign textureKey + build index
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.driveItemId && !item.driveId) {
            const bang = item.driveItemId.indexOf('!');
            if (bang > 0) item.driveId = item.driveItemId.slice(0, bang).toLowerCase();
        }
        item.textureKey = item.thumbnailId || (item.driveItemId ? 'n:' + item.driveItemId : null);
        if (item.textureKey) {
            this.thumbIdToItem.set(item.textureKey, item);
        }
        if (item.width && item.height && item.height > 0) {
            item.aspectRatio = item.width / item.height;
        }
    }
    // Pre-allocate full-length array so scroll range is correct immediately
    this.items = new Array(total);
    for (let i = 0; i < items.length; i++) this.items[i] = items[i];
    this.total = total;
    if (typeof _rebuildIdMap === 'function') _rebuildIdMap();
    this._initialSyncActive = !!this._wsItemAddedSeen;

    // In river mode, set estimated scroll height immediately so scrollbar is right size
    if (this.layoutMode === 'river' && this.scrollContent) {
        const estRows = Math.ceil(total / 3.5);
        const estHeight = this.padding + estRows * (this.targetRowHeight + this.gap) + this.padding;
        this.scrollContent.style.height = `${estHeight}px`;
    }

    // Auto-determine prefetch default if user hasn't explicitly chosen
    if (!this._prefetchUserChosen) {
        const autoDefault = total <= 1000;
        this.prefetchEnabled = autoDefault;
        localStorage.setItem('webglPrefetchAutoDefault', autoDefault.toString());
    }

    this._loadedPages = new Set();
    // Mark all pages covered by the first-page response.
    // First-page may return fewer items than limit, but the items
    // it does return are fully loaded (metadata + thumbnails), so
    // mark those pages to avoid redundant re-fetches.
    const coveredPages = Math.ceil(items.length / this.batchSize);
    for (let p = 0; p < coveredPages; p++) {
        this._loadedPages.add(p);
    }

    updatePhotoCount(total, this.mediaType);

    // Parse thumbnail blobs
    const thumbCount = view.getUint32(off, true); off += 4;
    const entries = [];
    const blobs = [];

    for (let i = 0; i < thumbCount; i++) {
        const id = view.getUint32(off, true); off += 4;
        const len = view.getUint32(off, true); off += 4;
        entries.push(id);
        blobs.push(new Blob([new Uint8Array(buffer, off, len)]));
        off += len;
    }

    // Decode all images in parallel, upload each the instant it's ready
    const _thumbT0 = performance.now();
    this._thumbTimings = [];
    await Promise.all(entries.map((id, i) =>
        createImageBitmap(blobs[i]).then(bmp => {
            const tDecode = performance.now();
            this.uploadTexture(id, bmp);
            const tUpload = performance.now();
            this._thumbTimings.push({
                id, blob_bytes: blobs[i].size,
                decode_ms: tDecode - _thumbT0,
                upload_ms: tUpload - tDecode
            });
            bmp.close();
            this.needsRender = true;
        })
    ));
    performance.mark('vibe:thumb:decode-end');

    this.notifyStatus('textures', this.textures.size);
};

WebGLGallery.prototype._insertPage = function(offset, dataItems) {
    const target = this._unfilteredItems || this.items;
    for (let i = 0; i < dataItems.length; i++) {
        const item = dataItems[i];
        if (item.driveItemId && !item.driveId) {
            const bang = item.driveItemId.indexOf('!');
            if (bang > 0) item.driveId = item.driveItemId.slice(0, bang).toLowerCase();
        }
        item.textureKey = item.thumbnailId || (item.driveItemId ? 'n:' + item.driveItemId : null);
        if (item.textureKey) {
            this.thumbIdToItem.set(item.textureKey, item);
        }
        const _resolveId = item.thumbnailId || item.driveItemId;
        if (_resolveId != null && typeof _idToIndex !== 'undefined') _idToIndex.set(_resolveId, offset + i);
        if (item.width && item.height && item.height > 0) {
            item.aspectRatio = item.width / item.height;
        }
        target[offset + i] = item;
    }
    if ((this._activeTagFilter && this._activeTagFilter.length > 0 || this._peopleFilterActive) && this._unfilteredItems) {
        // Debounce re-filter — many pages may load in quick succession
        this._scheduleRefilter();
    } else {
        if (this.layoutMode === 'river') {
            // Debounce relayout: many pages may load in rapid succession
            this._scheduleRiverRelayout();
        }
        this.needsRender = true;
        // Load thumbnails for newly inserted items if they're in the viewport
        if (!this._batchInFlight) {
            this.loadVisibleTextures();
        } else {
            this._pendingReload = true;
        }
    }
    // Flush pending details pane notification once item data arrives
    if (this._pendingDetailsIndex != null && this.items[this._pendingDetailsIndex]) {
        this.notifyDetailsPane(this._pendingDetailsIndex);
    }
};

WebGLGallery.prototype._scheduleRefilter = function() {
    if (this._refilterScheduled) return;
    this._refilterScheduled = true;
    requestAnimationFrame(() => {
        this._refilterScheduled = false;
        this._refilterFromCache();
    });
};

WebGLGallery.prototype._refilterFromCache = function() {
    // Fast re-filter using cached people ID set (no fetch)
    if (!this._unfilteredItems) return;
    const peopleIds = this._peopleFilterActive ? new Set(this._activePeopleThumbnailIds) : null;

    this.items = this._unfilteredItems.filter(item => {
        if (!item) return false;
        if (peopleIds && !peopleIds.has(item.thumbnailId) && !peopleIds.has(item.driveItemId)) return false;
        return true;
    });
    if (typeof _rebuildIdMap === 'function') _rebuildIdMap();
    updatePhotoCount(this.items.length, this.mediaType);
    if (this.layoutMode === 'river') {
        this.calculateRiverLayout(0);
    } else {
        this.calculateLayout();
    }
    this._entranceStartTime = performance.now();
    this.needsRender = true;
    this.loadVisibleTextures();
    if (this._scrubber && this._scrubber.enabled) {
        this._scrubber.computeFromItems();
        this._scrubber.renderLabels();
    }
};

// --- Sorted-ID cache for SQL-driven pagination -----------------

WebGLGallery.prototype._buildNamedQueryOptions = function() {
    var withBlocks = {};

    // Account scoping — filter local items by signed-in account's OwnerCID
    var cid = window.__vibeAccountCid;
    if (cid) {
        withBlocks.account_scope = { account_id: cid };
    }

    // Date range
    if (this.startDate && this.endDate) {
        withBlocks.date_range = { start_date: this.startDate, end_date: this.endDate };
    }

    // Media type
    if (this.mediaType && this.mediaType !== 'all') {
        if (this.mediaType === 'photo') withBlocks.media_type_photo = {};
        else if (this.mediaType === 'video') withBlocks.media_type_video = {};
    }

    // Folder
    if (this.folderIds) {
        var ids = this.folderIds.split(',').filter(function(id) { return !id.startsWith('local:'); });
        if (ids.length > 0) withBlocks.folder = { folder_ids: JSON.stringify(ids) };
    }

    // People
    if (this.peopleEntityIds) {
        var eids = this.peopleEntityIds.split(',');
        var blockName = (this.peopleMode === 'and' && eids.length > 1) ? 'people_and' : 'people_or';
        withBlocks[blockName] = { people_entity_ids: JSON.stringify(eids) };
    }

    // Favorites
    if (this.favoritesQuery) withBlocks.favorites = {};

    // Dimension
    if (this.dimQuery) {
        var params = new URLSearchParams(this.dimQuery);
        var minW = params.get('dimMinW'), maxW = params.get('dimMaxW');
        var minH = params.get('dimMinH'), maxH = params.get('dimMaxH');
        var orientation = params.get('dimOrientation');
        if (minW || maxW || minH || maxH) {
            withBlocks.dimension = {
                dim_min_w: parseInt(minW || '0', 10),
                dim_max_w: parseInt(maxW || '999999', 10),
                dim_min_h: parseInt(minH || '0', 10),
                dim_max_h: parseInt(maxH || '999999', 10)
            };
        }
        if (orientation === 'landscape') withBlocks.dim_landscape = {};
        else if (orientation === 'portrait') withBlocks.dim_portrait = {};
        else if (orientation === 'square') withBlocks.dim_square = {};
    }

    // Album
    if (this.albumChildIds) {
        var albumIds = this.albumChildIds.split(',');
        if (albumIds.length > 0) withBlocks.album = { album_child_ids: JSON.stringify(albumIds) };
    }

    // Tags
    if (this.tagNames && this.tagNames.length > 0) {
        withBlocks.tags = { tag_names: JSON.stringify(this.tagNames) };
    }

    return {
        'with': withBlocks,
        sort: (this.sortOrder === 'asc') ? 'date_asc' : 'date_desc'
    };
};

WebGLGallery.prototype._buildSortedIdCache = async function() {
    var sql = window.ViewLib && window.ViewLib.SQL;
    if (!sql || this._sortedIdCache) return;
    var opts = this._buildNamedQueryOptions();
    try {
        var data = await sql.namedRaw('gallery_sorted_ids', opts);
        var allIds = data.rows.map(function(r) { return r[0]; });
        this._sortedIdCache = allIds;
        this._sortedIdCacheDir = opts.sort === 'date_asc' ? 'ASC' : 'DESC';
        console.log('[sql:named] sorted-ID cache built:', this._sortedIdCache.length, 'items',
            'mediaType=' + this.mediaType);
    } catch (e) {
        console.warn('Failed to build sorted-ID cache:', e);
    }
};

WebGLGallery.prototype._fetchPageViaSQL = async function(offset, limit) {
    var sql = window.ViewLib && window.ViewLib.SQL;
    if (!this._sortedIdCache) return null;
    var pageIds = this._sortedIdCache.slice(offset, offset + limit);
    if (pageIds.length === 0) return { items: [], total: this._sortedIdCache.length };

    // Cloud items: enrich from media_properties
    var cloudIds = pageIds.filter(function(id) { return !id.startsWith('lid:'); });
    var rows = [];
    var cloudRowMap = {};

    if (cloudIds.length > 0) {
        var cloudRows = await sql.named('gallery_cloud_enrich', {
            params: { item_ids: JSON.stringify(cloudIds) }
        });
        for (var ci = 0; ci < cloudRows.length; ci++) cloudRowMap[cloudRows[ci].driveItemId] = cloudRows[ci];
        rows = rows.concat(cloudRows);
    }

    // Local-only items: IDs not found in cloud results + lid: prefixed items
    var localOnlyIds = pageIds.filter(function(id) { return id.startsWith('lid:') || (!cloudRowMap[id]); });
    var lidIds = localOnlyIds.filter(function(id) { return id.startsWith('lid:'); });
    var driveIdIds = localOnlyIds.filter(function(id) { return !id.startsWith('lid:'); });

    if (driveIdIds.length > 0 || lidIds.length > 0) {
        var localOpts = {
            params: { drive_item_ids: JSON.stringify(driveIdIds.length > 0 ? driveIdIds : []) }
        };
        if (lidIds.length > 0) {
            var lidNums = lidIds.map(function(id) { return id.replace('lid:', ''); });
            localOpts['with'] = { by_local_id: { local_ids: JSON.stringify(lidNums) } };
        }
        var localRows = await sql.named('gallery_local_enrich', localOpts);
        rows = rows.concat(localRows);
    }

    // Build lookup map for ordering
    var map = {};
    for (var i = 0; i < rows.length; i++) map[rows[i].driveItemId] = rows[i];

    // Resolve thumbnail IDs, collecting photo mod times (in ms) to filter stale thumbnails.
    var fsIds = [], diIds = [];
    var fsModTimes = {}, diModTimes = {};
    var fsDims = {}, diDims = {};
    for (var j = 0; j < rows.length; j++) {
        var row = rows[j];
        var localSec = row.localModTimeSec || row.modTimeSec || 0;
        var localMs = localSec * 1000;
        var cloudMs = row.lastModifiedDateTime ? (new Date(row.lastModifiedDateTime).getTime() || 0) : 0;
        var photoModTimeMs = Math.max(localMs, cloudMs);
        if (row.fileSystemId) {
            fsIds.push(row.fileSystemId);
            if (photoModTimeMs) fsModTimes[row.fileSystemId] = photoModTimeMs;
            fsDims[row.fileSystemId] = { w: row.width || 0, h: row.height || 0 };
        }
        if (row.driveItemId) {
            diIds.push(row.driveItemId);
            if (photoModTimeMs) diModTimes[row.driveItemId] = photoModTimeMs;
            diDims[row.driveItemId] = { w: row.width || 0, h: row.height || 0 };
        }
    }
    if (fsIds.length > 0 || diIds.length > 0) {
        var thumbRows = await sql.named('thumbnail_resolve', {
            params: {
                fs_ids: JSON.stringify(fsIds),
                di_ids: JSON.stringify(diIds)
            },
            'with': { with_boxsize: {} }
        });
        var fsThumb = {}, diThumb = {};
        // Compute per-item needed thumbnail size in physical pixels.
        // baseSize = the largest rendered dimension for this item, which depends on
        // the layout mode and the item's aspect ratio (boxSize = largest dimension).
        var dpr = window.devicePixelRatio || 1;
        var isRiver = this.layoutMode === 'river';
        var targetH = this.targetRowHeight || this.itemSize;
        var gridSize = this.itemSize;
        var fsNeeded = {}, diNeeded = {};
        function computeNeededSize(dims) {
            var w = dims.w, h = dims.h;
            var baseSize;
            if (isRiver) {
                // River: row height is fixed; landscape items stretch wider
                baseSize = (!w || !h || h >= w) ? targetH : targetH * (w / h);
            } else {
                // Grid cell is square; the image is aspect-filled, so the larger
                // dimension overflows gridSize — fetch a thumbnail big enough to cover it.
                baseSize = (!w || !h) ? gridSize : (h >= w ? gridSize * (h / w) : gridSize * (w / h));
            }
            return Math.ceil(baseSize * dpr);
        }
        for (var fsKey in fsDims) fsNeeded[fsKey] = computeNeededSize(fsDims[fsKey]);
        for (var diKey in diDims) diNeeded[diKey] = computeNeededSize(diDims[diKey]);
        function isBetterThumb(candidate, existing, needed) {
            if (!existing) return true;
            var cSize = candidate.boxSize || 0;
            var eSize = existing.boxSize || 0;
            var cBigger = cSize >= needed, eBigger = eSize >= needed;
            // Prefer any thumbnail >= needed over one < needed
            if (cBigger && !eBigger) return true;
            if (!cBigger && eBigger) return false;
            // Both >= needed: pick the smaller (closest to needed without going under)
            if (cBigger) return cSize < eSize;
            // Both < needed: pick the larger (closest to needed)
            return cSize > eSize;
        }
        for (var k = 0; k < thumbRows.length; k++) {
            var thumbRow = thumbRows[k];
            var photoModTime = thumbRow.fileSystemId ? fsModTimes[thumbRow.fileSystemId] : null;
            if (!photoModTime && thumbRow.driveItemId) photoModTime = diModTimes[thumbRow.driveItemId];
            if (photoModTime && thumbRow.imageModTime && thumbRow.imageModTime < photoModTime) continue;
            var candidate = { id: thumbRow.id, boxSize: thumbRow.boxSize || 0 };
            if (thumbRow.fileSystemId) {
                if (isBetterThumb(candidate, fsThumb[thumbRow.fileSystemId], fsNeeded[thumbRow.fileSystemId])) {
                    fsThumb[thumbRow.fileSystemId] = candidate;
                }
            }
            if (thumbRow.driveItemId) {
                if (isBetterThumb(candidate, diThumb[thumbRow.driveItemId], diNeeded[thumbRow.driveItemId])) {
                    diThumb[thumbRow.driveItemId] = candidate;
                }
            }
        }
        for (var m = 0; m < rows.length; m++) {
            var item = rows[m];
            var th = (item.fileSystemId && fsThumb[item.fileSystemId]) || diThumb[item.driveItemId];
            if (th) {
                item.thumbnailId = th.id;
                item.thumbnailSize = th.boxSize;
            }
        }
    }

    // Return items in sorted order (matching pageIds)
    var items = [];
    for (var n = 0; n < pageIds.length; n++) {
        if (map[pageIds[n]]) items.push(map[pageIds[n]]);
    }
    return { items: items, total: this._sortedIdCache.length };
};

WebGLGallery.prototype._fetchPage = async function(offset, signal) {
    const pageNum = Math.floor(offset / this.batchSize);
    if (this._loadedPages.has(pageNum)) return;
    this._loadedPages.add(pageNum);

    // SQL-driven path: use sorted-ID cache when available
    var sql = window.ViewLib && window.ViewLib.SQL;
    if (sql && this._sortedIdCache) {
        try {
            var result = await this._fetchPageViaSQL(offset, this.batchSize);
            if (result && result.items.length > 0) {
                this._insertPage(offset, result.items);
            }
        } catch (e) {
            this._loadedPages.delete(pageNum);
            console.warn('SQL _fetchPage failed, falling back:', e);
        }
        return;
    }

    const totalParam = (this.total > 0 && !this._initialSyncActive) ? `&knownTotal=${this.total}` : '';
    try {
        const response = await fetch(
            `/api/thumbnails?offset=${offset}&limit=${this.batchSize}${totalParam}${this.dateQuery}${this.collectionQuery}${this.folderQuery}${this.peopleQuery}${this.sortQuery}${this.mediaTypeQuery}${this.dimQuery}${this.nlQuery}${this.favoritesQuery}`,
            signal ? { signal } : undefined
        );
        const data = await response.json();
        if (data.total > this.total) this._growTotal(data.total);
        if (data.items.length > 0) {
            this._insertPage(offset, data.items);
        }
    } catch (e) {
        if (e.name === 'AbortError') {
            // Page was not fully loaded — allow re-fetch later
            this._loadedPages.delete(pageNum);
            return;
        }
        throw e;
    }
};

WebGLGallery.prototype.loadRemainingItems = async function() {
    // Dynamic loop: re-checks this.total each iteration so _growTotal expansions are picked up.
    const concurrency = 6;
    let offset = 0;
    while (offset < this.total) {
        if (!this.prefetchEnabled) return;
        const batch = [];
        for (let j = 0; j < concurrency && offset < this.total; j++, offset += this.batchSize) {
            batch.push(offset);
        }
        await Promise.all(batch.map(o => this._fetchPage(o)));
    }
};

WebGLGallery.prototype.loadViewportItems = async function() {
    if (this._embedded) return; // items provided externally via setItems()
    console.log(`[perf] loadViewportItems(${this._lastAction}): START`);
    const viewportHeight = this.canvas.height / (window.devicePixelRatio || 1);
    const { ahead, behind } = this._prefetchBuffer();
    const leadBuffer = this._scrollDir >= 0 ? ahead : behind;
    const trailBuffer = this._scrollDir >= 0 ? behind : ahead;
    let startIndex, endIndex;
    if (this.layoutMode === 'river') {
        if (!this._riverRowY.length) return;
        const range = this._riverVisibleRange(this.targetScrollY, viewportHeight, ahead);
        startIndex = range.startIndex;
        endIndex = Math.min(this.total, range.endIndex);
    } else {
        if (!this.itemsPerRow || !this.rowHeight) return;
        const startRow = Math.max(0, Math.floor(Math.max(0, this.targetScrollY - this.padding) / this.rowHeight) - trailBuffer);
        const endRow = Math.ceil(Math.max(0, this.targetScrollY + viewportHeight - this.padding) / this.rowHeight) + leadBuffer;
        startIndex = startRow * this.itemsPerRow;
        endIndex = Math.min(this.total, endRow * this.itemsPerRow);
    }

    // Find which pages the viewport spans
    const startPage = Math.floor(startIndex / this.batchSize);
    const endPage = Math.floor((endIndex - 1) / this.batchSize);
    const fetches = [];
    // Use current AbortController (jump detection creates a fresh one)
    if (!this._metaAbort) this._metaAbort = new AbortController();
    const signal = this._metaAbort.signal;
    for (let p = startPage; p <= endPage; p++) {
        if (!this._loadedPages.has(p)) {
            fetches.push(this._fetchPage(p * this.batchSize, signal));
        }
    }
    if (fetches.length > 0) {
        const t0 = performance.now();
        await Promise.all(fetches);
        if (signal.aborted) return;
        console.log(`[perf] loadViewportItems(${this._lastAction}): fetched ${fetches.length} page(s) [${startPage}-${endPage}] in ${(performance.now() - t0).toFixed(1)}ms (idx ${startIndex}-${endIndex})`);
    }
};
// ---- EMBEDDED MODE: setItems / destroy for external data feeding ----

/**
 * Set items directly (embedded mode). Replaces items, recalculates layout,
 * loads textures, and starts rendering.
 * @param {Array<Object>} rawItems — array of photo objects with at least:
 *   { id, driveItemId, driveId, name, width, height, isVideo, takenDateTime, isFavorite }
 */
WebGLGallery.prototype.setItems = function(rawItems) {
    // Sync canvas pixel dimensions before layout (embedded mode: canvas starts at 300x150 default)
    this.resize();

    // Clear existing state
    this.items = [];
    this.total = rawItems.length;
    this.thumbIdToItem.clear();
    this.selectedItems.clear();
    this.selectedIndex = -1;
    this._riverLayout = [];
    this._riverRowY = [];
    this._riverRowStart = [];
    this._riverRowEnd = [];
    this._riverTotalHeight = 0;
    this._riverLayoutCount = 0;
    this._loadedPages.clear();

    // Convert items
    for (var i = 0; i < rawItems.length; i++) {
        var src = rawItems[i];
        var w = src.width || 0;
        var h = src.height || 0;
        var ar = (w && h) ? w / h : 1.0;
        var textureKey = 'n:' + (src.driveItemId || src.id);
        var item = {
            driveItemId: src.driveItemId || src.id,
            driveId: src.driveId || 'local',
            thumbnailId: null,
            textureKey: textureKey,
            takenDateTime: src.takenDateTime ? new Date(src.takenDateTime) : null,
            name: src.name || '',
            width: w,
            height: h,
            aspectRatio: ar,
            isVideo: src.isVideo ? 1 : 0,
            duration: src.duration || 0,
            isFavorite: src.isFavorite ? 1 : 0,
        };
        this.items[i] = item;
        this.thumbIdToItem.set(textureKey, item);
    }

    // Calculate layout
    if (this.layoutMode === 'river') {
        this.calculateRiverLayout(0);
    } else {
        this.calculateLayout();
    }

    // Set scroll content height
    var scrollContent = this.canvas.parentElement;
    if (scrollContent) {
        var totalH = this.layoutMode === 'river'
            ? this._riverTotalHeight
            : Math.ceil(this.total / Math.max(1, this.itemsPerRow)) * (this.rowHeight + this.gap) - this.gap + this.padding * 2;
        scrollContent.style.height = totalH + 'px';
    }

    this.batchSize = Math.max(100, Math.min(500, rawItems.length));
    this._initComplete = true;
    this.scrollY = 0;
    this.targetScrollY = 0;
    this.needsRender = true;
    this.render();
    this.loadVisibleTextures();
};

/**
 * Destroy the gallery: release WebGL resources and stop render loop.
 */
WebGLGallery.prototype.destroy = function() {
    this._destroyed = true;
    var gl = this.gl;
    if (gl) {
        // Delete textures (map values are {texture, width, height, texCoords} objects)
        this.textures.forEach(function(tex) { gl.deleteTexture(tex.texture || tex); });
        this.textures.clear();
        // Delete buffers
        if (this.positionBuffer) gl.deleteBuffer(this.positionBuffer);
        if (this.texCoordBuffer) gl.deleteBuffer(this.texCoordBuffer);
        // Delete placeholder/fallback textures
        if (this.placeholderTexture) gl.deleteTexture(this.placeholderTexture);
        if (this.fallbackTexture && this.fallbackTexture !== this.placeholderTexture) {
            gl.deleteTexture(this.fallbackTexture);
        }
        // Delete program
        if (this.program) gl.deleteProgram(this.program);
        // Lose context — skip in embedded mode: canvas is reused immediately and
        // a lost context cannot be recovered via getContext() on the same canvas.
        if (!this._embedded) {
            var ext = gl.getExtension('WEBGL_lose_context');
            if (ext) ext.loseContext();
        }
    }
    this.items = [];
    this.total = 0;
    this.thumbIdToItem.clear();
};
