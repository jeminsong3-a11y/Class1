// Copyright (c) Microsoft Corporation.
/* eslint-disable no-undef */
// Sync streaming — WS batch-driven: ingests ItemAdded batches directly from Nucleus WebSocket.
// Queues incoming driveItemIds and processes them serially in chunks of 200
// to avoid SQLite variable limits and concurrent race conditions on this.items.

WebGLGallery.prototype._ingestSyncBatch = async function(driveItemIds) {
    // Queue incoming IDs
    if (!this._syncQueue) this._syncQueue = [];
    this._syncQueue.push(...driveItemIds);

    // If already processing, the loop will pick up new items
    if (this._syncProcessing) return;
    this._syncProcessing = true;

    // Hide loading overlay once items start streaming in
    var loading = document.getElementById('loading');
    if (loading) loading.style.display = 'none';

    if (!this._syncStreaming) {
        this._syncStreaming = true;
        if (window.parent !== window) {
            window.parent.postMessage({ type: 'gallery-initial-sync', streaming: true }, '*');
        }
    }

    // Process queue in chunks of 200 (well under SQLite's 999 variable limit)
    while (this._syncQueue.length > 0) {
        const chunk = this._syncQueue.splice(0, 200);
        try {
            const resp = await fetch('/api/thumbnails', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ driveItemIds: chunk }),
            });
            if (!resp.ok) continue;
            const data = await resp.json();
            if (!data.items || data.items.length === 0) continue;

            const target = this._unfilteredItems || this.items;
            const isDesc = this.sortOrder !== 'asc';

            // Build dedup set — skip items already in the gallery
            const existingIds = new Set();
            for (let i = 0; i < target.length; i++) {
                if (target[i]?.driveItemId) existingIds.add(target[i].driveItemId);
            }

            let insertedCount = 0;
            for (const item of data.items) {
                if (existingIds.has(item.driveItemId)) continue;

                // Annotate item (mirrors _insertPage)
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

                // Binary search to find sorted position by takenDateTime, then splice in-place.
                // Splice shifts later items right by 1 — they remain at their correct positions
                // because the server's ordering also shifts by 1 when a new item is inserted.
                const insertIdx = this._syncFindInsertIndex(target, item, isDesc);
                target.splice(insertIdx, 0, item);
                existingIds.add(item.driveItemId); // prevent dups within same chunk
                insertedCount++;
            }

            if (insertedCount === 0) continue;

            this.total += insertedCount;

            if (this._unfilteredItems) {
                // Filter active: refilter rebuilds this.items, layout, count, and scrubber
                this._scheduleRefilter();
            } else {
                // thumbIdToItem stores item references — stable across splices, no rebuild needed
                if (typeof _rebuildIdMap === 'function') _rebuildIdMap();
                this.calculateLayout();
                this.needsRender = true;
                if (!this._batchInFlight) {
                    this.loadVisibleTextures();
                } else {
                    this._pendingReload = true;
                }
            }

            if (typeof updatePhotoCount === 'function') {
                updatePhotoCount(this.total, this.mediaType);
            }

            // Update scrubber if enabled
            if (this._scrubber && this._scrubber.enabled) {
                if (typeof this._scrubber.computeFromItems === 'function') {
                    this._scrubber.computeFromItems();
                }
                if (typeof this._scrubber.renderLabels === 'function') {
                    this._scrubber.renderLabels();
                }
            }
        } catch (e) {
            console.warn('[sync] chunk ingest failed:', e);
        }
    }

    // During initial sync, re-check total — DB may have grown beyond what WS events covered.
    if (this._initialSyncActive) {
        try {
            var countResp = await fetch('/api/thumbnails?offset=0&limit=0&freshCount=1' + this.dateQuery + this.sortQuery + this.mediaTypeQuery + this.favoritesQuery);
            var countData = await countResp.json();
            if (countData.total > this.total) {
                this._growTotal(countData.total);
                await this.loadRemainingItems();
            } else {
                this._initialSyncActive = false;
                console.log('[sync] initial sync stabilized, total=' + this.total);
            }
        } catch (e) { /* ignore */ }
    }

    this._syncProcessing = false;

    // Reset inactivity timer — stop streaming after 5s of no new batches
    this._scheduleSyncStabilityCheck();
};

WebGLGallery.prototype._scheduleSyncStabilityCheck = function() {
    if (this._syncStabilityTimer) clearTimeout(this._syncStabilityTimer);
    this._syncStabilityTimer = setTimeout(() => {
        this._stopSyncStreaming();
    }, 5000);
};

WebGLGallery.prototype._stopSyncStreaming = function() {
    this._syncStreaming = false;
    if (this._syncStabilityTimer) {
        clearTimeout(this._syncStabilityTimer);
        this._syncStabilityTimer = null;
    }
    if (window.parent !== window) {
        window.parent.postMessage({ type: 'gallery-initial-sync', streaming: false }, '*');
    }
};

// Expand the items array when server reports more items than we knew about.
WebGLGallery.prototype._growTotal = function(newTotal) {
    if (newTotal <= this.total) return;
    var grown = new Array(newTotal);
    for (var i = 0; i < this.items.length; i++) grown[i] = this.items[i];
    this.items = grown;
    this.total = newTotal;
    if (this.layoutMode === 'river') this.calculateRiverLayout(0);
    else this.calculateLayout();
    this.needsRender = true;
    if (typeof updatePhotoCount === 'function') updatePhotoCount(newTotal, this.mediaType);
    console.log('[sync] total grew to ' + newTotal);
};


// Binary search: find the index at which newItem should be spliced to maintain sort order.
// For DESC (newest first): slots with a greater date belong at lower indices.
// For ASC (oldest first): slots with a lesser date belong at lower indices.
// Undefined sparse slots are treated as sentinels that push the insertion point
// into the loaded portion of the array: '' for DESC (sorts to end naturally),
// '\uffff' for ASC (greater than any real ISO date, so insertion goes left of them).
WebGLGallery.prototype._syncFindInsertIndex = function(target, newItem, isDesc) {
    // Items without takenDateTime: insert at top (DESC) or bottom (ASC).
    // Matches OD4 behavior — assume newest until ItemUpdated provides the real date.
    if (!newItem.takenDateTime) return isDesc ? 0 : target.length;
    const newDate = newItem.takenDateTime;
    let lo = 0, hi = target.length;
    while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        const slot = target[mid];
        const midDate = slot ? (slot.takenDateTime || '') : (isDesc ? '' : '\uffff');
        // midBeforeNew: true if the slot at mid belongs at a lower index than newItem
        const midBeforeNew = isDesc ? midDate > newDate : midDate < newDate;
        if (midBeforeNew) {
            lo = mid + 1;
        } else {
            hi = mid;
        }
    }
    return lo;
};

// Handle ItemUpdated where takenDateTime changed — remove from old position, re-insert at correct one.
// Called when Nucleus populates metadata after an initial ItemAdded with null takenDateTime.
WebGLGallery.prototype._handleItemUpdatedReorder = async function(driveItemId) {
    const target = this._unfilteredItems || this.items;
    let oldIdx = -1;
    for (let i = 0; i < target.length; i++) {
        if (target[i]?.driveItemId === driveItemId) { oldIdx = i; break; }
    }
    if (oldIdx < 0) return; // not in gallery — ignore

    const oldDate = target[oldIdx].takenDateTime || '';

    try {
        const resp = await fetch('/api/thumbnails', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ driveItemIds: [driveItemId] }),
        });
        if (!resp.ok) return;
        const data = await resp.json();
        if (!data.items || data.items.length === 0) return;
        const fresh = data.items[0];
        if ((fresh.takenDateTime || '') === oldDate) return; // no change

        // Update item fields
        const item = target[oldIdx];
        item.takenDateTime = fresh.takenDateTime;
        if (fresh.width) item.width = fresh.width;
        if (fresh.height) item.height = fresh.height;
        if (fresh.width && fresh.height && fresh.height > 0) {
            item.aspectRatio = fresh.width / fresh.height;
        }

        // Remove from old position, find new sorted position, re-insert
        target.splice(oldIdx, 1);
        const isDesc = this.sortOrder !== 'asc';
        const newIdx = this._syncFindInsertIndex(target, item, isDesc);
        target.splice(newIdx, 0, item);

        // Rebuild layout — thumbIdToItem stores item references, stable across splices
        if (this._unfilteredItems) {
            this._scheduleRefilter();
        } else {
            if (typeof _rebuildIdMap === 'function') _rebuildIdMap();
            this.calculateLayout();
            this.needsRender = true;
            if (!this._batchInFlight) this.loadVisibleTextures();
            else this._pendingReload = true;
        }
        if (this._scrubber && this._scrubber.enabled) {
            if (typeof this._scrubber.computeFromItems === 'function') this._scrubber.computeFromItems();
            if (typeof this._scrubber.renderLabels === 'function') this._scrubber.renderLabels();
        }
    } catch (e) {
        console.warn('[sync] reorder fetch failed:', e);
    }
};
