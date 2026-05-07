// Copyright (c) Microsoft Corporation.
/* eslint-disable no-undef */

// --- ID-to-index map for resolve protocol ---
const _idToIndex = new Map();
function _rebuildIdMap() {
    _idToIndex.clear();
    const items = window.__gallery ? window.__gallery.items : [];
    for (let i = 0; i < items.length; i++) {
        if (!items[i]) continue; // sparse array guard
        const id = items[i].thumbnailId || items[i].driveItemId;
        if (id != null) _idToIndex.set(id, i);
    }
}

function _makeItemObj(item) {
    if (!item) return null;
    return {
        id: item.thumbnailId || item.driveItemId,
        driveId: item.driveId || null,
        driveItemId: item.driveItemId || null,
        isVideo: item.isVideo || 0,
        isDehydrated: (item.placeholderState === 1 || (item.driveId && !item.fileSystemId && !item.localId)) ? 1 : 0,
        width: item.width || null,
        height: item.height || null,
        name: item.name || ''
    };
}

function _findPrev(items, idx) {
    for (let i = idx - 1; i >= 0; i--) { if (items[i]) return _makeItemObj(items[i]); }
    return null;
}

function _findNext(items, idx) {
    for (let i = idx + 1; i < items.length; i++) { if (items[i]) return _makeItemObj(items[i]); }
    return null;
}

// --- Resolve protocol handlers ---
window.addEventListener('message', function(e) {
    if (!e.data || !window.__gallery) return;
    var items = window.__gallery.items;
    if (e.data.type === 'resolve-neighbors') {
        var idx = _idToIndex.get(e.data.id);
        var current = null, prev = null, next = null;
        if (idx != null && items[idx]) {
            var c = items[idx];
            current = {
                id: c.thumbnailId || c.driveItemId,
                driveId: c.driveId || null,
                driveItemId: c.driveItemId || null,
                isVideo: c.isVideo || 0,
                width: c.width || null,
                height: c.height || null,
                name: c.name || '',
                date: c.takenDateTime || ''
            };
            prev = _findPrev(items, idx);
            next = _findNext(items, idx);
        }
        window.parent.postMessage({ type: 'resolve-neighbors-reply', id: e.data.id, current: current, prev: prev, next: next }, '*');
    }
    if (e.data.type === 'resolve-filmstrip') {
        var fidx = _idToIndex.get(e.data.id);
        var result = [], offset = -1;
        if (fidx != null) {
            var half = 10;
            var start = Math.max(0, fidx - half);
            var end = Math.min(items.length - 1, start + 19);
            start = Math.max(0, end - 19);
            offset = fidx - start;
            for (var fi = start; fi <= end; fi++) {
                if (!items[fi]) continue;
                result.push({ id: items[fi].thumbnailId || items[fi].driveItemId, isVideo: items[fi].isVideo || 0 });
            }
        }
        window.parent.postMessage({ type: 'resolve-filmstrip-reply', id: e.data.id, items: result, currentOffset: offset }, '*');
    }
});

// --- Selection & Interaction ---
WebGLGallery.prototype.hitTest = function(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (this.layoutMode === 'river') {
        const absY = y + this.scrollY;
        const viewportHeight = rect.height;
        const { startIndex, endIndex } = this._riverVisibleRange(this.scrollY, viewportHeight, 1);
        for (let i = startIndex; i < endIndex; i++) {
            const r = this._riverLayout[i];
            if (!r) continue;
            if (x >= r.x && x <= r.x + r.w && absY >= r.y && absY <= r.y + r.h) {
                const item = this.items[i];
                if (item && item.textureKey) return i;
            }
        }
        return -1;
    }

    const col = Math.floor((x - this.padding) / (this.itemSize + this.gap));
    const row = Math.floor((y + this.scrollY - this.padding) / this.rowHeight);

    if (col < 0 || col >= this.itemsPerRow) return -1;

    const itemLeft = this.padding + col * (this.itemSize + this.gap);
    const itemTop = this.padding + row * this.rowHeight - this.scrollY;
    if (x < itemLeft || x > itemLeft + this.itemSize) return -1;
    if (y < itemTop || y > itemTop + this.itemSize) return -1;

    const index = row * this.itemsPerRow + col;
    if (index < 0 || index >= this.items.length) return -1;

    const item = this.items[index];
    if (!item || !item.textureKey) return -1;

    return index;
};

WebGLGallery.prototype._nearestSelectedTo = function(idx) {
    // Find the selected item closest to idx
    let best = -1, bestDist = Infinity;
    for (const si of this.selectedItems) {
        const d = Math.abs(si - idx);
        if (d < bestDist) { bestDist = d; best = si; }
    }
    return best;
};

WebGLGallery.prototype._updateShiftPreview = function() {
    if (!this._shiftHeld || this.hoveredIndex < 0 || this.selectedItems.size === 0) {
        if (this._shiftPreviewLo !== -1) {
            this._shiftPreviewLo = -1;
            this._shiftPreviewHi = -1;
            this.needsRender = true;
        }
        return;
    }
    const anchor = this._nearestSelectedTo(this.hoveredIndex);
    if (anchor < 0) return;
    const lo = Math.min(anchor, this.hoveredIndex);
    const hi = Math.max(anchor, this.hoveredIndex);
    if (lo !== this._shiftPreviewLo || hi !== this._shiftPreviewHi) {
        this._shiftPreviewLo = lo;
        this._shiftPreviewHi = hi;
        this.needsRender = true;
    }
};

WebGLGallery.prototype._getSelectCirclePos = function(idx) {
    // Returns {cx, cy, r} in canvas-relative CSS px (scrollY-adjusted)
    let x, y, itemW, itemH;
    if (this.layoutMode === 'river') {
        const r = this._riverLayout[idx];
        if (!r) return null;
        x = r.x; y = r.y - this.scrollY; itemW = r.w; itemH = r.h;
    } else {
        const row = Math.floor(idx / this.itemsPerRow);
        const col = idx % this.itemsPerRow;
        x = this.padding + col * (this.itemSize + this.gap);
        y = this.padding + row * this.rowHeight - this.scrollY;
        itemW = this.itemSize; itemH = this.itemSize;
    }
    const ckSize = Math.max(16, Math.min(itemW, itemH) * 0.104);
    const r = ckSize / 2;
    return { cx: x + itemW - 7 - r, cy: y + 7 + r, r: r + 5 }; // +5 padding for easier click target
};

WebGLGallery.prototype._hitTestSelectCircle = function(clientX, clientY, idx) {
    const pos = this._getSelectCirclePos(idx);
    if (!pos) return false;
    const rect = this.canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const dx = mx - pos.cx;
    const dy = my - pos.cy;
    return (dx * dx + dy * dy) <= (pos.r * pos.r);
};

WebGLGallery.prototype.updateInfoButton = function() {
    const btn = document.getElementById('info-btn');
    if (!btn) return;
    if (this.hoveredIndex >= 0 && this.hoveredIndex < this.items.length) {
        const r = this._getItemRect(this.hoveredIndex);
        if (!r) { btn.style.display = 'none'; return; }
        const y = r.y - this.scrollY; // convert to viewport coords
        const rect = this.canvas.getBoundingClientRect();

        if (y + r.h > 0 && y < rect.height) {
            btn.style.display = 'block';
            btn.style.left = (rect.left + r.x + r.w - 51) + 'px';
            btn.style.top = (rect.top + y + r.h - 25) + 'px';
        } else {
            btn.style.display = 'none';
        }
    } else {
        btn.style.display = 'none';
    }
};

WebGLGallery.prototype.updateDeleteButton = function() {
    const btn = this._deleteBtn;
    if (!btn) return;
    if (this.hoveredIndex >= 0 && this.hoveredIndex < this.items.length) {
        const r = this._getItemRect(this.hoveredIndex);
        if (!r) { btn.style.display = 'none'; return; }
        const y = r.y - this.scrollY;
        const rect = this.canvas.getBoundingClientRect();

        if (y + r.h > 0 && y < rect.height) {
            btn.style.display = 'block';
            // Positioned left of the info button (info is at x+w-51, delete at x+w-77)
            btn.style.left = (rect.left + r.x + r.w - 77) + 'px';
            btn.style.top = (rect.top + y + r.h - 25) + 'px';
        } else if (!btn.matches(':hover')) {
            btn.style.display = 'none';
        }
    } else if (!btn.matches(':hover')) {
        btn.style.display = 'none';
    }
};

var _UNSUPPORTED_MSG = "OneDrive doesn't support playing this video";
var _canPlayEl = null;
function _canPlayType(ct) {
    if (!_canPlayEl) _canPlayEl = document.createElement('video');
    return _canPlayEl.canPlayType(ct);
}

WebGLGallery.prototype._destroyHoverPlayer = function() {
    if (this._hoverPoll) { clearInterval(this._hoverPoll); this._hoverPoll = null; }
    if (this._hoverFallback) { clearTimeout(this._hoverFallback); this._hoverFallback = null; }
    if (this._hoverPlayer) { this._hoverPlayer.destroy(); this._hoverPlayer = null; }
    if (this._hoverBlobUrl) { URL.revokeObjectURL(this._hoverBlobUrl); this._hoverBlobUrl = null; }
    if (this._hoverAbort) { this._hoverAbort.abort(); this._hoverAbort = null; }
    // Clean up any pending WebView2 auth listener from DASH hover
    if (this._hoverAuthHandler) {
        var wv = window.top.chrome && window.top.chrome.webview;
        if (wv) wv.removeEventListener('message', this._hoverAuthHandler);
        this._hoverAuthHandler = null;
    }
    if (this._hoverVideoEl) {
        this._hoverVideoEl.innerHTML = '';
        this._hoverVideoEl.classList.remove('loading');
        this._hoverVideoEl.style.display = 'none';
        this._hoverVideoEl.style.transform = '';
    }
    this._hoverVideoIndex = -1;
};

function _isGifItem(item) {
    return item && item.name && item.name.toLowerCase().endsWith('.gif');
}

WebGLGallery.prototype.updateHoverVideo = function() {
    var idx = this.hoveredIndex;
    var item = (idx >= 0 && idx < this.items.length) ? this.items[idx] : null;
    var isGif = _isGifItem(item);

    // Not hovering, or hovering a non-video/non-gif item
    if (!item || (!item.isVideo && !isGif)) {
        if (this._hoverVideoTimer) { clearTimeout(this._hoverVideoTimer); this._hoverVideoTimer = null; }
        this._destroyHoverPlayer();
        return;
    }

    // GIF hover: show animated <img> in the same overlay
    if (isGif) {
        // Same tile — just reposition
        if (idx === this._hoverVideoIndex) {
            this._positionHoverVideo(idx);
            return;
        }
        if (this._hoverVideoTimer) { clearTimeout(this._hoverVideoTimer); this._hoverVideoTimer = null; }
        this._destroyHoverPlayer();

        var self = this;
        this._hoverVideoTimer = setTimeout(function() {
            self._hoverVideoTimer = null;
            if (self.hoveredIndex !== idx) return;

            self._hoverVideoIndex = idx;
            self._hoverVideoEl.innerHTML = '<div class="hover-spinner"></div>';
            self._hoverVideoEl.classList.add('loading');
            self._positionHoverVideo(idx);
            self._hoverVideoEl.style.display = 'block';

            // Build GIF content URL via Nucleus (thumbnails are JPEG — need actual file for animation)
            var gifUrl;
            var dId = item.driveItemId || null;
            var driveId = item.driveId || null;
            if (!driveId && typeof dId === 'string') {
                var bang = dId.indexOf('!');
                if (bang > 0) driveId = dId.slice(0, bang).toLowerCase();
            }
            if (typeof dId === 'string' && dId.indexOf('lid:') === 0) {
                gifUrl = 'http://photosapi.od4/SharePoint/_api/v2.1/drives/local/items/LocalId_' + dId.slice(4) + '/content';
            } else if (driveId && dId) {
                gifUrl = 'http://photosapi.od4/SharePoint/_api/v2.1/drives/' + driveId + '/items/' + dId + '/content';
            }
            if (!gifUrl) { self._destroyHoverPlayer(); return; }

            // Fetch via blob for auth (same pattern as one-up _setImgSrc)
            var ac = new AbortController();
            self._hoverAbort = ac;
            fetch(gifUrl, { signal: ac.signal }).then(function(r) {
                if (!r.ok) throw new Error(r.status);
                return r.blob();
            }).then(function(blob) {
                if (self.hoveredIndex !== idx) return;
                var url = URL.createObjectURL(blob);
                self._hoverBlobUrl = url;
                var img = document.createElement('img');
                img.src = url;
                img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
                self._hoverVideoEl.innerHTML = '';
                self._hoverVideoEl.appendChild(img);
                self._hoverVideoEl.classList.remove('loading');
                self._positionHoverVideo(idx);
            }).catch(function() {
                if (self.hoveredIndex === idx) self._destroyHoverPlayer();
            });
        }, this._hoverVideoDelay);
        return;
    }

    // Same video tile — just reposition
    if (idx === this._hoverVideoIndex) {
        this._positionHoverVideo(idx);
        return;
    }

    // New video tile — destroy old, start delay timer
    if (this._hoverVideoTimer) { clearTimeout(this._hoverVideoTimer); this._hoverVideoTimer = null; }
    this._destroyHoverPlayer();

    self = this;
    item = this.items[idx];
    this._hoverVideoTimer = setTimeout(function() {
        self._hoverVideoTimer = null;
        if (self.hoveredIndex !== idx) return;

        // Show spinner immediately — 'loading' class hides LeanPlayer children
        self._hoverVideoEl.innerHTML = '<div class="hover-spinner"></div>';
        self._hoverVideoEl.classList.add('loading');
        self._hoverVideoIndex = idx;
        self._positionHoverVideo(idx);
        self._hoverVideoEl.style.display = 'block';

        // Derive video URL — dehydrated files use DASH via SPO, hydrated use progressive via Nucleus.
        var driveItemId = item.driveItemId || null;
        var driveId = item.driveId || null;
        if (!driveId && typeof driveItemId === 'string') {
            var bang = driveItemId.indexOf('!');
            if (bang > 0) driveId = driveItemId.slice(0, bang).toLowerCase();
        }
        var _isDehydrated = item.placeholderState === 1 || (item.driveId && !item.fileSystemId && !item.localId);
        var videoUrl;
        if (_isDehydrated && driveId && driveItemId) {
            // Dehydrated: DASH manifest via SPO (bypasses Nucleus)
            videoUrl = 'https://onedrive.live.com/personal/' + driveId.toLowerCase() +
                '/_api/v2.1/drives/' + driveId + '/items/' + driveItemId +
                '/content?format=dash&pretranscode=0&transcodeahead=0&part=index&ccat=2';
        } else if (typeof driveItemId === 'string' && driveItemId.indexOf('lid:') === 0) {
            videoUrl = 'http://photosapi.od4/SharePoint/_api/v2.1/drives/local/items/LocalId_' + driveItemId.slice(4) + '/content';
        } else if (driveId && driveItemId) {
            var siteUrl = 'https://my.microsoftpersonalcontent.com/personal/' + driveId.toLowerCase();
            videoUrl = 'http://photosapi.od4/SharePoint/_api/v2.1/drives/' + driveId + '/items/' + driveItemId + '/content?siteUrl=' + encodeURIComponent(siteUrl);
        } else {
            self._destroyHoverPlayer(); return;
        }

        // Reposition in case scroll happened
        self._positionHoverVideo(idx);

        var r = self._getItemRect(idx);
        var w = r ? r.w : 640;
        var h = r ? r.h : 480;
        var failed = false;

        function showHoverError(msg) {
            if (failed) return;
            failed = true;
            if (self._hoverPoll) { clearInterval(self._hoverPoll); self._hoverPoll = null; }
            if (self._hoverFallback) { clearTimeout(self._hoverFallback); self._hoverFallback = null; }
            if (self._hoverPlayer) { self._hoverPlayer.destroy(); self._hoverPlayer = null; }
            var div = document.createElement('div');
            div.className = 'video-unsupported';
            div.textContent = msg;
            self._hoverVideoEl.innerHTML = '';
            self._hoverVideoEl.appendChild(div);
            self._positionHoverVideo(idx);
            self._hoverVideoEl.style.display = 'block';
        }

        function checkPlayback() {
            if (failed || !self._hoverPlayer || self.hoveredIndex !== idx) return;
            var vid = self._hoverVideoEl.querySelector('video');
            if (!vid) { showHoverError(_UNSUPPORTED_MSG); return; }
            var q = vid.getVideoPlaybackQuality && vid.getVideoPlaybackQuality();
            if (q && q.totalVideoFrames > 0) return;
            if (!q && vid.currentTime > 0) return;
            showHoverError(_UNSUPPORTED_MSG);
        }

        function _createHoverPlayer(engineFactory) {
        self._hoverPlayer = LeanPlayerCore.createLeanPlayerCore({
            hostElement: self._hoverVideoEl,
            videoSource: { id: videoUrl, dimensions: { width: w, height: h } },
            engineFactory: engineFactory,
            autoPlay: true,
            loadPlayer: true,
            loop: true,
            playsInline: true,
            onVideoLoaded: function() {
                if (failed) return;
                var checks = 0;
                self._hoverPoll = setInterval(function() {
                    checks++;
                    if (failed || !self._hoverPlayer || self.hoveredIndex !== idx) { clearInterval(self._hoverPoll); self._hoverPoll = null; return; }
                    var v = self._hoverVideoEl.querySelector('video');
                    var q = v && v.getVideoPlaybackQuality && v.getVideoPlaybackQuality();
                    if (q && q.totalVideoFrames > 0) {
                        clearInterval(self._hoverPoll); self._hoverPoll = null;
                        self._hoverVideoEl.classList.remove('loading');
                    } else if (checks >= 10) {
                        clearInterval(self._hoverPoll); self._hoverPoll = null;
                        checkPlayback();
                    }
                }, 200);
            },
            onLoadFailure: function(err) {
                showHoverError((err && err.feedbackMessage) || _UNSUPPORTED_MSG);
            }
        });
        self._hoverPlayer.setMuted(true);
        // Fallback if loadeddata never fires at all
        self._hoverFallback = setTimeout(checkPlayback, _isDehydrated ? 30000 : 3000);
        } // end _createHoverPlayer

        if (_isDehydrated && LeanPlayerCore.dashlingPlaybackEngineDefinition) {
            // Dehydrated: DASH via SPO with auth from WebView2 bridge
            var wv = window.top.chrome && window.top.chrome.webview;
            if (wv) {
                var _authId = 'hover-auth-' + Date.now();
                var _authHandler = function(e) {
                    if (e.data && e.data.id === _authId && e.data.type === 'result') {
                        wv.removeEventListener('message', _authHandler);
                        self._hoverAuthHandler = null;
                        if (self.hoveredIndex !== idx || failed) return;
                        if (e.data.data && e.data.data.result === 'token') {
                            var token = e.data.data.token;
                            _createHoverPlayer(function() {
                                return LeanPlayerCore.dashlingPlaybackEngineDefinition.factory({
                                    getManifestUrl: function(videoId) { return videoId; },
                                    getRequestParametersAsync: function(reqUrl, requestType) {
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
                            showHoverError("This video can't be played right now");
                        }
                    }
                };
                self._hoverAuthHandler = _authHandler;
                wv.addEventListener('message', _authHandler);
                wv.postMessage({ type: 'command', id: _authId, data: { command: 'authenticate', resource: 'onedrive.readwrite' } });
            } else {
                showHoverError("This video can't be played right now");
            }
        } else {
            // Hydrated: progressive via Nucleus proxy
            _createHoverPlayer(function() {
                return LeanPlayerCore.progressivePlaybackEngineDefinition.factory({
                    getDownloadUrl: function(id) { return id; }
                });
            });
        }
    }, this._hoverVideoDelay);
};

WebGLGallery.prototype._positionHoverVideo = function(index) {
    var el = this._hoverVideoEl;
    var r = this._getItemRect(index);
    if (!r) { this._destroyHoverPlayer(); return; }
    var y = r.y - this.scrollY;
    var rect = this.canvas.getBoundingClientRect();
    if (y + r.h > 0 && y < rect.height) {
        var lx = rect.left + r.x;
        var ly = rect.top + y;
        el.style.left = '0px';
        el.style.top = '0px';
        el.style.transform = 'translate(' + lx + 'px,' + ly + 'px)';
        el.style.width = r.w + 'px';
        el.style.height = r.h + 'px';
    } else {
        this._destroyHoverPlayer();
    }
};

WebGLGallery.prototype.selectPhoto = function(index) {
    if (this.selectedIndex === index) {
        // Clicking same photo deselects
        this.selectedIndex = -1;
        this.detailsPaneOpen = false;
        this.needsRender = true;
        this.selectedItems.clear();
        this._lastClickedIndex = -1;
        document.getElementById('selection-ring').style.display = 'none';
        this.updateSelectionBar();
        this.postSelectionChanged();
        ViewLib.Messages.sendToShell({ type: 'photo-deselected' });
        return;
    }

    this.selectedIndex = index;
    this.selectedItems.clear();
    this.selectedItems.add(index);
    this._lastClickedIndex = index;
    this.needsRender = true;
    this.updateSelectionBar();
    this.postSelectionChanged();
    if (this.detailsPaneOpen) {
        this.notifyDetailsPane(index);
    } else {
        this.openPhotoDetails(index);
    }
};

WebGLGallery.prototype.toggleSelection = function(idx, ctrlKey, shiftKey) {
    if (!ctrlKey && !shiftKey) {
        // Plain click — single select
        this.selectPhoto(idx);
        return;
    }

    if (shiftKey) {
        // Shift+Click — range select from nearest selected item
        let anchor = this._nearestSelectedTo(idx);
        if (anchor < 0) anchor = this._lastClickedIndex >= 0 ? this._lastClickedIndex : idx;
        const lo = Math.min(anchor, idx);
        const hi = Math.max(anchor, idx);
        for (let i = lo; i <= hi; i++) this.selectedItems.add(i);
        this._shiftPreviewLo = -1;
        this._shiftPreviewHi = -1;
    } else {
        // Ctrl+Click — toggle single item
        if (this.selectedItems.has(idx)) {
            this.selectedItems.delete(idx);
        } else {
            this.selectedItems.add(idx);
        }
        this._lastClickedIndex = idx;
    }

    this.selectedIndex = idx;
    this.needsRender = true;
    this._updateShiftPreview();

    // Update details pane to show focused item
    if (this.detailsPaneOpen) {
        this.notifyDetailsPane(idx);
    }

    if (this.selectedItems.size === 0) {
        // Keep selectedIndex so keyboard nav continues from this item
        this._lastClickedIndex = -1;
        document.getElementById('selection-ring').style.display = 'none';
        ViewLib.Messages.sendToShell({ type: 'photo-deselected' });
    }

    this.updateSelectionBar();
    this.postSelectionChanged();
};

WebGLGallery.prototype.clearSelection = function() {
    this.selectedItems.clear();
    // Keep selectedIndex so keyboard nav continues from current position
    this._lastClickedIndex = -1;
    this.needsRender = true;
    document.getElementById('selection-ring').style.display = 'none';
    this.updateSelectionBar();
    this.postSelectionChanged();
    if (this.detailsPaneOpen) {
        this.detailsPaneOpen = false;
        ViewLib.Messages.sendToShell({ type: 'close-details-pane' });
    }
    ViewLib.Messages.sendToShell({ type: 'photo-deselected' });
};

WebGLGallery.prototype.updateSelectionBar = function() {
    const bar = document.getElementById('selection-bar');
    const countWrap = document.getElementById('photo-count-wrap');
    if (!bar) return;
    if (this.selectedItems.size > 0) {
        bar.style.display = 'flex';
        if (countWrap) countWrap.style.display = 'none';
        document.getElementById('selection-count').textContent =
            this.selectedItems.size.toLocaleString() + ' selected';
    } else {
        bar.style.display = 'none';
        if (countWrap) countWrap.style.display = '';
    }
};

WebGLGallery.prototype.postSelectionChanged = function() {
    const items = [];
    let count = 0;
    for (const i of this.selectedItems) {
        if (count >= 1000) break;
        const item = this.items[i];
        if (item) items.push({ id: item.thumbnailId || item.driveItemId });
        count++;
    }
    ViewLib.Messages.sendToShell({
        type: 'selection-changed',
        count: this.selectedItems.size,
        items: items
    });
};

WebGLGallery.prototype.openPhotoDetails = function(index) {
    this._destroyHoverPlayer();
    if (this._hoverVideoTimer) { clearTimeout(this._hoverVideoTimer); this._hoverVideoTimer = null; }
    const item = this.items[index];
    if (!item) return;
    // Compute thumbnail screen rect for zoom animation
    const _ir = this._getItemRect(index);
    const _canvasRect = this.canvas.getBoundingClientRect();
    const thumbRect = _ir ? {
        x: _canvasRect.left + _ir.x,
        y: _canvasRect.top + _ir.y - this.scrollY,
        w: _ir.w,
        h: _ir.h
    } : null;
    ViewLib.Messages.sendToShell({
        type: 'photo-selected',
        photo: {
            id: item.thumbnailId || item.driveItemId,
            name: item.name || '',
            date: item.takenDateTime || '',
            driveId: item.driveId || null,
            driveItemId: item.driveItemId || null,
            fileSystemId: item.fileSystemId || null,
            isVideo: item.isVideo || 0,
            isDehydrated: (item.placeholderState === 1 || (item.driveId && !item.fileSystemId && !item.localId)) ? 1 : 0,
            duration: item.duration || null,
            width: item.width || null,
            height: item.height || null
        },
        prevItem: _findPrev(this.items, index),
        nextItem: _findNext(this.items, index),
        thumbRect: thumbRect
    });
};

// Update the details side-panel without opening one-up
WebGLGallery.prototype.notifyDetailsPane = function(index) {
    const item = this.items[index];
    if (!item) {
        // Item not loaded yet — retry after metadata arrives
        this._pendingDetailsIndex = index;
        this.detailsPaneOpen = true;
        return;
    }
    this._pendingDetailsIndex = null;
    this.detailsPaneOpen = true;
    ViewLib.Messages.sendToShell({
        type: 'open-details-pane',
        photo: {
            id: item.thumbnailId || item.driveItemId,
            name: item.name || '',
            date: item.takenDateTime || '',
            driveId: item.driveId || null,
            driveItemId: item.driveItemId || null,
            fileSystemId: item.fileSystemId || null,
            localId: item.localId || null,
            isVideo: item.isVideo || 0,
            isDehydrated: (item.placeholderState === 1 || (item.driveId && !item.fileSystemId && !item.localId)) ? 1 : 0,
            duration: item.duration || null,
            width: item.width || null,
            height: item.height || null
        }
    });
};

WebGLGallery.prototype.updateSelectionRing = function() {
    const ring = document.getElementById('selection-ring');
    if (!ring) return;
    const canvasFocused = document.activeElement === document.getElementById('canvas');
    if (canvasFocused && this.selectedIndex >= 0 && this.selectedIndex < this.items.length) {
        const r = this._getItemRect(this.selectedIndex);
        if (!r) { ring.style.display = 'none'; return; }
        // Absolute within scroll-content — clips naturally with scroll
        ring.style.display = 'block';
        ring.style.left = (r.x - 2) + 'px';
        ring.style.top = (r.y - 2) + 'px';
        ring.style.width = (r.w + 4) + 'px';
        ring.style.height = (r.h + 4) + 'px';
        ring.style.borderRadius = this.cornerRadius > 0 ? (this.cornerRadius + 2) + 'px' : '0';
    } else {
        ring.style.display = 'none';
    }
};

// ---- ENTRANCE & FLIP ANIMATIONS ----

// Capture shell messages that arrive before the gallery class is instantiated
const _earlyMessages = [];
window.addEventListener('message', (e) => {
    if (e.data && (e.data.type === 'navigate-to-photo' || e.data.type === 'photo-deselected')) {
        _earlyMessages.push(e.data);
    }
});
ViewLib.ThemeSync.listenForShellThemeChanges(function(theme) {
    if (window.__gallery) {
        window.__gallery.updatePlaceholderTheme();
    }
});
ViewLib.Messages.onMessageType('anim-changed', function(data) {
    if (window.__gallery) {
        window.__gallery._animLevel = data.level || 'off';
        window.__gallery.needsRender = true;
    }
});
ViewLib.Messages.onMessageType('sort-changed', function(data) {
    if (window.__gallery) {
        window.__gallery.resortInPlace(data.order);
    }
});

ViewLib.Messages.onMessageType('favorite-changed', function(data) {
    if (window.__gallery) {
        var g = window.__gallery;
        for (var i = 0; i < g.items.length; i++) {
            if (g.items[i] && g.items[i].driveItemId === data.driveItemId) {
                g.items[i].isFavorite = data.isFavorite;
                g.needsRender = true;
                break;
            }
        }
    }
}); 

document.addEventListener('DOMContentLoaded', () => {
    // Wait for canvas to have non-zero dimensions before creating WebGL.
    // rAF aligns with the paint cycle and avoids broken polling on hidden/offscreen windows.
    const canvas = document.getElementById('canvas');
    if (!canvas) return; // embedded mode or non-gallery page — skip auto-init
    function tryInit() {
        const rect = canvas.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
            window.__gallery = new WebGLGallery();
        } else {
            requestAnimationFrame(tryInit);
        }
    }
    tryInit();

    // ── Nucleus notifications (via shell-managed WebSocket) ─────
    // Uses ViewLib.NucleusSubscribe to subscribe to GalleryItem events.
    // The shell's ShellNucleus manager owns the single WS connection,
    // deduplicates subscriptions, and routes only matching events here.
    if (typeof ViewLib !== 'undefined' && ViewLib.NucleusSubscribe) {
        ViewLib.NucleusSubscribe({
            batch: { size: 1000, intervalMs: 1000 },
            entities: ['GalleryItem'],
            events: ['ItemUpdated', 'ItemAdded'],
        }, function (events) {
            const g = window.__gallery;
            if (!g) return;
            g._wsConnected = true;

            const addedIds = [];
            for (const event of events) {
                if (event.name === 'ItemAdded') {
                    if (event.entity?.id) addedIds.push(event.entity.id);
                    continue;
                }
                // Favorites: ItemUpdated (favoritedDateTime changes)
                if (event.name !== 'ItemUpdated') continue;

                const changedCols = event.attributes?.changedColumns || [];
                // Reorder if takenDateTime changed (metadata populated after initial add)
                if (changedCols.includes('takenDateTime') && event.entity?.id && g._initComplete) {
                    g._handleItemUpdatedReorder(event.entity.id);
                }
                if (!changedCols.includes('favoritedDateTime')) continue;

                const driveItemId = event.entity?.id;
                if (!driveItemId) continue;

                if (g._favTogglingIds && g._favTogglingIds.has(driveItemId)) continue; // skip in-flight toggle
                const hasFavDate = !!event.attributes.favoritedDateTime;
                const inFavView = !!g.favoritesQuery;
                let found = false;
                for (let i = 0; i < g.items.length; i++) {
                    const item = g.items[i];
                    if (!item || item.driveItemId !== driveItemId) continue;
                    found = true;

                    item.isFavorite = hasFavDate ? 1 : 0;

                    if (inFavView && !hasFavDate) {
                        // Remove unfavorited item from favorites-filtered view
                        if (item.textureKey) g.thumbIdToItem.delete(item.textureKey);
                        g.items.splice(i, 1);
                        g.total = Math.max(0, g.total - 1);
                        _rebuildIdMap();
                        if (g.hoveredIndex >= i) g.hoveredIndex = -1;
                        if (g.selectedIndex >= i) { g.selectedIndex = -1; g.selectedItems.clear(); }
                        if (g.layoutMode === 'river') g.calculateRiverLayout(0);
                        else g.calculateLayout();
                        updatePhotoCount(g.total, g.mediaType);
                    }

                    g.needsRender = true;
                    g.updateFavButton();
                    break;
                }

                // Item not in gallery but newly favorited in favorites view — reload
                if (!found && inFavView && hasFavDate) g.loadFirstPage();
            }

            if (addedIds.length > 0) { // Process collected ItemAdded batch
                g._wsItemAddedSeen = true;
                if (!g._initComplete) {
                    (g._wsPreInitQueue = g._wsPreInitQueue || []).push(...addedIds);
                    if (!g._wsInitRetryPending) { const tryInit = () => { // retry init — ItemAdded proves DB exists
                        g._wsInitRetryPending = true;
                        g.init().finally(() => { g._wsInitRetryPending = false;
                            if (!g._initComplete && g._wsItemAddedSeen && (g._wsInitRetries || 0) < 10) {
                                g._wsInitRetries = (g._wsInitRetries || 0) + 1; tryInit();
                            }
                        });
                    }; tryInit(); }
                } else {
                    g._initialSyncActive = true;
                    g._ingestSyncBatch(addedIds);
                }
            }
        });
    }

    // --- Filter panel (only present on gallery pages, not search) ---
    const filterPanel = document.getElementById('filter-panel');
    if (filterPanel) {

    const mediaSeg = document.getElementById('media-seg');
    if (mediaSeg) {
    mediaSeg.addEventListener('click', (e) => {
        const btn = e.target.closest('button');
        if (!btn) return;
        mediaSeg.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
    });
    }

    // --- Toolbar: Filter button ---
    const filterBtn = document.getElementById('filter-btn');
    const filterDot = document.getElementById('filter-dot');

    function _triggerGalleryResize() {
        // After panel transition, resize WebGL canvas to fill new available width
        setTimeout(() => {
            if (window.__gallery) {
                window.__gallery.resize();
                window.__gallery.needsRender = true;
                window.__gallery.updateVisibleDateRange();
                window.__gallery.scheduleLoadVisible();
            }
        }, 280); // slightly after the 250ms CSS transition
    }

    const visibleDateRange = document.getElementById('visible-date-range');

    function openFilterPanel() {
        filterPanel.classList.add('open');
        filterBtn.classList.add('active');
        if (visibleDateRange) visibleDateRange.style.display = 'none';
        const scrubberEl = document.getElementById('timeline-scrubber');
        if (scrubberEl) scrubberEl.style.display = 'none';
        _loadPeople();
        _triggerGalleryResize();
    }
    function closeFilterPanel() {
        filterPanel.classList.remove('open');
        filterBtn.classList.remove('active');
        if (visibleDateRange) visibleDateRange.style.display = '';
        const scrubberEl = document.getElementById('timeline-scrubber');
        if (scrubberEl && window.__gallery && window.__gallery._scrubber && window.__gallery._scrubber.enabled) scrubberEl.style.display = '';
        _triggerGalleryResize();
    }

    filterBtn.addEventListener('click', () => {
        if (filterPanel.classList.contains('open')) closeFilterPanel();
        else openFilterPanel();
    });
    document.getElementById('fp-close').addEventListener('click', closeFilterPanel);

    // --- People section ---
    let _peopleLoaded = false;
    const _selectedPeople = new Set();

    function _loadPeople() {
        if (_peopleLoaded) return;
        _peopleLoaded = true;
        const grid = document.getElementById('fp-people-grid');
        fetch('/api/people')
            .then(r => r.json())
            .then(data => {
                grid.innerHTML = '';
                // API returns { people: [...], unnamed: [...] }
                const people = data.people || data || [];
                const allPeople = Array.isArray(people) ? people : [];
                if (!allPeople.length) {
                    grid.innerHTML = '<span style="font-size:12px;color:var(--fg-neutral-4-rest)">No people found</span>';
                    return;
                }
                allPeople.forEach(p => {
                    const el = document.createElement('div');
                    el.className = 'fp-person';
                    el.title = p.display_name || p.name || 'Unnamed';
                    el.dataset.entityId = p.entity_id || p.entityId || '';
                    const img = document.createElement('img');
                    img.src = `/api/people/thumbnail/${encodeURIComponent(el.dataset.entityId)}`;
                    img.loading = 'lazy';
                    img.alt = p.display_name || p.name || 'Person';
                    el.appendChild(img);
                    el.addEventListener('click', () => {
                        const eid = el.dataset.entityId;
                        if (_selectedPeople.has(eid)) {
                            _selectedPeople.delete(eid);
                            el.classList.remove('selected');
                        } else {
                            _selectedPeople.add(eid);
                            el.classList.add('selected');
                        }
                    });
                    grid.appendChild(el);
                });
            })
            .catch(() => {
                grid.innerHTML = '<span style="font-size:12px;color:var(--fg-neutral-4-rest)">Failed to load</span>';
            });
    }

    // --- Tags input ---
    const _filterTags = [];
    const tagsInput = document.getElementById('fp-tags-input');
    const tagsChips = document.getElementById('fp-tags-chips');
    tagsInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const tag = tagsInput.value.trim();
            if (tag && !_filterTags.includes(tag)) {
                _filterTags.push(tag);
                _renderTagChips();
            }
            tagsInput.value = '';
        }
    });
    function _renderTagChips() {
        tagsChips.innerHTML = '';
        _filterTags.forEach((tag, i) => {
            const chip = document.createElement('span');
            chip.className = 'fp-tag-chip';
            chip.innerHTML = `${tag} <button data-idx="${i}">&times;</button>`;
            chip.querySelector('button').addEventListener('click', () => {
                _filterTags.splice(i, 1);
                _renderTagChips();
            });
            tagsChips.appendChild(chip);
        });
    }

    // --- Orientation buttons ---
    let _orientation = 'any';
    document.querySelectorAll('.fp-orient-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.fp-orient-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            _orientation = btn.dataset.orient;
        });
    });

    // --- Collect filter state ---
    function _collectFilterState() {
        const activeMediaBtn = mediaSeg.querySelector('button.active');
        return {
            mediaType: activeMediaBtn ? activeMediaBtn.dataset.type : 'all',
            peopleEntityIds: Array.from(_selectedPeople),
            startDate: document.getElementById('fp-date-from').value || '',
            endDate: document.getElementById('fp-date-to').value || '',
            tags: _filterTags.slice(),
            folderIds: [],
            dimMinW: document.getElementById('fp-dim-min-w').value || '',
            dimMaxW: document.getElementById('fp-dim-max-w').value || '',
            dimMinH: document.getElementById('fp-dim-min-h').value || '',
            dimMaxH: document.getElementById('fp-dim-max-h').value || '',
            dimOrientation: _orientation,
        };
    }

    // --- Check if any filter is active ---
    function _updateFilterDot() {
        const s = _collectFilterState();
        const active = (s.mediaType && s.mediaType !== 'all')
            || s.peopleEntityIds.length > 0
            || s.startDate || s.endDate
            || s.tags.length > 0
            || s.dimMinW || s.dimMaxW || s.dimMinH || s.dimMaxH
            || (s.dimOrientation && s.dimOrientation !== 'any');
        filterDot.classList.toggle('visible', active);
    }

    // --- Apply button ---
    document.getElementById('fp-apply-btn').addEventListener('click', () => {
        const state = _collectFilterState();
        _updateFilterDot();
        closeFilterPanel();
        if (window.__gallery) {
            window.__gallery.reloadWithFilters(state);
        }
    });

    // --- Clear All button ---
    document.getElementById('fp-clear-btn').addEventListener('click', () => {
        // Reset people
        _selectedPeople.clear();
        document.querySelectorAll('.fp-person.selected').forEach(el => el.classList.remove('selected'));
        // Reset dates
        document.getElementById('fp-date-from').value = '';
        document.getElementById('fp-date-to').value = '';
        // Reset tags
        _filterTags.length = 0;
        _renderTagChips();
        // Reset media type
        mediaSeg.querySelectorAll('button').forEach(b => b.classList.remove('active'));
        mediaSeg.querySelector('button[data-type="all"]').classList.add('active');
        // Reset dimensions
        document.getElementById('fp-dim-min-w').value = '';
        document.getElementById('fp-dim-max-w').value = '';
        document.getElementById('fp-dim-min-h').value = '';
        document.getElementById('fp-dim-max-h').value = '';
        _orientation = 'any';
        document.querySelectorAll('.fp-orient-btn').forEach(b => b.classList.remove('active'));
        document.querySelector('.fp-orient-btn[data-orient="any"]').classList.add('active');
        // Update dot
        _updateFilterDot();
    });

    } // end if (filterPanel)

    // --- Empty-state "Clear filters" button ---
    document.getElementById('empty-clear-filters-btn').addEventListener('click', () => {
        // Reset the in-view filter panel form + dot
        document.getElementById('fp-clear-btn').click();
        // Ask the shell to clear all filters, update its badge, and reload
        if (window.parent !== window) {
            window.parent.postMessage({ type: 'clear-all-filters' }, '*');
        } else {
            // Standalone (no shell): clear locally
            var g = window.__gallery;
            if (g) g.reloadWithFilters({});
        }
    });
});
