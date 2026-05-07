// Copyright (c) Microsoft Corporation.
/* eslint-disable no-undef */

// --- Context Menu (L4 sub-module, attaches to WebGLGallery.prototype) ---

var _iconNames = {
    video:    'Video20Regular',
    share:    'Share20Regular',
    star:     'Star20Regular',
    album:    'AlbumAdd20Regular',
    copy:     'Copy20Regular',
    del:      'Delete20Regular',
    printer:  'Print20Regular',
    folder:   'Folder20Regular',
    lock:     'LockClosed20Regular',
    desktop:  'Desktop20Regular',
};

preloadIcons(...Object.values(_iconNames));

// Helper: call Nucleus context-menu API via proxy.
// Nucleus VroomRouter routes: SharePoint/_api/{ver}/drives/{d}/items/{i}/{action}
// Requires siteUrl query param for CORS domain in the response.
function _nucleusPost(driveId, driveItemId, action, signal) {
    var siteUrl = 'https://my.microsoftpersonalcontent.com/personal/' + driveId.toLowerCase();
    var url = '/SharePoint/_api/v2.0/drives/' +
        encodeURIComponent(driveId) + '/items/' +
        encodeURIComponent(driveItemId) + '/' + action +
        '?siteUrl=' + encodeURIComponent(siteUrl);
    var opts = { method: 'POST', headers: { 'Content-Type': 'application/json' } };
    if (signal) opts.signal = signal;
    return fetch(url, opts);
}

// Delete goes through Nucleus proxy (SharePoint/_api/v2.1 path + siteUrl).
// Nucleus forwards the DELETE to the cloud SPO endpoint.
function _nucleusDelete(driveId, driveItemId) {
    var siteUrl = 'https://my.microsoftpersonalcontent.com';
    return fetch('/SharePoint/_api/v2.1/drives/' +
        encodeURIComponent(driveId) + '/items/' +
        encodeURIComponent(driveItemId) +
        '?siteUrl=' + encodeURIComponent(siteUrl), {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', scenario: 'DeleteFile' }
    });
}

// Helper: build photo descriptor for postMessage to shell
function _photoDesc(item) {
    return {
        id: item.thumbnailId || item.driveItemId,
        name: item.name || '',
        date: item.takenDateTime || '',
        driveId: item.driveId || null,
        driveItemId: item.driveItemId || null,
    };
}

// Single-item menu definition
var _ctxSingleItems = [
    { id: 'video',      icon: 'video',    label: 'Create a video',     disabled: true },
    { id: 'sep1',       separator: true },
    { id: 'share',      icon: 'share',    label: 'Share' },
    { id: 'favorite',   icon: 'star',     label: 'Favorite' },
    { id: 'album',      icon: 'album',    label: 'Add to album' },
    { id: 'copy',       icon: 'copy',     label: 'Copy' },
    { id: 'sep2',       separator: true },
    { id: 'delete',     icon: 'del',      label: 'Delete', className: 'ctx-danger' },
    { id: 'sep3',       separator: true },
    { id: 'print',      icon: 'printer',  label: 'Print' },
    { id: 'explorer',   icon: 'folder',   label: 'Open in File Explorer' },
    { id: 'lockscreen', icon: 'lock',     label: 'Set as lock screen' },
    { id: 'wallpaper',  icon: 'desktop',  label: 'Set as background' },
];

// Multi-item menu definition
var _ctxMultiItems = [
    { id: 'video',    icon: 'video',  label: 'Create a video', disabled: true },
    { id: 'sep1',     separator: true },
    { id: 'share',    icon: 'share',  label: 'Share' },
    { id: 'favorite', icon: 'star',   label: 'Favorite' },
    { id: 'album',    icon: 'album',  label: 'Add to album' },
    { id: 'sep2',     separator: true },
    { id: 'delete',   icon: 'del',    label: 'Delete', className: 'ctx-danger' },
];

// Build menu DOM from a definition array, return buttons map
function _buildMenuDOM(menu, defs) {
    menu.innerHTML = '';
    var buttons = {};
    for (var i = 0; i < defs.length; i++) {
        var def = defs[i];
        if (def.separator) {
            menu.appendChild(document.createElement('hr'));
            continue;
        }
        var btn = document.createElement('button');
        btn.setAttribute('role', 'menuitem');
        btn.setAttribute('tabindex', '-1');
        var labelSpan = document.createElement('span');
        labelSpan.textContent = def.label;
        btn.append(icon(_iconNames[def.icon] || 'Circle20Regular'), labelSpan);
        btn.dataset.action = def.id;
        if (def.className) btn.classList.add(def.className);
        if (def.disabled) btn.disabled = true;
        menu.appendChild(btn);
        buttons[def.id] = btn;
    }
    return buttons;
}

WebGLGallery.prototype._initContextMenu = function() {
    if (this._embedded) {
        // Embedded mode: caller wires their own context menu via opts
        this._ctxMenu = null; this._ctxIdx = -1; this._ctxMulti = false; this._ctxButtons = {};
        return;
    }
    var menu = document.createElement('div');
    menu.className = 'ctx-menu';
    menu.setAttribute('role', 'menu');
    document.body.appendChild(menu);
    this._ctxMenu = menu;
    this._ctxIdx = -1;
    this._ctxMulti = false;
    this._ctxButtons = {};

    // Action dispatch
    var self = this;
    menu.addEventListener('click', function(e) {
        var btn = e.target.closest('button[data-action]');
        if (!btn || btn.disabled) return;
        var action = btn.dataset.action;
        var items = self._ctxGetItems();
        var indices = self._ctxGetIndices();
        self._hideContextMenu();
        if (items.length === 0) return;
        switch (action) {
            case 'share':      self._ctxShare(items); break;
            case 'favorite':   self._ctxFavoriteMulti(indices); break;
            case 'album':      self._ctxAddToAlbum(items); break;
            case 'copy':       self._ctxCopy(items[0]); break;
            case 'delete':     self._ctxDeleteMulti(indices); break;
            case 'print':      self._ctxPrint(items[0]); break;
            case 'explorer':   self._ctxOpenInExplorer(items[0]); break;
            case 'lockscreen': self._ctxSetWallpaper(items[0], 'lock'); break;
            case 'wallpaper':  self._ctxSetWallpaper(items[0], 'desktop'); break;
        }
    });

    // Keyboard navigation
    menu.addEventListener('keydown', function(e) {
        var buttons = menu.querySelectorAll('button:not(:disabled)');
        var cur = Array.prototype.indexOf.call(buttons, document.activeElement);
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            buttons[(cur + 1) % buttons.length].focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            buttons[(cur - 1 + buttons.length) % buttons.length].focus();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            self._hideContextMenu();
            document.getElementById('canvas').focus();
        }
    });

    // Dismiss triggers
    document.addEventListener('click', function(e) {
        if (!menu.contains(e.target)) self._hideContextMenu();
    });
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape' && self._ctxMenuOpen()) {
            e.preventDefault();
            e.stopImmediatePropagation();
            self._hideContextMenu();
            document.getElementById('canvas').focus();
        }
    });
    document.addEventListener('contextmenu', function(e) {
        if (self._ctxMenuOpen() && !menu.contains(e.target) && e.target !== self.canvas) {
            self._hideContextMenu();
        }
    });
    window.addEventListener('blur', function() { self._hideContextMenu(); });
    window.addEventListener('resize', function() { self._hideContextMenu(); });
    this.scrollContainer.addEventListener('scroll', function() { self._hideContextMenu(); });

    // Canvas right-click — open on item, close on empty space
    this.canvas.addEventListener('contextmenu', function(e) {
        e.preventDefault();
        var idx = self.hitTest(e.clientX, e.clientY);
        if (idx >= 0) self._showContextMenu(e.clientX, e.clientY, idx);
        else self._hideContextMenu();
    });
};

// Get selected indices for multi-select context menu
WebGLGallery.prototype._ctxGetIndices = function() {
    if (this._ctxMulti) {
        return Array.from(this.selectedItems).sort(function(a, b) { return a - b; });
    }
    return this._ctxIdx >= 0 ? [this._ctxIdx] : [];
};

// Get selected items for multi-select context menu
WebGLGallery.prototype._ctxGetItems = function() {
    var self = this;
    return this._ctxGetIndices().map(function(i) { return self.items[i]; }).filter(Boolean);
};

WebGLGallery.prototype._showContextMenu = function(clientX, clientY, idx) {
    var menu = this._ctxMenu;
    var item = this.items[idx];
    if (!item) return;
    this._ctxIdx = idx;

    // Focus the right-clicked item
    this.selectedIndex = idx;
    this.needsRender = true;

    // Determine single vs multi mode
    // Multi if >1 selected AND the right-clicked item is part of the selection
    var multi = this.selectedItems.size > 1 && this.selectedItems.has(idx);
    this._ctxMulti = multi;

    // Rebuild DOM for the appropriate mode
    this._ctxButtons = _buildMenuDOM(menu, multi ? _ctxMultiItems : _ctxSingleItems);

    // Disable "Open in File Explorer" for cloud-only photos (no local file on disk)
    if (this._ctxButtons.explorer) {
        this._ctxButtons.explorer.disabled = !item.fileSystemId;
    }

    // Update favorite label — select the last <span> (label), not the first (fluent-icon wrapper)
    var favBtn = this._ctxButtons.favorite;
    if (favBtn) {
        var favSpans = favBtn.querySelectorAll('span');
        var favLabel = favSpans[favSpans.length - 1];
        if (favLabel) {
            if (multi) {
                // If all selected are favorited → "Remove favorite", else "Favorite"
                var allFav = this._ctxGetItems().every(function(it) { return !!it.isFavorite; });
                favLabel.textContent = allFav ? 'Remove favorite' : 'Favorite';
            } else {
                favLabel.textContent = item.isFavorite ? 'Remove favorite' : 'Favorite';
            }
        }
    }

    // Show menu off-screen to measure
    menu.style.left = '-9999px';
    menu.style.top = '-9999px';
    menu.classList.add('open');

    // Position with viewport clamping.
    // In RTL the menu opens to the left of the cursor (anchor = clientX - w).
    var w = menu.offsetWidth;
    var h = menu.offsetHeight;
    var isRtl = document.documentElement.getAttribute('dir') === 'rtl';
    var x = isRtl ? clientX - w : clientX;
    var y = clientY;
    if (x + w > window.innerWidth - 8) x = window.innerWidth - w - 8;
    if (y + h > window.innerHeight - 8) y = window.innerHeight - h - 8;
    if (x < 8) x = 8;
    if (y < 8) y = 8;
    menu.style.left = x + 'px';
    menu.style.top = y + 'px';

    var first = menu.querySelector('button:not(:disabled)');
    if (first) first.focus();

    ViewLib.Messages.sendToShell({ type: 'context-menu-visible', visible: true });
};

WebGLGallery.prototype._ctxMenuOpen = function() {
    return this._ctxMenu && this._ctxMenu.classList.contains('open');
};

WebGLGallery.prototype._hideContextMenu = function() {
    if (!this._ctxMenuOpen()) return;
    this._ctxMenu.classList.remove('open');
    this._ctxIdx = -1;
    this._ctxMulti = false;
    ViewLib.Messages.sendToShell({ type: 'context-menu-visible', visible: false });
};

// ─── Action handlers ────────────────────────────────────────────

// Share — launch the OneDrive desktop share dialog via COM.
// Resolves photos to local paths, then calls the same OneDrive sync engine
// COM interface that File Explorer uses (FileSyncClientInvoke with
// "launchsharedialog" JSON command).
// Falls back to copying the OneDrive web URL if COM is unavailable.
WebGLGallery.prototype._ctxShare = function(items) {
    var ids = items.map(function(it) { return it.thumbnailId || it.driveItemId; }).filter(Boolean);
    if (ids.length === 0) return;
    var isLocalOnly = items.length > 0 && !items[0].driveId;
    fetch('/api/photos/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ thumbnailIds: ids, systemShare: isLocalOnly })
    })
    .then(function(r) {
        if (r.ok) return r.json(); // success — dialog launched
        // Log the server error for debugging
        return r.text().then(function(body) {
            console.warn('[ctx-menu] share COM failed (' + r.status + '):', body);
            // Fall back to copying webUrl
            var item = items[0];
            if (!item || !item.driveItemId) throw new Error('No driveItemId');
            ViewLib.Messages.sendToShell({ type: 'status', text: 'Copying link\u2026' });
            return fetch('/api/cloud/proxy/v1.0/me/drive/items/' +
                encodeURIComponent(item.driveItemId) + '?$select=webUrl')
            .then(function(r2) {
                if (!r2.ok) throw new Error('HTTP ' + r2.status);
                return r2.json();
            })
            .then(function(data) {
                var link = data && data.webUrl;
                if (!link) throw new Error('No webUrl');
                return navigator.clipboard.writeText(link).then(function() {
                    ViewLib.Messages.sendToShell({ type: 'status', text: 'Link copied to clipboard' });
                });
            });
        });
    })
    .catch(function(err) {
        console.error('[ctx-menu] share failed:', err);
        ViewLib.Messages.sendToShell({ type: 'status', text: 'Share failed' });
    });
};

// Favorite — toggle for one or more items
WebGLGallery.prototype._ctxFavoriteMulti = function(indices) {
    var self = this;
    indices.forEach(function(idx) { self.toggleFavorite(idx); });
};

// Add to album — delegate to shell (supports multiple)
WebGLGallery.prototype._ctxAddToAlbum = function(items) {
    ViewLib.Messages.sendToShell({
        type: 'add-to-album',
        photos: items.map(_photoDesc)
    });
};

// Copy — Nucleus copyToClipboard, browser Clipboard API fallback (single only)
WebGLGallery.prototype._ctxCopy = function(item) {
    var self = this;
    if (item.driveId && item.driveItemId) {
        _nucleusPost(item.driveId, item.driveItemId, 'copyToClipboard')
            .then(function(r) {
                if (r.ok || r.status === 204) {
                    ViewLib.Messages.sendToShell({ type: 'status', text: 'Copied to clipboard' });
                } else {
                    self._ctxCopyBrowser(item);
                }
            })
            .catch(function() { self._ctxCopyBrowser(item); });
    } else {
        self._ctxCopyBrowser(item);
    }
};

WebGLGallery.prototype._ctxCopyBrowser = function(item) {
    var id = item.thumbnailId || item.driveItemId;
    var url = '/api/thumbnail/' + encodeURIComponent(id);
    fetch(url)
        .then(function(r) {
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.blob();
        })
        .then(function(blob) {
            if (blob.type !== 'image/png') {
                return createImageBitmap(blob).then(function(bmp) {
                    var c = document.createElement('canvas');
                    c.width = bmp.width; c.height = bmp.height;
                    c.getContext('2d').drawImage(bmp, 0, 0);
                    return new Promise(function(resolve) { c.toBlob(resolve, 'image/png'); });
                });
            }
            return blob;
        })
        .then(function(pngBlob) {
            return navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
        })
        .then(function() {
            ViewLib.Messages.sendToShell({ type: 'status', text: 'Copied to clipboard' });
        })
        .catch(function(err) {
            console.error('[ctx-menu] copy failed:', err);
            ViewLib.Messages.sendToShell({ type: 'status', text: 'Copy failed' });
        });
};

// Delete — show OD4-style confirmation dialog, then Nucleus DELETE
WebGLGallery.prototype._ctxDeleteMulti = function(indices) {
    var entries = [];
    var self = this;
    for (var i = 0; i < indices.length; i++) {
        var it = this.items[indices[i]];
        if (it && it.driveId && it.driveItemId) entries.push({ idx: indices[i], item: it });
    }
    if (entries.length === 0) return;
    var count = entries.length;
    var firstName = entries[0].item.name || '';

    // Build title and body matching OD4 DeletePhotoDialog resource strings
    var title = count === 1 ? 'Delete photo?' : 'Delete ' + count + ' photos?';
    var line1 = count === 1
        ? (firstName ? 'Are you sure you want to delete ' + firstName + '?' : 'Are you sure you want to delete this photo?')
        : 'Are you sure you want to delete the selected photos?';
    var line2 = count === 1
        ? 'It can be recovered from the recycle bin for 30 days.'
        : 'They can be recovered from the recycle bin for 30 days.';

    self._ctxShowDeleteDialog(title, line1, line2, function() {
        var deleted = 0, failed = 0;
        Promise.all(entries.map(function(entry) {
            return _nucleusDelete(entry.item.driveId, entry.item.driveItemId)
                .then(function(r) { if (r.ok || r.status === 204) deleted++; else failed++; })
                .catch(function() { failed++; });
        })).then(function() {
            if (deleted > 0) {
                var toRemove = entries.map(function(e) { return e.idx; })
                    .sort(function(a, b) { return b - a; });
                for (var r = 0; r < Math.min(deleted, toRemove.length); r++) {
                    self.items.splice(toRemove[r], 1);
                }
                self.total = Math.max(0, self.total - deleted);
                self.selectedItems.clear();
                if (self.selectedIndex >= self.items.length) self.selectedIndex = self.items.length - 1;
                self.calculateLayout();
                self.needsRender = true;
                self.loadVisibleTextures();
                self.updateVisibleDateRange();
                self.updateSelectionBar();
            }
            var msg = failed > 0 ? (deleted + ' deleted, ' + failed + ' failed') : 'Moved to recycle bin';
            ViewLib.Messages.sendToShell({ type: 'status', text: msg });
        });
    });
};

// Show a themed delete confirmation dialog (matches OD4 DeletePhotoDialogODC2)
WebGLGallery.prototype._ctxShowDeleteDialog = function(title, line1, line2, onConfirm) {
    var overlay = document.createElement('div');
    overlay.className = 'ctx-delete-overlay';
    var dlg = document.createElement('div');
    dlg.className = 'ctx-delete-dialog';
    dlg.setAttribute('role', 'alertdialog');
    dlg.setAttribute('aria-label', title);
    dlg.innerHTML =
        '<div class="dlg-title"><span></span><button class="dlg-close" aria-label="Close">\u00d7</button></div>' +
        '<div class="dlg-body"><p></p><p></p></div>' +
        '<div class="dlg-actions">' +
        '<button class="dlg-btn dlg-btn-delete">Delete</button>' +
        '<button class="dlg-btn dlg-btn-cancel">Cancel</button>' +
        '</div>';
    // Set text content safely (no innerHTML for user strings)
    dlg.querySelector('.dlg-title span').textContent = title;
    var ps = dlg.querySelectorAll('.dlg-body p');
    ps[0].textContent = line1;
    ps[1].textContent = line2;
    overlay.appendChild(dlg);
    document.body.appendChild(overlay);

    var dismiss = function() {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        document.removeEventListener('keydown', onKey);
    };
    var onKey = function(e) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); dismiss(); }
    };
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', function(e) { if (e.target === overlay) dismiss(); });
    dlg.querySelector('.dlg-close').addEventListener('click', dismiss);
    dlg.querySelector('.dlg-btn-cancel').addEventListener('click', dismiss);
    dlg.querySelector('.dlg-btn-delete').addEventListener('click', function() {
        dismiss();
        onConfirm();
    });
    // Focus the Delete button (OD4 auto-focuses it)
    dlg.querySelector('.dlg-btn-delete').focus();
};

// Print — fetch image, print via hidden iframe (single only)
WebGLGallery.prototype._ctxPrint = function(item) {
    var id = item.thumbnailId || item.driveItemId;
    var url = '/api/thumbnail/' + encodeURIComponent(id);
    var iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;';
    document.body.appendChild(iframe);
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function() {
        var doc = iframe.contentDocument || iframe.contentWindow.document;
        doc.open();
        doc.write('<!DOCTYPE html><html><head><style>' +
            '@page{margin:0;size:auto}' +
            'html,body{margin:0;padding:0;width:100%;height:100%;display:flex;' +
            'align-items:center;justify-content:center;background:#000}' +
            'img{max-width:100%;max-height:100%;object-fit:contain}' +
            '</style></head><body></body></html>');
        doc.close();
        doc.body.appendChild(img);
        iframe.contentWindow.addEventListener('afterprint', function() {
            if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        });
        setTimeout(function() { iframe.contentWindow.print(); }, 100);
    };
    img.onerror = function() {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
        console.error('[ctx-menu] Failed to load image for print');
    };
    img.src = url;
};

// Open in File Explorer — backend endpoint (single only)
WebGLGallery.prototype._ctxOpenInExplorer = function(item) {
    var id = item.thumbnailId || item.driveItemId;
    fetch('/api/photos/' + encodeURIComponent(id) + '/open-in-explorer', { method: 'POST' })
        .then(function(r) { if (!r.ok) console.error('[ctx-menu] open-in-explorer failed:', r.status); })
        .catch(function(err) { console.error('[ctx-menu] open-in-explorer error:', err); });
};

// Set as lock screen / desktop background — Nucleus API (single only)
WebGLGallery.prototype._ctxSetWallpaper = function(item, mode) {
    var settingLabel = mode === 'lock' ? 'Setting lock screen\u2026' : 'Setting background\u2026';
    ViewLib.Messages.sendToShell({ type: 'status', text: settingLabel, duration: 0 });

    // Cloud photos: use Nucleus API with DriveItemId; local-only: use LocalId
    if (item.driveId && item.driveItemId) {
        this._ctxSetWallpaperNucleus(item, mode);
    } else if (item.localId) {
        this._ctxSetWallpaperLocal(item, mode);
    } else {
        ViewLib.Messages.sendToShell({ type: 'status', text: 'Failed — photo has no ID' });
    }
};

// Cloud path: Nucleus setAsDesktop / setAsLockScreen
WebGLGallery.prototype._ctxSetWallpaperNucleus = function(item, mode) {
    var action = mode === 'lock' ? 'setAsLockScreen' : 'setAsDesktop';
    var controller = new AbortController();
    var timeoutId = setTimeout(function() { controller.abort(); }, 15000);
    _nucleusPost(item.driveId, item.driveItemId, action, controller.signal)
        .then(function(r) {
            clearTimeout(timeoutId);
            if (r.ok || r.status === 204) {
                var label = mode === 'lock' ? 'Lock screen set' : 'Desktop background set';
                ViewLib.Messages.sendToShell({ type: 'status', text: label });
            } else {
                console.error('[ctx-menu] wallpaper failed:', r.status);
                ViewLib.Messages.sendToShell({ type: 'status', text: 'Failed (' + r.status + ') — is the photo synced locally?' });
            }
        })
        .catch(function(err) {
            clearTimeout(timeoutId);
            console.error('[ctx-menu] wallpaper error:', err);
            var msg = err.name === 'AbortError' ? 'Failed — request timed out' : 'Failed — Nucleus unavailable';
            ViewLib.Messages.sendToShell({ type: 'status', text: msg });
        });
};

// Local path: use Nucleus context-menu API with LocalId
WebGLGallery.prototype._ctxSetWallpaperLocal = function(item, mode) {
    var action = mode === 'lock' ? 'setAsLockScreen' : 'setAsDesktop';
    var itemId = 'LocalId_' + item.localId;
    var url = '/SharePoint/_api/v2.1/drives/local/items/' +
        encodeURIComponent(itemId) + '/' + action;
    fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
    })
        .then(function(r) {
            if (r.ok || r.status === 204) {
                var label = mode === 'lock' ? 'Lock screen set' : 'Desktop background set';
                ViewLib.Messages.sendToShell({ type: 'status', text: label });
            } else {
                console.error('[ctx-menu] local wallpaper failed:', r.status);
                ViewLib.Messages.sendToShell({ type: 'status', text: 'Failed to set wallpaper' });
            }
        })
        .catch(function(err) {
            console.error('[ctx-menu] local wallpaper error:', err);
            ViewLib.Messages.sendToShell({ type: 'status', text: 'Failed to set wallpaper' });
        });
};
