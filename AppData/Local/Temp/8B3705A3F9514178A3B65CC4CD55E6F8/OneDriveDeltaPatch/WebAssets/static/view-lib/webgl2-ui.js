// Copyright (c) Microsoft Corporation.
/* eslint-disable no-undef */
function _isRelatedTo(el, relatedTarget) {
    return el && relatedTarget && (relatedTarget === el || el.contains(relatedTarget));
}

WebGLGallery.prototype.setupEventListeners = function() {
    this.scrollContainer = this._opts.scrollContainer || document.getElementById('scroll-container');
    this.scrollContent = this._opts.scrollContent || document.getElementById('scroll-content');

    this._visibleDateRange = this._embedded ? null : document.getElementById('visible-date-range');
    this._lastVisibleDateText = '';
    this._hideDateRange = this._embedded ? true : new URLSearchParams(location.search).has('hideDate');
    this._resizeTimer = null;
    window.addEventListener('resize', () => {
        this.resize();
        this.needsRender = true;
        this.updateVisibleDateRange();
        if (this._resizeTimer) clearTimeout(this._resizeTimer);
        this._resizeTimer = setTimeout(() => {
            this._resizeTimer = null;
            this._maybeResizeBatch();
            this.scheduleLoadVisible();
        }, 200);
    });
    this.resize();

    this._scrollDir = 0;
    this.scrollContainer.addEventListener('scroll', () => {
        const prevY = this.scrollY;
        this.targetScrollY = this.scrollContainer.scrollTop;
        this.scrollY = this.targetScrollY;
        this.needsRender = true;
        const rawDelta = this.scrollY - prevY;
        const newDir = rawDelta > 0 ? 1 : rawDelta < 0 ? -1 : 0;
        if (newDir !== 0 && this._scrollDir !== 0 && newDir !== this._scrollDir) {
            this._lastLoadTime = 0;
        }
        if (newDir !== 0) this._scrollDir = newDir;
        const delta = Math.abs(rawDelta);
        const viewH = this.scrollContainer.clientHeight;
        if (delta > viewH * 3) {
            this._lastAction = 'jump';
            this._viewportGen++;
            if (this._metaAbort) this._metaAbort.abort();
            this._metaAbort = new AbortController();
        } else if (delta > viewH * 0.5) {
            this._lastAction = this._lastAction.startsWith('key:') ? this._lastAction : 'page-scroll';
        } else if (!this._lastAction.startsWith('key:')) {
            this._lastAction = 'scroll';
        }
        if (this._scrubber && this._scrubber._dragging) {
            clearTimeout(this._scrubber._dragLoadTimer);
            this._scrubber._dragLoadTimer = setTimeout(() => this.scheduleLoadVisible(), 150);
        } else {
            this.scheduleLoadVisible();
        }
        this.updateVisibleDateRange();
        if (!this._scrollMsgPending) {
            this._scrollMsgPending = true;
            requestAnimationFrame(() => {
                this._scrollMsgPending = false;
                if (typeof ViewLib !== 'undefined' && ViewLib.Messages) ViewLib.Messages.sendToShell({ type: 'scroll-position', scrollTop: this.scrollContainer.scrollTop });
            });
        }
        if (this._scrubber && this._scrubber.enabled) this._scrubber.updateAnchorMarker();
        this._scrollEventCount++;
        if (!this._scrollLogTimer) {
            const action = this._lastAction;
            this._scrollLogTimer = setTimeout(() => {
                if (this._scrollEventCount > 0) {
                    console.log(`[perf] scroll: ${this._scrollEventCount} events in last 1s, scrollY=${Math.round(this.scrollY)}, action=${action}`);
                }
                this._scrollEventCount = 0;
                this._scrollLogTimer = null;
            }, 1000);
        }
        if (this.hoveredIndex >= 0) {
            this.hoveredIndex = -1;
            this.needsRender = true;
            this.updateInfoButton();
            this.updateFavButton();
            this.updateDeleteButton();
            this.updateHoverVideo();
        }
    });

    this.canvas.addEventListener('click', (e) => {
        const idx = this.hitTest(e.clientX, e.clientY);
        if (idx >= 0) {
            if (e.shiftKey) { this.toggleSelection(idx, e.ctrlKey || e.metaKey, true); this._lastClickWasSelect = true; }
            else if (this._hitTestSelectCircle(e.clientX, e.clientY, idx)) { this.toggleSelection(idx, true, false); this._lastClickWasSelect = true; }
            else if (this.selectedItems.size > 0) { this.toggleSelection(idx, true, false); this._lastClickWasSelect = true; }
            else { this._lastClickWasSelect = false; this.selectedIndex = idx; this.needsRender = true; this.openPhotoDetails(idx); }
        }
    });

    this.canvas.addEventListener('dblclick', (e) => {
        if (this._lastClickWasSelect) return;
        const idx = this.hitTest(e.clientX, e.clientY);
        if (idx >= 0) {
            this.selectedIndex = idx;
            this.needsRender = true;
            this.openPhotoDetails(idx);
        }
    });

    this.canvas.addEventListener('mousemove', (e) => {
        const idx = this.hitTest(e.clientX, e.clientY);
        if (idx !== this.hoveredIndex) {
            this.hoveredIndex = idx;
            this.needsRender = true;
            this.updateInfoButton();
            this.updateFavButton();
            this.updateDeleteButton();
            this.updateHoverVideo();
        }
        this._updateShiftPreview();
    });

    this.canvas.addEventListener('mouseleave', (e) => {
        if (e.relatedTarget && (e.relatedTarget.closest('#info-btn') || e.relatedTarget.closest('#fav-btn-wrap') || _isRelatedTo(this._deleteBtn, e.relatedTarget))) return;
        this.hoveredIndex = -1;
        this.needsRender = true;
        this.updateInfoButton();
        this.updateFavButton();
        this.updateDeleteButton();
        this.updateHoverVideo();
    });

    const infoBtn = document.getElementById('info-btn');
    if (infoBtn) {
        infoBtn.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.scrollContainer.scrollTop += e.deltaY;
        }, { passive: false });

        infoBtn.addEventListener('mouseleave', (e) => {
            if (e.relatedTarget === this.canvas || e.relatedTarget?.closest('#fav-btn') || _isRelatedTo(this._deleteBtn, e.relatedTarget)) return;
            this.hoveredIndex = -1;
            this.updateInfoButton();
            this.updateFavButton();
            this.updateDeleteButton();
            this.updateHoverVideo();
        });

        infoBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.hoveredIndex >= 0) {
                infoBtn.style.display = 'none';
                this.selectedIndex = this.hoveredIndex;
                this.hoveredIndex = -1;
                this.needsRender = true;
                const item = this.items[this.selectedIndex];
                if (item) {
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
                            height: item.height || null,
                            size: item.size || null,
                            lastModified: item.lastModifiedDateTime || null,
                            uploaded: item.createdDateTime || null,
                        }
                    });
                }
                this.updateFavButton();
                this.updateInfoButton();
                this.updateDeleteButton();
            }
        });
    }

    const favBtnWrap = document.getElementById('fav-btn-wrap');
    if (favBtnWrap) {
        favBtnWrap.addEventListener('click', (e) => {
            e.stopPropagation();
            if (this.hoveredIndex >= 0) {
                this.toggleFavorite(this.hoveredIndex);
                setTimeout(() => this.updateFavButton(), 50);
            }
        });
        favBtnWrap.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.scrollContainer.scrollTop += e.deltaY;
        }, { passive: false });
        favBtnWrap.addEventListener('mouseleave', (e) => {
            if (e.relatedTarget === this.canvas || e.relatedTarget?.closest('#info-btn') || _isRelatedTo(this._deleteBtn, e.relatedTarget)) return;
            this.hoveredIndex = -1;
            this.updateInfoButton();
            this.updateFavButton();
            this.updateDeleteButton();
            this.updateHoverVideo();
        });
    }

    if (this._deleteBtn) {
        this._deleteBtn.addEventListener('wheel', (e) => {
            e.preventDefault();
            this.scrollContainer.scrollTop += e.deltaY;
        }, { passive: false });
        this._deleteBtn.addEventListener('mouseleave', (e) => {
            if (e.relatedTarget === this.canvas || e.relatedTarget?.closest('#info-btn') || e.relatedTarget?.closest('#fav-btn-wrap')) return;
            this.hoveredIndex = -1;
            this.updateInfoButton();
            this.updateFavButton();
            this.updateDeleteButton();
            this.updateHoverVideo();
        });
    }

    // Track pointer-down so focus handler can distinguish click-focus from Tab-focus
    let _pointerFocusing = false;
    this.canvas.addEventListener('pointerdown', () => { _pointerFocusing = true; });
    this.canvas.addEventListener('focus', () => {
        // Only auto-select first item on keyboard focus (Tab), not mouse click.
        // Mouse click focus would reset scroll to top before the click handler runs.
        if (_pointerFocusing) {
            _pointerFocusing = false;
            // Still re-render so the selection ring appears for the clicked item
            this.needsRender = true;
            return;
        }
        if (this.selectedIndex < 0 && this.items.length > 0) {
            this.selectedIndex = 0;
            this.scrollToSelected();
        }
        // Always re-render so the selection ring reappears
        this.needsRender = true;
    });
    this.canvas.addEventListener('blur', () => {
        const ring = document.getElementById('selection-ring');
        if (ring) ring.style.display = 'none';
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Tab') {
            const el = document.activeElement;
            const canvas = this.canvas;
            const scrubber = this._scrubber;
            const scrubberVisible = scrubber && scrubber.enabled;
            if (el === canvas && !e.shiftKey) {
                e.preventDefault();
                if (scrubberVisible && scrubber._arrowUp) {
                    scrubber._arrowUp.focus();
                } else {
                    ViewLib.Messages.sendToShell({ type: 'focus-search' });
                }
                return;
            }
            if (scrubberVisible && el === scrubber._arrowDown && !e.shiftKey) {
                e.preventDefault();
                ViewLib.Messages.sendToShell({ type: 'focus-search' });
                return;
            }
            if (el === canvas && e.shiftKey) {
                e.preventDefault();
                ViewLib.Messages.sendToShell({ type: 'focus-zoom-in' });
                return;
            }
            if (scrubberVisible && el === scrubber._arrowUp && e.shiftKey) {
                e.preventDefault();
                canvas.focus();
                return;
            }
            return;
        }
        if (e.key === 'PageDown' || e.key === 'PageUp' ||
            e.key === 'Home' || e.key === 'End') {
            this._lastAction = 'key:' + e.key;
            console.log(`[perf] action: ${e.key} at scrollY=${Math.round(this.scrollY)}`);
        }
        if (e.key === 'd' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            if (this.selectedItems.size > 0) this.clearSelection();
            return;
        }
        if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            const count = this.items.length;
            if (count > 0) {
                this.selectedItems.clear();
                for (let i = 0; i < count; i++) this.selectedItems.add(i);
                this.selectedIndex = 0;
                this._lastClickedIndex = 0;
                this.needsRender = true;
                this.updateSelectionBar();
                this.postSelectionChanged();
            }
            return;
        }
        if (e.key === ' ' && this.selectedIndex >= 0 && document.activeElement === this.canvas) {
            e.preventDefault();
            this.toggleSelection(this.selectedIndex, true, false);
            return;
        }
        if (e.key === 'Escape') {
            if (this._ctxMenuOpen && this._ctxMenuOpen()) return;
            if (this.selectedItems.size > 0) {
                this.clearSelection();
                return;
            }
            if (this.selectedIndex >= 0) {
                if (this.detailsPaneOpen) {
                    this.detailsPaneOpen = false;
                    ViewLib.Messages.sendToShell({ type: 'close-details-pane' });
                } else {
                    this.selectedIndex = -1;
                    this.needsRender = true;
                    const ring = document.getElementById('selection-ring');
                    if (ring) ring.style.display = 'none';
                }
                return;
            }
            return;
        }
        if (this.selectedIndex < 0 && this.items.length > 0 &&
            document.activeElement === this.canvas &&
            ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(e.key)) {
            e.preventDefault();
            this.selectedIndex = 0;
            this.needsRender = true;
            this.scrollToSelected();
            return;
        }
        const canvasFocused = document.activeElement === this.canvas;
        if (canvasFocused && this.selectedIndex >= 0 && (this.itemsPerRow > 0 || this.layoutMode === 'river')) {
            let newIndex = -1;
            if (e.key === 'ArrowLeft') {
                newIndex = this.selectedIndex - 1;
            } else if (e.key === 'ArrowRight') {
                newIndex = this.selectedIndex + 1;
            } else if (e.key === 'ArrowUp') {
                this._lastAction = 'key:ArrowUp';
                if (this.layoutMode === 'river') {
                    const cur = this._riverLayout[this.selectedIndex];
                    if (cur) {
                        const curMidX = cur.x + cur.w / 2;
                        let bestIdx = -1, bestDist = Infinity;
                        for (let ri = 0; ri < this._riverRowEnd.length; ri++) {
                            if (this._riverRowStart[ri] <= this.selectedIndex && this._riverRowEnd[ri] > this.selectedIndex) {
                                // selectedIndex is in row ri; look in row ri-1
                                if (ri > 0) {
                                    for (let k = this._riverRowStart[ri - 1]; k < this._riverRowEnd[ri - 1]; k++) {
                                        const rk = this._riverLayout[k];
                                        if (rk) {
                                            const dist = Math.abs(rk.x + rk.w / 2 - curMidX);
                                            if (dist < bestDist) { bestDist = dist; bestIdx = k; }
                                        }
                                    }
                                }
                                break;
                            }
                        }
                        newIndex = bestIdx >= 0 ? bestIdx : this.selectedIndex - 1;
                    }
                } else {
                    newIndex = this.selectedIndex - this.itemsPerRow;
                }
            } else if (e.key === 'ArrowDown') {
                this._lastAction = 'key:ArrowDown';
                if (this.layoutMode === 'river') {
                    const cur = this._riverLayout[this.selectedIndex];
                    if (cur) {
                        const curMidX = cur.x + cur.w / 2;
                        let bestIdx = -1, bestDist = Infinity;
                        for (let ri = 0; ri < this._riverRowEnd.length; ri++) {
                            if (this._riverRowStart[ri] <= this.selectedIndex && this._riverRowEnd[ri] > this.selectedIndex) {
                                // selectedIndex is in row ri; look in row ri+1
                                if (ri + 1 < this._riverRowStart.length) {
                                    for (let k = this._riverRowStart[ri + 1]; k < this._riverRowEnd[ri + 1]; k++) {
                                        const rk = this._riverLayout[k];
                                        if (rk) {
                                            const dist = Math.abs(rk.x + rk.w / 2 - curMidX);
                                            if (dist < bestDist) { bestDist = dist; bestIdx = k; }
                                        }
                                    }
                                }
                                break;
                            }
                        }
                        newIndex = bestIdx >= 0 ? bestIdx : this.selectedIndex + 1;
                    }
                } else {
                    newIndex = this.selectedIndex + this.itemsPerRow;
                }
            }
            if (newIndex >= 0 && newIndex < this.items.length) {
                e.preventDefault();
                if (e.shiftKey) {
                    const lo = Math.min(this.selectedIndex, newIndex);
                    const hi = Math.max(this.selectedIndex, newIndex);
                    for (let si = lo; si <= hi; si++) this.selectedItems.add(si);
                    this.updateSelectionBar();
                    this.postSelectionChanged();
                }
                this.selectedIndex = newIndex;
                this.needsRender = true;
                this.scrollToSelected();
                if (this.detailsPaneOpen) this.notifyDetailsPane(newIndex);
            }
        }
        if (e.key === 'Enter' && this.selectedIndex >= 0 && canvasFocused) {
            e.preventDefault();
            this.notifyDetailsPane(this.selectedIndex);
        }
        if (canvasFocused && this.selectedIndex >= 0 && ['PageDown','PageUp','Home','End'].includes(e.key)) {
            const sc = this.scrollContainer;
            if (!sc) return;
            let newIdx = -1;
            if (e.key === 'PageDown') {
                if (this.layoutMode === 'river') {
                    newIdx = this._riverJumpRows(this.selectedIndex, 1, sc.clientHeight);
                } else {
                    const rowsPerPage = Math.max(1, Math.floor(sc.clientHeight / this.rowHeight));
                    newIdx = Math.min(this.items.length - 1, this.selectedIndex + rowsPerPage * this.itemsPerRow);
                }
            } else if (e.key === 'PageUp') {
                if (this.layoutMode === 'river') {
                    newIdx = this._riverJumpRows(this.selectedIndex, -1, sc.clientHeight);
                } else {
                    const rowsPerPage = Math.max(1, Math.floor(sc.clientHeight / this.rowHeight));
                    newIdx = Math.max(0, this.selectedIndex - rowsPerPage * this.itemsPerRow);
                }
            } else if (e.key === 'Home') {
                newIdx = 0;
            } else if (e.key === 'End') {
                newIdx = this.items.length - 1;
            }
            if (newIdx >= 0 && newIdx !== this.selectedIndex) {
                e.preventDefault();
                this.selectedIndex = newIdx;
                this.needsRender = true;
                this.scrollToSelected();
                if (this.detailsPaneOpen) this.notifyDetailsPane(newIdx);
            } else if (newIdx === this.selectedIndex) {
                e.preventDefault(); // at boundary, suppress default scroll
            }
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Shift' && !this._shiftHeld) {
            this._shiftHeld = true;
            this._updateShiftPreview();
        }
    });
    document.addEventListener('keyup', (e) => {
        if (e.key === 'Shift') {
            this._shiftHeld = false;
            this._updateShiftPreview();
        }
    });
    window.addEventListener('blur', () => {
        this._shiftHeld = false;
        this._updateShiftPreview();
    });

    const isOd4 = document.documentElement.classList.contains('skin-od4');
    const _wireSelBtn = (suffix) => {
        const saBtn = document.getElementById('select-all-btn' + suffix);
        const clBtn = document.getElementById('clear-selection-btn' + suffix);
        if (saBtn) saBtn.addEventListener('click', () => {
            const count = this.items.length;
            if (count > 0) {
                this.selectedItems.clear();
                for (let i = 0; i < count; i++) this.selectedItems.add(i);
                this.selectedIndex = 0;
                this._lastClickedIndex = 0;
                this.needsRender = true;
                this.updateSelectionBar();
                this.postSelectionChanged();
            }
        });
        if (clBtn) clBtn.addEventListener('click', () => this.clearSelection());
    };
    _wireSelBtn('');
    _wireSelBtn('-float');

    if (isOd4) {
        const origUpdateBar = this.updateSelectionBar.bind(this);
        this.updateSelectionBar = () => {
            origUpdateBar();
            const floatBar = document.getElementById('selection-bar-float');
            if (!floatBar) return;
            if (this.selectedItems.size > 0) {
                floatBar.style.display = 'flex';
                document.getElementById('selection-count-float').textContent =
                    this.selectedItems.size.toLocaleString() + ' selected';
            } else {
                floatBar.style.display = 'none';
            }
        };
    }

    window.addEventListener('message', (e) => {
        if (e.data && e.data.type === 'capture-screenshot') {
            // Force a render on the next frame, capture inside the GL draw call
            this._screenshotCallback = (dataUrl) => {
                window.parent.postMessage({ type: 'screenshot-captured', dataUrl }, '*');
            };
            this.needsRender = true;
            return;
        }
        if (e.data && e.data.type === 'focus-canvas') {
            this.canvas.focus();
            return;
        }
        if (e.data && e.data.type === 'blur-active') {
            if (document.activeElement) document.activeElement.blur();
            return;
        }
        if (e.data && e.data.type === 'focus-last') {
            const scrubber = this._scrubber;
            if (scrubber && scrubber.enabled && scrubber._arrowDown) {
                scrubber._arrowDown.focus();
            } else {
                this.canvas.focus();
            }
            return;
        }
        if (e.data && e.data.type === 'photo-deselected') {
            // Keep selectedIndex so keyboard nav continues from current position
            this.selectedItems.clear();
            this._lastClickedIndex = -1;
            this.detailsPaneOpen = false;
            this.needsRender = true;
            const ring = document.getElementById('selection-ring');
            if (ring) ring.style.display = 'none';
            this.updateSelectionBar();
        }
        if (e.data && e.data.type === 'one-up-closed') {
            this.detailsPaneOpen = false;
        }
        if (e.data && e.data.type === 'details-pane-closed') {
            this.detailsPaneOpen = false;
        }
        if (e.data && e.data.type === 'navigate-to-photo') {
            const photoId = e.data.photo && e.data.photo.id;
            if (photoId) {
                this.detailsPaneOpen = true;
                if (this.items.length === 0) {
                    this._pendingNavigatePhoto = photoId;
                } else {
                    this.navigateToPhoto(photoId);
                }
            }
        }
        if (e.data && e.data.type === 'nav-key') {
            const key = e.data.key;
            const ctrl = !!e.data.ctrlKey || !!e.data.metaKey;
            if (ctrl) {
                document.dispatchEvent(new KeyboardEvent('keydown', {
                    key: key,
                    ctrlKey: true,
                    bubbles: true
                }));
                return;
            }
            if (this.selectedIndex >= 0 || this.selectedItems.size > 0) {
                document.dispatchEvent(new KeyboardEvent('keydown', {
                    key: key,
                    shiftKey: !!e.data.shiftKey,
                    bubbles: true
                }));
                return;
            }
            const sc = this.scrollContainer;
            if (!sc) return;
            this._lastAction = 'key:' + key;
            console.log(`[perf] action: ${key} at scrollY=${Math.round(this.scrollY)}`);
            let target;
            if (key === 'PageDown') target = sc.scrollTop + sc.clientHeight * 0.9;
            else if (key === 'PageUp') target = sc.scrollTop - sc.clientHeight * 0.9;
            else if (key === 'Home') target = 0;
            else if (key === 'End') target = sc.scrollHeight;
            if (target !== undefined) sc.scrollTo({ top: target, behavior: 'instant' });
        }
        if (e.data && e.data.type === 'jump-to-date') {
            this.jumpToDate(e.data.year, e.data.month);
        }
        if (e.data && e.data.type === 'zoom') {
            const step = e.data.direction === 'in' ? 0.1 : -0.1;
            const newZoom = Math.max(0.7, Math.min(1.5, this.zoomLevel + step));
            this.setZoom(newZoom);
            const slider = document.getElementById('zoom-slider');
            if (slider) slider.value = Math.round(newZoom * 100);
        }
        if (e.data && e.data.type === 'set-layout-density') {
            this.setLayoutDensity(e.data.density);
        }
    });

    this._initContextMenu();
    if (typeof _earlyMessages !== 'undefined') {
        for (const msg of _earlyMessages) {
            window.dispatchEvent(new MessageEvent('message', { data: msg }));
        }
        _earlyMessages.length = 0;
    }
};

WebGLGallery.prototype.updateVisibleDateRange = function() {
    const el = this._visibleDateRange;
    if (!el || this.items.length === 0) return;
    if (this._hideDateRange) return;
    if (this.layoutMode !== 'river' && !this.rowHeight) return;

    const viewportHeight = this.canvas.height / (window.devicePixelRatio || 1);
    let firstIdx, lastIdx;
    if (this.layoutMode === 'river') {
        const range = this._riverVisibleRange(this.scrollY, viewportHeight, 0);
        firstIdx = range.startIndex;
        lastIdx = Math.max(firstIdx, range.endIndex - 1);
    } else {
        const firstRow = Math.floor(Math.max(0, this.scrollY - this.padding) / this.rowHeight);
        const lastRow = Math.ceil(Math.max(0, this.scrollY + viewportHeight - this.padding) / this.rowHeight);
        firstIdx = Math.max(0, firstRow * this.itemsPerRow);
        lastIdx = Math.min(this.items.length - 1, lastRow * this.itemsPerRow - 1);
    }

    // Find dates of first and last visible items (by position, not chronological order)
    let topDate = null, bottomDate = null;
    const parseDate = (s) => s instanceof Date ? s : new Date(s.replace(/Z$/i, '').replace(/\.\d+$/, '').replace(/-/g, '/').replace('T', ' '));
    for (let i = firstIdx; i <= lastIdx; i++) {
        const dt = this.items[i] && this.items[i].takenDateTime;
        if (!dt) continue;
        if (!topDate) topDate = parseDate(dt);
        bottomDate = parseDate(dt);
    }

    if (!topDate) {
        el.textContent = ''; this._lastVisibleDateText = '';
        el.style.display = 'none'; return;
    }
    el.style.display = '';
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const fmt = (d) => `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

    let text;
    if (!bottomDate || (topDate.getFullYear() === bottomDate.getFullYear()
        && topDate.getMonth() === bottomDate.getMonth()
        && topDate.getDate() === bottomDate.getDate())) text = fmt(topDate);
    else {
        text = `${fmt(topDate)} – ${fmt(bottomDate)}`;
    }

    if (text !== this._lastVisibleDateText) {
        el.textContent = text;
        if (document.documentElement.classList.contains('skin-od4')) {
            el.insertAdjacentHTML('beforeend',
                ' <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" style="vertical-align:-2px;opacity:0.6"><rect x="3" y="4" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="3" y1="8" x2="17" y2="8" stroke="currentColor" stroke-width="1.5"/><line x1="7" y1="2.5" x2="7" y2="5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><line x1="13" y1="2.5" x2="13" y2="5.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>');
        }
        this._lastVisibleDateText = text;
        ViewLib.Messages.sendToShell({ type: 'view-date-range', dateRange: text });
    }
};

/** Jump gallery scroll to the first photo in a given year/month. */
WebGLGallery.prototype.jumpToDate = function(year, month) {
    if (!this.items.length) return;
    var target = year * 100 + month;
    var best = -1;

    // Prefer scrubber month boundaries — they cover the full library even when
    // the items array is still sparse from lazy loading.
    if (this._scrubber && this._scrubber.monthBoundaries && this._scrubber.monthBoundaries.length > 0) {
        var mbs = this._scrubber.monthBoundaries;
        for (var m = 0; m < mbs.length; m++) {
            var mb = mbs[m];
            if (mb.year * 100 + mb.month === target) { best = mb.startIndex; break; }
        }
        // If exact month not found, find the nearest month in sort order
        if (best < 0) {
            var desc = mbs.length >= 2 && (mbs[0].year * 100 + mbs[0].month) > (mbs[1].year * 100 + mbs[1].month);
            for (var n = 0; n < mbs.length; n++) {
                var v = mbs[n].year * 100 + mbs[n].month;
                if (desc ? v <= target : v >= target) { best = mbs[n].startIndex; break; }
            }
            if (best < 0) best = mbs[mbs.length - 1].startIndex;
        }
    }

    // Fallback: scan loaded items directly
    if (best < 0) {
        var d1 = -1, d2 = -1;
        for (var k = 0; k < this.items.length; k++) {
            if (this.items[k] && this.items[k].takenDateTime) {
                if (d1 < 0) d1 = k; else { d2 = k; break; }
            }
        }
        var descFallback = (d1 >= 0 && d2 >= 0 && this.items[d1].takenDateTime > this.items[d2].takenDateTime);
        for (var i = 0; i < this.items.length; i++) {
            var it = this.items[i];
            if (!it || !it.takenDateTime) continue;
            var _dt = it.takenDateTime;
            var iv = (_dt instanceof Date)
                ? _dt.getFullYear() * 100 + (_dt.getMonth() + 1)
                : parseInt(_dt.substring(0, 4), 10) * 100 + (parseInt(_dt.substring(5, 7), 10) || 1);
            if (descFallback ? iv <= target : iv >= target) { best = i; break; }
        }
        if (best < 0) best = descFallback ? this.items.length - 1 : 0;
    }

    if (best < 0) best = 0;
    if (best >= this.items.length) best = this.items.length - 1;

    var sc = this.scrollContainer;
    if (!sc) return;
    if (this.layoutMode === 'river') {
        var r = this._riverLayout[best];
        if (r) sc.scrollTo({ top: Math.max(0, r.y - 20), behavior: 'smooth' });
    } else {
        var row = Math.floor(best / this.itemsPerRow);
        sc.scrollTo({ top: Math.max(0, this.padding + row * this.rowHeight - 20), behavior: 'smooth' });
    }
    this.needsRender = true;
};

WebGLGallery.prototype.scheduleLoadVisible = function() {
    const now = performance.now();
    const cooldown = 150;
    const doLoad = () => {
        this._lastLoadTime = performance.now();
        const t0 = performance.now();
        const action = this._lastAction;
        const gen = this._viewportGen;
        // Track end-to-end time from scroll trigger to first texture visible
        this._e2eStart = t0;
        this._e2eAction = action;
        this._e2eFirstTexture = false;
        this.loadViewportItems().then(() => {
            if (gen !== this._viewportGen) return;
            const metaMs = performance.now() - t0;
            if (!this._batchInFlight) { console.log(`[perf] scheduleLoadVisible(${action}): metadata=${metaMs.toFixed(1)}ms -> loadVisibleTextures`); this.loadVisibleTextures(); }
            else { console.log(`[perf] scheduleLoadVisible(${action}): metadata=${metaMs.toFixed(1)}ms -> queued`); this._pendingReload = true; }
            this.updateVisibleDateRange();
        });
    };
    if (!this._lastLoadTime || now - this._lastLoadTime >= cooldown) {
        if (this._loadDebounce) clearTimeout(this._loadDebounce);
        this._loadDebounce = null;
        doLoad();
        return;
    }
    if (this._loadDebounce) clearTimeout(this._loadDebounce);
    this._loadDebounce = setTimeout(() => {
        this._loadDebounce = null;
        doLoad();
    }, cooldown - (now - this._lastLoadTime));
};

WebGLGallery.prototype.setupZoomControl = function() {
    const zoomSlider = document.getElementById('zoom-slider');
    zoomSlider.value = Math.round(this.zoomLevel * 100);
    zoomSlider.addEventListener('input', (e) => {
        const newZoom = parseInt(e.target.value, 10) / 100;
        this.setZoom(newZoom);
    });

    this.canvas.addEventListener('wheel', (e) => {
        if (e.ctrlKey) {
            e.preventDefault();
            const delta = -e.deltaY * 0.001;
            const newZoom = Math.max(0.7, Math.min(1.5, this.zoomLevel + delta));
            zoomSlider.value = Math.round(newZoom * 100);
            this.setZoom(newZoom);
        }
    }, { passive: false });
};

WebGLGallery.prototype.setupSortButton = function() {
    const btn = document.getElementById('sort-btn');
    if (!btn) return;
    const arrow = btn.querySelector('.sort-arrow');
    const updateBtn = () => {
        arrow.textContent = this.sortOrder === 'desc' ? '\u2193' : '\u2191';
        btn.title = this.sortOrder === 'desc' ? 'Showing newest first' : 'Showing oldest first';
    };
    updateBtn();
    btn.addEventListener('click', () => {
        ViewLib.Messages.sendToShell({ type: 'sort-toggle' });
    });
};

// ARCH-DEBT: Direct Nucleus API call — target: shell-mediated postMessage toggle
WebGLGallery.prototype.toggleFavorite = async function(idx) {
    const item = this.items[idx];
    if (!item || !item.driveItemId || !item.driveId) return;
    if (this._favTogglingIds.has(item.driveItemId)) return;

    this._favTogglingIds.add(item.driveItemId);
    const wasFav = !!item.isFavorite;
    // Optimistic update
    item.isFavorite = wasFav ? 0 : 1;
    this.needsRender = true;

    const action = wasFav ? 'removeFavorite' : 'addFavorite';
    const url = `/SharePoint/_api/v2.1/favorites/driveItems/${action}`;
    const favItemId = typeof item.driveItemId === 'string' && item.driveItemId.indexOf('lid:') === 0
        ? 'LocalId_' + item.driveItemId.slice('lid:'.length)
        : item.driveItemId;

    try {
        const resp = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Scenario': 'BrowsePhoto',
            },
            body: JSON.stringify({ value: [{ id: favItemId }] }),
        });
        if (!resp.ok && resp.status !== 204) {
            // Revert on failure
            item.isFavorite = wasFav ? 1 : 0;
            this.needsRender = true;
            console.error('[favorites] toggle failed:', resp.status);
        } else {
            // Notify shell so other views (e.g. favorites) can refresh
            ViewLib.Messages.sendToShell({ type: 'favorite-changed', driveItemId: item.driveItemId, isFavorite: item.isFavorite });
        }
    } catch (err) {
        // Revert on error
        item.isFavorite = wasFav ? 1 : 0;
        this.needsRender = true;
        console.error('[favorites] toggle error:', err);
    } finally {
        this._favTogglingIds.delete(item.driveItemId);
    }
};

WebGLGallery.prototype.updateFavButton = function() {
    const wrap = document.getElementById('fav-btn-wrap');
    if (!wrap) return;
    const star = document.getElementById('fav-btn-star');
    if (this.hoveredIndex >= 0 && this.hoveredIndex < this.items.length) {
        const item = this.items[this.hoveredIndex];
        const r = this._getItemRect(this.hoveredIndex);
        if (!r || !item) { wrap.style.display = 'none'; return; }
        const y = r.y - this.scrollY;
        const rect = this.canvas.getBoundingClientRect();

        if (y + r.h > 0 && y < rect.height) {
            // Favorited items already have a canvas-drawn star; only
            // show the clickable SVG overlay so the tooltip works, but
            // make the SVG path invisible to avoid a visual jump.
            const isFav = !!item.isFavorite;
            wrap.style.display = 'block';
            wrap.style.left = (rect.left + r.x + r.w - 25) + 'px';
            wrap.style.top = (rect.top + y + r.h - 25) + 'px';
            star.setAttribute('class', isFav ? 'fav-filled fav-hidden' : 'fav-outline');
            document.getElementById('fav-btn-tooltip').textContent = isFav ? 'Remove favorite' : 'Favorite';
        } else {
            wrap.style.display = 'none';
        }
    } else {
        wrap.style.display = 'none';
    }
};

WebGLGallery.prototype.setLayoutDensity = function(density) {
    if (density === 'roomy') {
        this.gap = 8;
        this.cornerRadius = 8;
    } else {
        this.gap = 3;
        this.cornerRadius = 0;
    }
    this.calculateLayout();
    if (this.layoutMode === 'river') {
        this.calculateRiverLayout(0);
    }
    this.needsRender = true;
    this.loadVisibleTextures();
    this.scheduleLoadVisible();
};
