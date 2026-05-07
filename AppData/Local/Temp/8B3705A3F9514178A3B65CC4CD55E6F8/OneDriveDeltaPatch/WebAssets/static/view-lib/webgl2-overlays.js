// Copyright (c) Microsoft Corporation.
/* eslint-disable no-unused-vars */
// Canvas overlay rendering for WebGLGallery — extracted from webgl2-renderer.js.
// Draws video badges, favorite stars, hover highlights, shift-preview, and selection
// checkmarks on the 2D overlay canvas that sits above the WebGL canvas.

WebGLGallery.prototype.renderVideoOverlays = function(startIndex, endIndex) {
    if (!this.overlayCtx) return;
    const ctx = this.overlayCtx;
    const w = this.overlayCanvas.width;
    const h = this.overlayCanvas.height;
    ctx.clearRect(0, 0, w, h);

    for (let i = startIndex; i < endIndex; i++) {
        const item = this.items[i];
        if (!item || !item.isVideo) continue;

        let x, y, itemW, itemH;
        if (this.layoutMode === 'river') {
            const r = this._riverLayout[i];
            if (!r) continue;
            x = r.x; y = r.y - this.scrollY; itemW = r.w; itemH = r.h;
        } else {
            const row = Math.floor(i / this.itemsPerRow);
            const col = i % this.itemsPerRow;
            x = this.padding + col * (this.itemSize + this.gap);
            y = this.padding + row * this.rowHeight - this.scrollY;
            itemW = this.itemSize; itemH = this.itemSize;
        }

        if (y + itemH < 0 || y > h) continue;

        // Play icon — fixed 14px radius circle, bottom-left
        const iconR = 14;
        const cx = x + iconR + 6;
        const cy = y + itemH - iconR - 6;
        ctx.beginPath();
        ctx.arc(cx, cy, iconR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fill();
        // Triangle — fixed size based on constant radius
        const tr = iconR * 0.45;
        ctx.beginPath();
        ctx.moveTo(cx - tr * 0.4, cy - tr);
        ctx.lineTo(cx - tr * 0.4, cy + tr);
        ctx.lineTo(cx + tr * 0.8, cy);
        ctx.closePath();
        ctx.fillStyle = '#fff';
        ctx.fill();

        // Duration badge — fixed 11px font, upper-left
        if (item.duration != null && item.duration > 0) {
            const totalSec = Math.round(item.duration / 1000);
            const m = Math.floor(totalSec / 60);
            const s = totalSec % 60;
            const label = m + ':' + (s < 10 ? '0' : '') + s;
            const fontSize = 11;
            ctx.font = `600 ${fontSize}px -apple-system, BlinkMacSystemFont, sans-serif`;
            const tw = ctx.measureText(label).width;
            const px = 5, py = 2;
            const bw = tw + px * 2;
            const bh = fontSize + py * 2;
            const bx = x + 5;
            const by = y + 5;
            ctx.beginPath();
            ctx.roundRect(bx, by, bw, bh, 4);
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.textBaseline = 'top';
            ctx.fillText(label, bx + px, by + py);
        }
    }

    // ─── Favorite stars (always visible on favorited items) ───
    for (let i = startIndex; i < endIndex; i++) {
        const item = this.items[i];
        if (!item || !item.isFavorite) continue;

        let sx, sy, sw, sh;
        if (this.layoutMode === 'river') {
            const r = this._riverLayout[i];
            if (!r) continue;
            sx = r.x; sy = r.y - this.scrollY; sw = r.w; sh = r.h;
        } else {
            const row = Math.floor(i / this.itemsPerRow);
            const col = i % this.itemsPerRow;
            sx = this.padding + col * (this.itemSize + this.gap);
            sy = this.padding + row * this.rowHeight - this.scrollY;
            sw = this.itemSize; sh = this.itemSize;
        }
        if (sy + sh < 0 || sy > h) continue;

        // Position must exactly match the SVG #fav-btn placement
        const starX = sx + sw - 25;
        const starY = sy + sh - 25;
        ctx.save();
        ctx.translate(starX, starY);
        ctx.shadowBlur = 4;
        ctx.shadowColor = 'rgba(0,0,0,0.7)';
        ctx.fillStyle = '#fff';
        ctx.fill(this._starPath);
        ctx.restore();
    }

    // ─── Shift-preview: brighten items in the pending range ───
    if (this._shiftPreviewLo >= 0) {
        const lo = Math.max(startIndex, this._shiftPreviewLo);
        const hi = Math.min(endIndex, this._shiftPreviewHi + 1);
        for (let i = lo; i < hi; i++) {
            if (this.selectedItems.has(i)) continue; // already selected, skip
            let px, py, pw, ph;
            if (this.layoutMode === 'river') {
                const r = this._riverLayout[i];
                if (!r) continue;
                px = r.x; py = r.y - this.scrollY; pw = r.w; ph = r.h;
            } else {
                const row = Math.floor(i / this.itemsPerRow);
                const col = i % this.itemsPerRow;
                px = this.padding + col * (this.itemSize + this.gap);
                py = this.padding + row * this.rowHeight - this.scrollY;
                pw = this.itemSize; ph = this.itemSize;
            }
            if (py + ph < 0 || py > h) continue;
            // Brighten overlay
            ctx.fillStyle = 'rgba(180,200,255,0.18)';
            ctx.beginPath();
            ctx.roundRect(px, py, pw, ph, this.cornerRadius);
            ctx.fill();
            // Subtle border
            ctx.strokeStyle = 'rgba(123,157,255,0.4)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.roundRect(px + 0.75, py + 0.75, pw - 1.5, ph - 1.5, this.cornerRadius);
            ctx.stroke();
        }
    }

    // ─── Hover highlight + select affordance ───
    if (this.hoveredIndex >= 0) {
        const hi = this.hoveredIndex;
        let hx, hy, hw, hh;
        if (this.layoutMode === 'river') {
            const r = this._riverLayout[hi];
            if (r) { hx = r.x; hy = r.y - this.scrollY; hw = r.w; hh = r.h; }
        } else {
            const row = Math.floor(hi / this.itemsPerRow);
            const col = hi % this.itemsPerRow;
            hx = this.padding + col * (this.itemSize + this.gap);
            hy = this.padding + row * this.rowHeight - this.scrollY;
            hw = this.itemSize; hh = this.itemSize;
        }
        if (hw) {
            // Hover border (respects animation level)
            if (this._animLevel !== 'off') {
                const lw = this._animLevel === 'playful' ? 3 : 2;
                ctx.save();
                if (this._animLevel === 'playful') {
                    ctx.shadowBlur = 12;
                    ctx.shadowColor = 'rgba(123,157,255,0.3)';
                }
                ctx.strokeStyle = 'rgba(123,157,255,0.6)';
                ctx.lineWidth = lw;
                ctx.beginPath();
                ctx.roundRect(hx + lw / 2, hy + lw / 2, hw - lw, hh - lw, this.cornerRadius);
                ctx.stroke();
                ctx.restore();
            }

            // Select circle affordance (always shown on hover)
            if (!this.selectedItems.has(hi)) {
                const ckR = 8;
                const ckX = hx + hw - 6 - ckR;
                const ckY = hy + 6 + ckR;
                // Dark backdrop for contrast
                ctx.beginPath();
                ctx.arc(ckX, ckY, ckR + 2, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(0,0,0,0.5)';
                ctx.fill();
                // Inner dark fill
                ctx.beginPath();
                ctx.arc(ckX, ckY, ckR, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(30,30,30,0.6)';
                ctx.fill();
                // White border ring
                ctx.strokeStyle = 'rgba(255,255,255,0.85)';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
        }
    }
};

WebGLGallery.prototype.renderSelectionOverlays = function(startIndex, endIndex) {
    if (this.selectedItems.size === 0 || !this.overlayCtx) return;
    const ctx = this.overlayCtx;
    const h = this.overlayCanvas.height;
    const multiSelect = this.selectedItems.size > 1;

    for (let i = startIndex; i < endIndex; i++) {
        if (!this.selectedItems.has(i)) continue;
        const focused = (i === this.selectedIndex);

        let x, y, itemW, itemH;
        if (this.layoutMode === 'river') {
            const r = this._riverLayout[i];
            if (!r) continue;
            x = r.x; y = r.y - this.scrollY; itemW = r.w; itemH = r.h;
        } else {
            const row = Math.floor(i / this.itemsPerRow);
            const col = i % this.itemsPerRow;
            x = this.padding + col * (this.itemSize + this.gap);
            y = this.padding + row * this.rowHeight - this.scrollY;
            itemW = this.itemSize; itemH = this.itemSize;
        }

        if (y + itemH < 0 || y > h) continue;

        // Blue highlight fill + border for selected items
        ctx.fillStyle = 'rgba(123,157,255,0.15)';
        ctx.beginPath();
        ctx.roundRect(x, y, itemW, itemH, this.cornerRadius);
        ctx.fill();

        ctx.strokeStyle = 'rgba(123,157,255,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x + 1, y + 1, itemW - 2, itemH - 2, this.cornerRadius);
        ctx.stroke();

        // Filled checkmark circle in top-right corner
        const ckR = 8;
        const ckCX = x + itemW - 6 - ckR;
        const ckCY = y + 6 + ckR;
        // Dark backdrop for contrast
        ctx.beginPath();
        ctx.arc(ckCX, ckCY, ckR + 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fill();
        // Blue filled circle
        ctx.beginPath();
        ctx.arc(ckCX, ckCY, ckR, 0, Math.PI * 2);
        ctx.fillStyle = 'rgb(100,140,255)';
        ctx.fill();
        // White border ring
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        // White checkmark
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(ckCX - ckR * 0.35, ckCY);
        ctx.lineTo(ckCX - ckR * 0.05, ckCY + ckR * 0.3);
        ctx.lineTo(ckCX + ckR * 0.4, ckCY - ckR * 0.3);
        ctx.stroke();
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'miter';
    }
};
