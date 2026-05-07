// Copyright (c) Microsoft Corporation.
/* eslint-disable no-undef, no-unused-vars */

// One-shot flag: postMessage to shell once per page lifetime when first init texture is visible.
var _startupTelemetrySent = false;

WebGLGallery.prototype._computeMaxTextureCache = function() {
    // Each 200×200 RGBA texture ≈ 160KB GPU memory.
    // Detect GPU type to choose the right budget strategy:
    //   Dedicated GPU  → use 75% of VRAM (separate from system RAM)
    //   Integrated GPU → use 5% of system RAM (shared memory, be conservative)
    //   Software render → minimal cache (CPU-bound, textures are expensive)
    const gl = this.gl;
    const KB_PER_TEXTURE = 160;
    let vramMB = 0;
    let isDedicated = false;

    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
        const renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '';
        const lower = renderer.toLowerCase();
        this._gpuRenderer = renderer;

        // Software renderers — minimal budget
        if (/swiftshader|basic render|llvmpipe|mesa/i.test(lower)) {
            console.log(`[perf] GPU: ${renderer} — software renderer, minimal texture cache`);
            return 2000;
        }

        // Integrated GPUs (Intel UHD/Iris, AMD APU Radeon Graphics)
        // These share system RAM — be conservative
        const isIntegrated = /intel|uhd|iris/i.test(lower)
            || (/radeon\s*graphics/i.test(lower) && !/rx\s*\d/i.test(lower));

        if (!isIntegrated) {
            isDedicated = true;
            // Extract VRAM from string or tier by model
            if (/\d+\s*gb/i.test(renderer)) {
                const m = renderer.match(/(\d+)\s*gb/i);
                if (m) vramMB = parseInt(m[1], 10) * 1024;
            }
            if (!vramMB) {
                if (/rtx\s*(40[89]0|50)/i.test(lower)) vramMB = 24576;
                else if (/rtx\s*(30[789]0|40[67]0)/i.test(lower)) vramMB = 12288;
                else if (/rtx|radeon\s*rx\s*(6[89]|7)/i.test(lower)) vramMB = 8192;
                else if (/gtx|radeon/i.test(lower)) vramMB = 4096;
            }
            if (vramMB) {
                console.log(`[perf] GPU: ${renderer} — dedicated, estimated ${vramMB}MB VRAM`);
            }
        } else {
            console.log(`[perf] GPU: ${renderer} — integrated (shared system RAM)`);
        }
    }

    if (isDedicated && vramMB) {
        // Dedicated GPU: 75% of VRAM
        const budgetMB = vramMB * 0.75;
        const maxTextures = Math.floor((budgetMB * 1024) / KB_PER_TEXTURE);
        return Math.min(100000, Math.max(2000, maxTextures));
    }

    // Integrated or unknown: budget from system RAM (conservative — shared memory)
    const sysGB = navigator.deviceMemory || 4;
    const budgetMB = sysGB * 1024 * 0.05; // 5% of system RAM
    const maxTextures = Math.floor((budgetMB * 1024) / KB_PER_TEXTURE);
    console.log(`[perf] Texture budget from system RAM: ${sysGB}GB × 5% = ${budgetMB.toFixed(0)}MB (${maxTextures} textures)`);
    return Math.min(20000, Math.max(2000, maxTextures));
};

WebGLGallery.prototype._refineTextureCacheFromServer = async function() {
    // Fetch accurate GPU VRAM from lightweight server endpoint (nvidia-smi
    // result cached at startup). Non-blocking: updates slider max always,
    // and updates maxTextureCache only if no user override is saved.
    try {
        const resp = await fetch('/api/system/gpu');
        const gpu = await resp.json();
        if (gpu && gpu.vramMB) {
            const vramMB = gpu.vramMB;
            this._gpuVramMB = vramMB;
            const budgetMB = vramMB * 0.75;
            const autoTextures = Math.min(100000, Math.max(2000, Math.floor((budgetMB * 1024) / 160)));
            const autoMB = Math.round(autoTextures * 160 / 1024);
            this._textureSliderMax = vramMB; // slider goes up to full VRAM
            const hasUserOverride = !!localStorage.getItem('webglTextureMemoryMB');
            if (!hasUserOverride) {
                this.maxTextureCache = autoTextures;
                console.log(`[perf] GPU: ${gpu.name} ${vramMB}MB VRAM → texture budget ${autoMB}MB (${autoTextures} textures)`);
            } else {
                console.log(`[perf] GPU: ${gpu.name} ${vramMB}MB VRAM → slider max ${autoMB}MB (user override active)`);
            }
            // Update slider: value only if no override, max always
            const msg = {
                type: 'view-settings-update-slider',
                id: 'textureMemory',
                max: vramMB
            };
            if (!hasUserOverride) msg.value = autoMB;
            ViewLib.Messages.sendToShell(msg);
        }
    } catch {}
};

WebGLGallery.prototype._prefetchBuffer = function() {
    // Adaptive lookahead: always prefetch ~1.5 viewports ahead.
    // This scales with zoom (fewer items/row = fewer rows to buffer),
    // window size (tall window = more rows visible = more to buffer),
    // and scroll speed (fast scroll = more rows to cover the fetch latency).
    const vpHeight = this.canvas.height / (window.devicePixelRatio || 1);
    const visibleRows = Math.ceil(vpHeight / this.rowHeight);
    // Base: 1.5 viewports ahead
    let ahead = Math.ceil(visibleRows * 1.5);
    // Boost for fast scrolling: if scrolling > 1 viewport/frame, add more
    const scrollSpeed = Math.abs(this.targetScrollY - this.scrollY);
    if (scrollSpeed > vpHeight * 0.5) {
        ahead += Math.ceil(visibleRows * 0.5);
    }
    return { ahead: Math.max(3, ahead), behind: Math.max(1, Math.ceil(visibleRows * 0.25)) };
};

WebGLGallery.prototype.loadVisibleTextures = function() {
    if (this._contextLost || this._suspended || this._suppressTextureLoad) return;
    const viewportHeight = this.canvas.height / (window.devicePixelRatio || 1);
    const { ahead, behind } = this._prefetchBuffer();
    const leadBuffer = this._scrollDir >= 0 ? ahead : behind;
    const trailBuffer = this._scrollDir >= 0 ? behind : ahead;
    let startIndex, endIndex;
    if (this.layoutMode === 'river') {
        if (!this._riverRowY.length) return;
        // Use asymmetric buffer: more rows ahead of scroll direction
        const range = this._riverVisibleRange(this.targetScrollY, viewportHeight, ahead);
        startIndex = range.startIndex;
        endIndex = Math.min(this.items.length, range.endIndex);
    } else {
        const startRow = Math.max(0, Math.floor(Math.max(0, this.targetScrollY - this.padding) / this.rowHeight) - trailBuffer);
        const endRow = Math.min(
            Math.ceil(this.items.length / this.itemsPerRow),
            Math.ceil(Math.max(0, this.targetScrollY + viewportHeight - this.padding) / this.rowHeight) + leadBuffer
        );
        startIndex = startRow * this.itemsPerRow;
        endIndex = Math.min(this.items.length, endRow * this.itemsPerRow);
    }

    const neededBatch = [];
    const neededNucleus = [];
    for (let i = startIndex; i < endIndex; i++) {
        const item = this.items[i];
        if (!item || !item.textureKey) continue;
        if (this.textures.has(item.textureKey) || this.loadingTextures.has(item.textureKey) || this.failedTextures.has(item.textureKey)) continue;
        if (item.thumbnailId) {
            neededBatch.push(item.thumbnailId);
        } else if ((item.driveItemId && item.driveId) || item.localId) {
            neededNucleus.push(item);
        }
    }

    let nullKey = 0;
    for (let i = startIndex; i < endIndex; i++) {
        const item = this.items[i];
        if (item && !item.textureKey) nullKey++;
    }
    if (neededBatch.length > 0 || neededNucleus.length > 0 || nullKey > 0) {
        const cached = (endIndex - startIndex) - neededBatch.length - neededNucleus.length - nullKey;
        const hitRate = endIndex > startIndex ? ((cached / (endIndex - startIndex)) * 100).toFixed(0) : '0';
        console.log(`[perf] loadVisibleTextures(${this._lastAction}): idx ${startIndex}-${endIndex} (${endIndex - startIndex} items), need ${neededBatch.length} batch + ${neededNucleus.length} nucleus + ${nullKey} gray (no path), ${cached} cached (${hitRate}% hit)`);
    }
    if (neededBatch.length > 0) {
        this.loadBatch(neededBatch);
    }
    if (neededNucleus.length > 0) {
        this.loadNucleusThumbnails(neededNucleus);
    }

    // Collect items displaying Nucleus textures that lack a local thumbnailId.
    // These may now have cached thumbnails (sync service populates asynchronously).
    // Schedule a debounced re-resolution so future loads use the fast batch path.
    if (!this._reResolveTimer) {
        let hasNucleusOnly = false;
        for (let i = startIndex; i < endIndex; i++) {
            const item = this.items[i];
            if (item && item.textureKey && typeof item.textureKey === 'string'
                && item.textureKey.startsWith('n:') && !item.thumbnailId) {
                hasNucleusOnly = true;
                break;
            }
        }
        if (hasNucleusOnly) {
            this._reResolveTimer = setTimeout(() => {
                this._reResolveTimer = null;
                this._reResolveThumbnails();
            }, 5000);
        }
    }

    // Cleanup textures if cache exceeds limit
    const maxCacheSize = this.maxTextureCache;
    const buffer = 2; // extra rows to keep around viewport
    if (this.textures.size > maxCacheSize) {
        const cleanupBuffer = ahead;
        if (this.layoutMode === 'river') {
            const startRow = this._riverBinarySearch(Math.max(0, this.targetScrollY - cleanupBuffer * (this.targetRowHeight + this.gap)));
            const endRow = this._riverBinarySearch(this.targetScrollY + viewportHeight + cleanupBuffer * (this.targetRowHeight + this.gap));
            this.cleanupTextures(startRow, endRow, maxCacheSize);
        } else {
            const startRow = Math.max(0, Math.floor(Math.max(0, this.targetScrollY - this.padding) / this.rowHeight) - cleanupBuffer);
            const endRow = Math.min(Math.ceil(this.items.length / this.itemsPerRow), Math.ceil(Math.max(0, this.targetScrollY + viewportHeight - this.padding) / this.rowHeight) + cleanupBuffer);
            this.cleanupTextures(startRow, endRow, maxCacheSize);
        }
    }

    this.notifyStatus('textures', this.textures.size);
};

WebGLGallery.prototype.loadBatch = async function(ids) {
    console.log(`[perf] loadBatch: START ${ids.length} thumbs`);
    this._batchInFlight = true;
    this._pendingReload = false;
    const t0 = performance.now();

    for (const id of ids) this.loadingTextures.add(id);

    try {
        const resp = await fetch('/api/thumbnails/od4batch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids })
        });
        const tResp = performance.now();

        const buffer = await resp.arrayBuffer();
        const tBuf = performance.now();

        const sizeKB = (buffer.byteLength / 1024).toFixed(0);
        // Parse count from binary header to detect miss rate
        const returnedCount = buffer.byteLength >= 4 ? new DataView(buffer).getUint32(0, true) : 0;
        const missCount = ids.length - returnedCount;
        const missNote = missCount > 0 ? ` ⚠ ${missCount} MISSING (${((missCount / ids.length) * 100).toFixed(0)}% miss)` : '';
        console.log(`[perf] loadBatch: ${ids.length} requested, ${returnedCount} returned, ${sizeKB}KB — fetch=${(tResp - t0).toFixed(0)}ms read=${(tBuf - tResp).toFixed(0)}ms total=${(tBuf - t0).toFixed(0)}ms${missNote}`);

        // Release the fetch lock BEFORE decoding.
        // This lets the next batch start on the server
        // while we decode the current batch on background threads.
        this._batchInFlight = false;
        if (this._pendingReload) {
            this._pendingReload = false;
            this.loadVisibleTextures();
        }

        // Progressive decode: fire all decodes, upload each as it finishes
        this.decodeAndUploadAll(buffer, t0, ids);
    } catch (e) {
        console.log(`[perf] loadBatch: FAILED after ${(performance.now() - t0).toFixed(0)}ms — ${e.message}`);
        for (const id of ids) this.loadingTextures.delete(id);
        this._batchInFlight = false;
        if (this._pendingReload) {
            this._pendingReload = false;
            this.loadVisibleTextures();
        }
    }
};

WebGLGallery.prototype.decodeAndUploadAll = function(buffer, batchT0, requestedIds) {
    const view = new DataView(buffer);
    let off = 0;
    const count = view.getUint32(off, true); off += 4;
    const decodeT0 = performance.now();
    let decoded = 0;
    const returnedIds = new Set();

    for (let i = 0; i < count; i++) {
        const id = view.getUint32(off, true); off += 4;
        const len = view.getUint32(off, true); off += 4;
        const blob = new Blob([new Uint8Array(buffer, off, len)]);
        off += len;
        returnedIds.add(id);

        // Each decode runs on a background thread;
        // each texture uploads + renders the instant it's ready
        createImageBitmap(blob).then(bmp => {
            this.uploadTexture(id, bmp);
            bmp.close();
            this.loadingTextures.delete(id);
            this.needsRender = true;
            this.notifyStatus('textures', this.textures.size);
            // Log end-to-end time on first texture of this batch
            if (!this._e2eFirstTexture && this._e2eStart) {
                this._e2eFirstTexture = true;
                console.log(`[perf] ⏱ first-texture-visible(${this._e2eAction}): ${(performance.now() - this._e2eStart).toFixed(0)}ms end-to-end`);
                // Startup telemetry: report first thumbnail visible to shell (once per page lifetime).
                // Shell cannot observe GPU readiness directly — we postMessage the duration so it
                // can emit a FirstThumbnailVisible QoS event against window.__appBootEpoch.
                if (!_startupTelemetrySent && this._e2eAction === 'init' && window.__appBootEpoch) {
                    _startupTelemetrySent = true;
                    window.parent.postMessage({
                        type: '_vp_first_thumbnail_visible',
                        duration: Date.now() - window.__appBootEpoch,
                    }, '*');
                }
            }
            decoded++;
            if (decoded === count) {
                const now = performance.now();
                console.log(`[perf] decodeAndUpload: ${count} textures decoded in ${(now - decodeT0).toFixed(0)}ms` +
                    (batchT0 ? ` (pipeline total=${(now - batchT0).toFixed(0)}ms)` : ''));
            }
        }).catch(() => {
            this.loadingTextures.delete(id);
            this.failedTextures.add(id);
            decoded++;
            if (decoded === count) {
                console.log(`[perf] decodeAndUpload: ${count} textures decoded in ${(performance.now() - decodeT0).toFixed(0)}ms` +
                    (batchT0 ? ` (pipeline total=${(performance.now() - batchT0).toFixed(0)}ms)` : ''));
            }
        });
    }

    // Unblock any IDs that were requested but not returned by the server.
    // (Server only returns IDs where blob data exists — missing IDs would otherwise
    // stay in loadingTextures forever, preventing retry or Nucleus fallback.)
    if (requestedIds) {
        for (const id of requestedIds) {
            if (!returnedIds.has(id)) {
                this.loadingTextures.delete(id);
            }
        }
    }
};

WebGLGallery.prototype.loadNucleusThumbnails = async function(items) {
    console.log(`[perf] nucleusThumbnails: START ${items.length} items`);
    const concurrency = 10;
    let i = 0;
    const t0 = performance.now();
    let completed = 0, failed = 0;
    const dpr = window.devicePixelRatio || 1;
    const isRiver = this.layoutMode === 'river';
    const targetH = this.targetRowHeight || this.itemSize;
    const gridSize = this.itemSize;

    const fetchOne = async () => {
        while (i < items.length) {
            const item = items[i++];
            const key = item.textureKey;
            if (this.textures.has(key) || this.loadingTextures.has(key)) continue;
            this.loadingTextures.add(key);
            const tItem = performance.now();
            try {
                const w = item.width || 0, h = item.height || 0;
                let baseSize;
                if (isRiver) {
                    baseSize = (!w || !h || h >= w) ? targetH : targetH * (w / h);
                } else {
                    baseSize = (!w || !h) ? gridSize : (h >= w ? gridSize * (h / w) : gridSize * (w / h));
                }
                const url = ViewLib.Thumbnail.buildNucleusThumbnailUrl(item.driveId, item.driveItemId, {
                    width: w, height: h,
                    neededSize: Math.ceil(baseSize * dpr),
                    lastModifiedDateTime: item.lastModifiedDateTime,
                    localModTimeSec: item.localModTimeSec || item.modTimeSec,
                    localId: item.localId
                });
                const resp = await fetch(url);
                if (!resp.ok) {
                    this.loadingTextures.delete(key);
                    // 500 = transient (Nucleus ThumbnailProvider not ready), allow retry
                    // 404 and other errors = permanent failure
                    if (resp.status !== 500) this.failedTextures.add(key);
                    failed++;
                    continue;
                }
                const blob = await resp.blob();
                const bmp = await createImageBitmap(blob);
                this.uploadTexture(key, bmp);
                bmp.close();
                this.loadingTextures.delete(key);
                this.needsRender = true;
                this.notifyStatus('textures', this.textures.size);
                completed++;
                if (completed === 1) {
                    console.log(`[perf] nucleusThumb: first arrived in ${(performance.now() - t0).toFixed(0)}ms`);
                }
            } catch {
                this.loadingTextures.delete(key);
                this.failedTextures.add(key);
                failed++;
            }
        }
    };

    await Promise.all(Array.from({ length: concurrency }, () => fetchOne()));
    const elapsed = performance.now() - t0;
    console.log(`[perf] nucleusThumbnails: ${completed} loaded, ${failed} failed, ${items.length} total — ${elapsed.toFixed(0)}ms (${items.length > 0 ? (elapsed / items.length).toFixed(0) : 0}ms/item avg)`);
};

/**
 * Re-resolve thumbnailIds for items that are currently using the Nucleus
 * network path (textureKey starts with 'n:'). The thumbnail cache is
 * populated asynchronously by the sync service; items that missed at
 * initial load may now have local thumbnails available. This updates
 * metadata only — existing GPU textures are left in place.
 */
WebGLGallery.prototype._reResolveThumbnails = async function() {
    var sql = window.ViewLib && window.ViewLib.SQL;
    if (!sql) return;

    // Collect items that still lack a local thumbnailId
    var fsIds = [], diIds = [], candidateCount = 0;
    for (var i = 0; i < this.items.length; i++) {
        var item = this.items[i];
        if (!item || item.thumbnailId) continue;
        if (!item.textureKey || typeof item.textureKey !== 'string' || !item.textureKey.startsWith('n:')) continue;
        candidateCount++;
        if (item.fileSystemId) fsIds.push(item.fileSystemId);
        if (item.driveItemId) diIds.push(item.driveItemId);
    }
    if (fsIds.length === 0 && diIds.length === 0) return;

    try {
        var t0 = performance.now();
        var thumbRows = await sql.named('thumbnail_resolve', {
            params: {
                fs_ids: JSON.stringify(fsIds),
                di_ids: JSON.stringify(diIds)
            },
            'with': { with_boxsize: {} }
        });

        // Build best-match lookup (same logic as _fetchPageViaSQL)
        var fsThumb = {}, diThumb = {};
        for (var k = 0; k < thumbRows.length; k++) {
            var thumbRow = thumbRows[k];
            var candidate = { id: thumbRow.id, boxSize: thumbRow.boxSize || 0 };
            if (thumbRow.fileSystemId) {
                var existing = fsThumb[thumbRow.fileSystemId];
                if (!existing || candidate.boxSize > existing.boxSize) {
                    fsThumb[thumbRow.fileSystemId] = candidate;
                }
            }
            if (thumbRow.driveItemId) {
                var existingDi = diThumb[thumbRow.driveItemId];
                if (!existingDi || candidate.boxSize > existingDi.boxSize) {
                    diThumb[thumbRow.driveItemId] = candidate;
                }
            }
        }

        // Update items that now have a cached thumbnail
        var resolved = 0;
        for (var m = 0; m < this.items.length; m++) {
            var it = this.items[m];
            if (!it || it.thumbnailId) continue;
            if (!it.textureKey || typeof it.textureKey !== 'string' || !it.textureKey.startsWith('n:')) continue;
            var th = (it.fileSystemId && fsThumb[it.fileSystemId]) || (it.driveItemId && diThumb[it.driveItemId]);
            if (th) {
                it.thumbnailId = th.id;
                it.textureKey = th.id;
                this.thumbIdToItem.set(it.textureKey, it);
                resolved++;
            }
        }

        var elapsed = (performance.now() - t0).toFixed(0);
        console.log('[perf] _reResolveThumbnails: ' + resolved + '/' + candidateCount + ' items resolved in ' + elapsed + 'ms');
    } catch (e) {
        console.warn('[perf] _reResolveThumbnails failed:', e);
    }
};

WebGLGallery.prototype.uploadTexture = function(id, bmp) {
    if (this._contextLost) return;
    const gl = this.gl;
    const texture = gl.createTexture();
    if (!texture) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const w = bmp.width, h = bmp.height;
    const imgAspect = w / h;
    let u0, v0, u1, v1;
    if (imgAspect > 1) {
        const scale = 1 / imgAspect;
        u0 = (1 - scale) / 2; u1 = 1 - u0; v0 = 0; v1 = 1;
    } else {
        const scale = imgAspect;
        u0 = 0; u1 = 1; v0 = (1 - scale) / 2; v1 = 1 - v0;
    }

    this.textures.set(id, {
        texture, width: w, height: h,
        texCoords: new Float32Array([u0, v0, u1, v0, u0, v1, u1, v1])
    });

    // Track load time for flip animation (only after init, not initial batch)
    if (this._animLevel !== 'off' && this._initComplete) {
        this._textureLoadTime.set(id, performance.now());
    }

    // In river mode, if decoded texture reveals a significantly different AR
    // than the metadata AR, trigger a relayout so row heights are accurate
    if (this.layoutMode === 'river') {
        const item = this.thumbIdToItem.get(id);
        if (item) {
            const metaAR = item.aspectRatio || imgAspect;
            if (Math.abs(imgAspect - metaAR) / metaAR > 0.05) {
                item.aspectRatio = imgAspect;
                this._scheduleRiverRelayout();
            }
        }
    }
};

WebGLGallery.prototype.cleanupTextures = function(startRow, endRow, maxCacheSize) {
    const cleanupDistance = 50;
    let currentRow;
    if (this.layoutMode === 'river') {
        currentRow = this._riverBinarySearch(this.targetScrollY);
    } else {
        currentRow = Math.floor(this.targetScrollY / this.rowHeight);
    }
    const texturesToDelete = [];

    for (const [id] of this.textures) {
        const item = this.thumbIdToItem.get(id);
        if (!item) continue;

        const row = item._layoutRow != null ? item._layoutRow : 0;
        if (row < startRow - cleanupDistance || row > endRow + cleanupDistance) {
            texturesToDelete.push({ id, row });
        }
    }

    texturesToDelete.sort((a, b) => Math.abs(b.row - currentRow) - Math.abs(a.row - currentRow));

    const deleteCount = this.textures.size - maxCacheSize + 100;
    for (let i = 0; i < Math.min(deleteCount, texturesToDelete.length); i++) {
        const id = texturesToDelete[i].id;
        const entry = this.textures.get(id);
        if (entry) this.gl.deleteTexture(entry.texture);
        this.textures.delete(id);
        this.failedTextures.delete(id);
    }
};

// ---- PREFETCH: uses batch API in chunks, not aborted by scroll ----

WebGLGallery.prototype.registerViewSettings = function() {
    const scrubberEnabled = localStorage.getItem('webglTimelineScrubber') !== 'false';
    ViewLib.Messages.sendToShell({
        type: 'view-settings',
        viewName: 'Gallery',
        settings: [
            { id: 'riverLayout', type: 'toggle', label: 'River layout', desc: 'Show photos in aspect-ratio-preserving rows.', value: this.layoutMode === 'river' },
  { id: 'hiResUpgrades', type: 'toggle', label: 'Load hi-res thumbs', desc: 'Upgrade visible landscape photos to 800px after batch loads.', value: this.hiResEnabled, sub: true },
            { id: 'timeline', type: 'toggle', label: 'Timeline scrollbar', desc: 'Show labels on the scrollbar track.', value: scrubberEnabled },
            { id: 'prefetch', type: 'toggle', label: 'Prefetch all thumbnails', desc: 'Eagerly load all textures in the background.', value: this.prefetchEnabled },
            { id: 'textureMemoryAuto', type: 'toggle', label: 'Auto-detect texture memory',
              desc: 'Set GPU texture budget from detected VRAM. Disable to set manually.',
              value: !localStorage.getItem('webglTextureMemoryMB'), internal: true },
            { id: 'textureMemory', type: 'slider', label: 'Texture memory budget',
              desc: '',
              min: 200, max: (this._textureSliderMax = this._gpuVramMB || Math.max(4000, Math.round(this.maxTextureCache * 160 / 1024))),
              step: 100, value: Math.round(this.maxTextureCache * 160 / 1024),
              format: 'mb', sub: true, internal: true },
            { id: 'fps', type: 'status', label: 'FPS', value: this.fps, sub: true, internal: true },
            { id: 'textures', type: 'status', label: 'Textures loaded', value: this.textures.size, sub: true, internal: true },
        ]
    });

    if (!this._settingsListenerRegistered) {
        this._settingsListenerRegistered = true;
        window.addEventListener('message', (e) => {
        if (e.data && e.data.type === 'request-view-settings') {
            this.registerViewSettings();
            return;
        }
        if (e.data && e.data.type === 'setting-changed') {
            if (e.data.id === 'riverLayout') {
                this.layoutMode = e.data.value ? 'river' : 'grid';
                localStorage.setItem('webglLayoutMode', this.layoutMode);
                this._switchLayoutMode();
            } else if (e.data.id === 'prefetch') {
                this.prefetchEnabled = e.data.value;
                this._prefetchUserChosen = true;
                localStorage.setItem('webglPrefetchEnabled', this.prefetchEnabled.toString());
                if (this.prefetchEnabled && !this.prefetchRunning) {
                    this.startPrefetch();
                } else if (!this.prefetchEnabled) {
                    this.prefetchRunning = false;
                    if (this._prefetchAbort) this._prefetchAbort.abort();
                }
            } else if (e.data.id === 'textureMemoryAuto') {
                if (e.data.value) {
                    // Auto mode: clear override, re-detect
                    localStorage.removeItem('webglTextureMemoryMB');
                    this.maxTextureCache = this._computeMaxTextureCache();
                    this._refineTextureCacheFromServer();
                    console.log(`[perf] Texture memory reset to auto (${this.maxTextureCache} textures)`);
                }
            } else if (e.data.id === 'textureMemory') {
                const budgetMB = e.data.value;
                const oldMax = this.maxTextureCache;
                this.maxTextureCache = Math.max(2000, Math.floor((budgetMB * 1024) / 160));
                localStorage.setItem('webglTextureMemoryMB', budgetMB.toString());
                console.log(`[perf] Texture memory budget set to ${budgetMB}MB (${this.maxTextureCache} textures)`);
                // If budget increased and prefetch is on, resume filling
                if (this.maxTextureCache > oldMax && this.prefetchEnabled && !this.prefetchRunning) {
                    this.startPrefetch();
                }
            } else if (e.data.id === 'timeline') {
                localStorage.setItem('webglTimelineScrubber', e.data.value.toString());
                if (this._scrubber) {
                    if (e.data.value) { this._scrubber.enable(); }
                    else { this._scrubber.disable(); }
                }
            }
        }
    });
    } // _settingsListenerRegistered guard
};

/**
 * Rebuild query strings from the current filter state and reload
 * the gallery from scratch (re-fetches first page).
 */
WebGLGallery.prototype.reloadWithFilters = async function(filters) {
    // filters: { mediaType, peopleEntityIds, startDate, endDate, tags, folderIds, dimMinW, dimMaxW, dimMinH, dimMaxH, dimOrientation }
    const f = filters || {};
    this.mediaType = f.mediaType || 'all';
    this.mediaTypeQuery = this.mediaType !== 'all'
        ? `&mediaType=${encodeURIComponent(this.mediaType)}` : '';

    this.peopleEntityIds = (f.peopleEntityIds || []).join(',');
    this.peopleQuery = this.peopleEntityIds
        ? `&peopleEntityIds=${encodeURIComponent(this.peopleEntityIds)}&peopleMode=or` : '';

    this.startDate = f.startDate || '';
    this.endDate = f.endDate || '';
    // Bare dates (YYYY-MM-DD) from <input type="date"> need time suffixes so
    // SQL string comparisons against takenDateTime (which includes 'T...')
    // work correctly.  Without this, '<= 2026-12-31' excludes all photos on
    // Dec 31 because '2026-12-31T...' > '2026-12-31'.
    if (this.startDate && !this.startDate.includes('T')) {
        this.startDate += 'T00:00:00';
    }
    if (this.endDate && !this.endDate.includes('T')) {
        var next = new Date(this.endDate + 'T00:00:00');
        next.setDate(next.getDate() + 1);
        this.endDate = next.getFullYear() + '-'
            + String(next.getMonth() + 1).padStart(2, '0') + '-'
            + String(next.getDate()).padStart(2, '0') + 'T00:00:00';
    }
    this.dateQuery = (this.startDate && this.endDate)
        ? `&startDate=${encodeURIComponent(this.startDate)}&endDate=${encodeURIComponent(this.endDate)}` : '';

    this.folderIds = (f.folderIds || []).join(',');
    this.folderQuery = this.folderIds ? `&folderIds=${encodeURIComponent(this.folderIds)}` : '';

    let _dq = '';
    if (f.dimMinW) _dq += `&dimMinW=${f.dimMinW}`;
    if (f.dimMaxW) _dq += `&dimMaxW=${f.dimMaxW}`;
    if (f.dimMinH) _dq += `&dimMinH=${f.dimMinH}`;
    if (f.dimMaxH) _dq += `&dimMaxH=${f.dimMaxH}`;
    if (f.dimOrientation && f.dimOrientation !== 'any') _dq += `&dimOrientation=${f.dimOrientation}`;
    this.dimQuery = _dq;

    // Reset state for fresh load
    if (this._reResolveTimer) { clearTimeout(this._reResolveTimer); this._reResolveTimer = null; }
    this.items = [];
    this.totalItems = 0;
    this._loadedPages = new Set();
    this.textures.forEach(t => { if (t.tex) this.gl.deleteTexture(t.tex); });
    this.textures.clear();
    this.thumbIdToItem.clear();
    if (typeof _rebuildIdMap === 'function') _rebuildIdMap();
    this.loadingTextures.clear();
    this.failedTextures.clear();
    this.scrollY = 0;
    this.selectedIndex = -1;
    this.selectedItems.clear();
    document.getElementById('selection-ring').style.display = 'none';

    // Re-run init
    document.getElementById('loading').style.display = '';
    document.getElementById('canvas').style.visibility = 'hidden';
    var emptyEl = document.getElementById('empty-filter-state');
    if (emptyEl) emptyEl.style.display = 'none';
    await this.init();
};

WebGLGallery.prototype.notifyStatus = function(id, value) {
    ViewLib.Messages.sendToShell({ type: 'view-settings-update', id, value });
};

WebGLGallery.prototype.applyPeopleFilter = async function(peopleThumbnailIds, peopleFilterActive) {
    this._activePeopleThumbnailIds = peopleThumbnailIds || [];
    this._peopleFilterActive = peopleFilterActive || false;
    // Clear selection/hover when filter changes — indices shift
    if (this.selectedIndex >= 0) {
        this.selectedIndex = -1;
        document.getElementById('selection-ring').style.display = 'none';
    }
    this.hoveredIndex = -1;
    document.getElementById('info-btn').style.display = 'none';
    document.getElementById('fav-btn-wrap').style.display = 'none';
    this.updateHoverVideo();

    // No filter — restore full set
    if (!this._peopleFilterActive) {
        if (this._unfilteredItems) {
            this.items = this._unfilteredItems;
            this._unfilteredItems = null;
        }
        updatePhotoCount(this.items.length, this.mediaType);
        if (this.layoutMode === 'river') {
            this.calculateRiverLayout(0);
        } else {
            this.calculateLayout();
        }
        this.needsRender = true;
        this.loadVisibleTextures();
        if (this._scrubber && this._scrubber.enabled) this._scrubber.fetchYearBoundaries();
        return;
    }

    // Save original items on first filter
    if (!this._unfilteredItems) {
        this._unfilteredItems = [...this.items];
    }

    this._refilterFromCache();
    this.loadVisibleTextures();
};

WebGLGallery.prototype._prefetchIdle = function() {
    // Returns a promise that resolves when the user is idle (not scrolling).
    // Prefetch yields to user interaction so it never competes with
    // scroll-triggered metadata/batch requests.
    return new Promise(resolve => {
        const check = () => {
            if (!this.prefetchEnabled) { resolve(); return; }
            const idle = !this._batchInFlight
                && !this._resizeTimer
                && (performance.now() - (this._lastLoadTime || 0)) > 500;
            if (idle) { resolve(); return; }
            setTimeout(check, 200);
        };
        check();
    });
};

WebGLGallery.prototype.startPrefetch = async function() {
    if (this.prefetchRunning) return;
    this.prefetchRunning = true;
    this._prefetchAbort = new AbortController();

    console.log('[PREFETCH] Starting — loading all metadata first');
    const prefetchT0 = performance.now();

    // Load all metadata pages so we know which thumbnails to fetch
    await this.loadRemainingItems();
    if (!this.prefetchEnabled) { this.prefetchRunning = false; return; }

    console.log(`[PREFETCH] Metadata loaded (${this.items.filter(x => x).length} items), fetching textures`);
    let totalBatch = 0, totalNucleus = 0, chunks = 0;

    const chunkSize = 200;
    for (let i = 0; i < this.items.length; i += chunkSize) {
        if (!this.prefetchEnabled) break;
        // Stop prefetching once we hit the texture cache limit
        if (this.textures.size >= this.maxTextureCache) {
            console.log(`[PREFETCH] Hit texture cache limit (${this.maxTextureCache}), stopping`);
            break;
        }

        // Yield to user — wait until no scroll/batch activity
        await this._prefetchIdle();
        if (!this.prefetchEnabled) break;

        const ids = [];
        const nucleusItems = [];
        for (let j = i; j < Math.min(i + chunkSize, this.items.length); j++) {
            const item = this.items[j];
            if (!item || !item.textureKey) continue;
            if (this.textures.has(item.textureKey)) continue;
            if (item.thumbnailId) {
                ids.push(item.thumbnailId);
            } else if (item.driveItemId && item.driveId) {
                nucleusItems.push(item);
            }
        }

        const chunkT0 = performance.now();
        if (ids.length > 0) {
            try {
                const resp = await fetch('/api/thumbnails/od4batch', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ids }),
                    signal: this._prefetchAbort.signal
                });
                const buffer = await resp.arrayBuffer();
                this.decodeAndUploadAll(buffer);
                totalBatch += ids.length;
            } catch (e) {
                if (e.name === 'AbortError') break;
                console.warn('[PREFETCH] batch failed:', e);
            }
        }
        if (nucleusItems.length > 0) {
            await this.loadNucleusThumbnails(nucleusItems);
            totalNucleus += nucleusItems.length;
        }
        chunks++;
        // Check for GPU OOM once per chunk (not per texture — gl.getError is expensive)
        if (chunks % 5 === 0) {
            const err = this.gl.getError();
            if (err === this.gl.OUT_OF_MEMORY) {
                this.prefetchEnabled = false;
                const usedMB = Math.round(this.textures.size * 160 / 1024);
                console.warn(`[PREFETCH] GPU OUT OF MEMORY at ${this.textures.size} textures (~${usedMB}MB). Stopping.`);
                this.maxTextureCache = this.textures.size;
                this.notifyStatus('textures', `${this.textures.size} (GPU full)`);
                break;
            }
        }
        console.log(`[PREFETCH] chunk ${chunks}: ${ids.length} batch + ${nucleusItems.length} nucleus in ${(performance.now() - chunkT0).toFixed(0)}ms`);
    }

    console.log(`[PREFETCH] Done: ${totalBatch} batch + ${totalNucleus} nucleus in ${chunks} chunks, ${(performance.now() - prefetchT0).toFixed(0)}ms total`);
    this.prefetchRunning = false;
};

