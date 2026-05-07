// Copyright (c) Microsoft Corporation.
/* eslint-disable no-unused-vars */

// ─── Inline ViewLib.SQL for iframe context ──────────────────────
// Defined here (instead of separate sql.js) to guarantee it runs after
// all view-lib scripts have initialized window.ViewLib.
(function() {
    if (!window.ViewLib) window.ViewLib = {};
    if (window.ViewLib.SQL) return; // Already defined (e.g., shell context)

    function _exec(sql, params, _retries) {
        var t0 = performance.now();
        var attempt = _retries || 0;
        return fetch('/api/od4sql?queryName=webgl', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sql: sql, params: params || [] })
        }).then(function(resp) {
            return resp.json();
        }).then(function(data) {
            var ms = (performance.now() - t0).toFixed(0);
            if (data.error) {
                if (data.error.indexOf('ResultCode: 5') !== -1 && attempt < 3) {
                    return new Promise(function(resolve) { setTimeout(resolve, 200 * (attempt + 1)); })
                        .then(function() { return _exec(sql, params, attempt + 1); });
                }
                console.error('[sql] ERROR (' + ms + 'ms):', data.error, '\nSQL:', sql.trim().substring(0, 120));
                throw new Error('SQL error: ' + data.error);
            }
            console.log('[sql] ' + ms + 'ms, ' + data.rowCount + ' rows — ' + sql.trim().substring(0, 80));
            return data;
        });
    }

    function _execNamed(queryName, options, _retries) {
        var t0 = performance.now();
        var attempt = _retries || 0;
        var body = {};
        if (options && options.params) body.params = options.params;
        if (options && options['with']) body['with'] = options['with'];
        if (options && options.sort) body.sort = options.sort;
        return fetch('/api/od4sql/queries/' + queryName, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }).then(function(resp) {
            return resp.json();
        }).then(function(data) {
            var ms = (performance.now() - t0).toFixed(0);
            if (data.error) {
                if (data.error.indexOf('ResultCode: 5') !== -1 && attempt < 3) {
                    return new Promise(function(resolve) { setTimeout(resolve, 200 * (attempt + 1)); })
                        .then(function() { return _execNamed(queryName, options, attempt + 1); });
                }
                console.error('[sql:named] ERROR (' + ms + 'ms):', data.error, 'query:', queryName);
                throw new Error('SQL error: ' + data.error);
            }
            console.log('[sql:named] ' + ms + 'ms, ' + data.rowCount + ' rows — ' + queryName);
            return data;
        });
    }

    function _toObjects(data) {
        return data.rows.map(function(row) {
            var obj = {};
            for (var i = 0; i < data.columns.length; i++) {
                obj[data.columns[i]] = row[i];
            }
            return obj;
        });
    }

    window.ViewLib.SQL = {
        query: function(sql, params) {
            return _exec(sql, params).then(_toObjects);
        },
        queryRaw: function(sql, params) {
            return _exec(sql, params);
        },
        scalar: function(sql, params) {
            return _exec(sql, params).then(function(data) {
                if (data.rows.length === 0) return null;
                return data.rows[0][0];
            });
        },
        named: function(queryName, options) {
            return _execNamed(queryName, options || {}).then(_toObjects);
        },
        namedRaw: function(queryName, options) {
            return _execNamed(queryName, options || {});
        }
    };
})();

const vertexShaderSource = `
    attribute vec2 a_position;
    attribute vec2 a_texCoord;

    uniform vec2 u_resolution;
    uniform vec2 u_offset;

    varying vec2 v_texCoord;
    varying vec2 v_quadCoord;

    void main() {
        vec2 position = a_position + u_offset;
        vec2 clipSpace = (position / u_resolution) * 2.0 - 1.0;
        gl_Position = vec4(clipSpace * vec2(1, -1), 0, 1);
        v_texCoord = a_texCoord;
        v_quadCoord = a_position;
    }
`;

const fragmentShaderSource = `
    precision mediump float;

    uniform sampler2D u_texture;
    uniform float u_alpha;
    uniform float u_radius;
    uniform vec2  u_size;

    varying vec2 v_texCoord;
    varying vec2 v_quadCoord;

    void main() {
        vec4 color = texture2D(u_texture, v_texCoord);
        float a = u_alpha;
        if (u_radius > 0.0) {
            vec2 px = v_quadCoord;
            vec2 d = max(vec2(u_radius) - px, vec2(0.0)) + max(px - (u_size - vec2(u_radius)), vec2(0.0));
            float dist = length(d) - u_radius;
            a *= 1.0 - smoothstep(-0.5, 0.5, dist);
        }
        gl_FragColor = vec4(color.rgb, color.a * a);
    }
`;

function updatePhotoCount(n, mediaType) {
    let label;
    if (mediaType === 'video') label = n === 1 ? ' video' : ' videos';
    else if (mediaType === 'photo') label = n === 1 ? ' photo' : ' photos';
    else label = n === 1 ? ' item' : ' items';
    const _wrap = document.getElementById('photo-count-wrap');
    if (_wrap) _wrap.textContent = n.toLocaleString() + label;
    try {
        ViewLib.Messages.sendToShell({ type: 'view-stats', count: n });
    } catch(e) {}
    // Sync empty-filter overlay and scrubber visibility
    var g = window.__gallery;
    if (g && typeof g._updateEmptyState === 'function') {
        g._updateEmptyState();
    }
}

class TimelineScrubber {
    constructor(gallery) {
        this.gallery = gallery;
        this.enabled = false;
        this.el = document.getElementById('timeline-scrubber');
        this.track = this.el.querySelector('.timeline-track');
        this.anchorMarker = this.el.querySelector('.timeline-anchor-marker');
        this.hoverMarker = this.el.querySelector('.timeline-hover-marker');
        this.hoverLabel = this.el.querySelector('.timeline-hover-label');
        this._arrowUp = this.el.querySelector('.timeline-arrow-up');
        this._arrowDown = this.el.querySelector('.timeline-arrow-down');
        this.yearBoundaries = []; // [{year, count, startIndex}]
        this.monthBoundaries = []; // [{year, month, count, startIndex}]
        this._boundariesSortOrder = null; // track which sort order boundaries were built for
        this._labels = [];       // DOM elements for year labels
        this._dragging = false;
        this._arrowTimer = null;
        this._dragLoadTimer = null;
        this._setupEvents();
    }

    enable() {
        this.enabled = true;
        this.el.style.display = '';
        document.body.classList.add('scrubber-active');
        this.gallery.resize();
        this.gallery.needsRender = true;
        this.gallery.loadVisibleTextures();
        this.gallery.scheduleLoadVisible();
        this.fetchYearBoundaries();
    }

    disable() {
        this.enabled = false;
        this.el.style.display = 'none';
        document.body.classList.remove('scrubber-active');
        this.gallery.resize();
        this.gallery.needsRender = true;
        this.gallery.loadVisibleTextures();
        this.gallery.scheduleLoadVisible();
    }

    async fetchYearBoundaries() {
        const g = this.gallery;
        const _sql = window.ViewLib && window.ViewLib.SQL;

        if (_sql && _sql.named) {
            try {
                // Build named query options from gallery filter state
                var opts = g._buildNamedQueryOptions ? g._buildNamedQueryOptions() : {};
                var timelineWith = {};
                if (opts['with']) {
                    // Map gallery filter blocks to timeline-compatible blocks
                    if (opts['with'].media_type_photo) timelineWith.media_type_photo = {};
                    if (opts['with'].media_type_video) timelineWith.media_type_video = {};
                    if (opts['with'].date_range) timelineWith.date_range = opts['with'].date_range;
                    if (opts['with'].people_or) timelineWith.people_or = opts['with'].people_or;
                    if (opts['with'].people_and) timelineWith.people_and = opts['with'].people_and;
                    if (opts['with'].tags) timelineWith.tags = opts['with'].tags;
                    if (opts['with'].account_scope) timelineWith.account_scope = opts['with'].account_scope;
                }

                const rows = await _sql.named('gallery_timeline', {
                    sort: g.sortOrder === 'asc' ? 'date_asc' : 'date_desc',
                    'with': timelineWith
                });
                // Convert flat rows to {years: [{year, count, months}]} format
                var yearMap = {};
                for (var i = 0; i < rows.length; i++) {
                    var r = rows[i];
                    var yr = parseInt(r.year, 10), mo = parseInt(r.month, 10), cnt = r.count;
                    if (!isFinite(yr) || yr < 1000 || yr > 9999) continue;
                    if (!yearMap[yr]) yearMap[yr] = { year: yr, count: 0, months: [] };
                    yearMap[yr].count += cnt;
                    if (mo >= 1) yearMap[yr].months.push({ month: mo, count: cnt });
                }
                var years = Object.values(yearMap).sort(function(a, b) {
                    return g.sortOrder === 'asc' ? a.year - b.year : b.year - a.year;
                });
                this._buildBoundaries(years);
            } catch (e) {
                console.warn('[scrubber] SQL fetch failed:', e);
            }
            return;
        }

        const params = new URLSearchParams();
        if (g.startDate && g.endDate) {
            params.set('startDate', g.startDate);
            params.set('endDate', g.endDate);
        }
        if (g.sortOrder) params.set('sortOrder', g.sortOrder);
        if (g.collection) params.set('collection', g.collection);
        if (g.folderIds) params.set('folderIds', g.folderIds);
        if (g.peopleEntityIds) {
            params.set('peopleEntityIds', g.peopleEntityIds);
            params.set('peopleMode', g.peopleMode);
        }
        if (g.mediaType && g.mediaType !== 'all') params.set('mediaType', g.mediaType);
        if (g.favoritesQuery) params.set('favorites', '1');
        const tagsParam = new URLSearchParams(window.location.search).get('tags');
        if (tagsParam) params.set('tags', tagsParam);
        if (g.nlQuery) {
            const nlIds = new URLSearchParams(window.location.search).get('nlFilterIds');
            if (nlIds) params.set('nlFilterIds', nlIds);
        }

        try {
            const resp = await fetch('/api/gallery/year-counts?' + params.toString());
            const data = await resp.json();
            this._buildBoundaries(data.years || []);
        } catch (e) {
            console.warn('[scrubber] fetch failed:', e);
        }
    }

    _buildBoundaries(years) {
        let cumulative = 0;
        this.monthBoundaries = [];
        this.yearBoundaries = years.map(y => {
            const entry = { year: y.year, count: y.count, startIndex: cumulative };
            // Build month-level boundaries from nested data
            if (y.months) {
                for (const m of y.months) {
                    this.monthBoundaries.push({
                        year: y.year, month: m.month,
                        count: m.count, startIndex: cumulative
                    });
                    cumulative += m.count;
                }
            } else {
                cumulative += y.count;
            }
            return entry;
        });
        this._boundariesSortOrder = this.gallery.sortOrder;
        this.renderLabels();
        this.updateAnchorMarker();
        ViewLib.Messages.sendToShell({ type: 'year-counts', years: years });
    }

    computeFromItems() {
        // Scan gallery.items for year and month transitions (client-side filtered case)
        const items = this.gallery.items;
        if (!items || items.length === 0) {
            this.yearBoundaries = [];
            this.monthBoundaries = [];
            return;
        }
        // If the items array is sparse (lazy-loaded), the scan only covers loaded
        // pages and produces incomplete boundaries.  Prefer the SQL-based boundaries
        // from fetchYearBoundaries() which cover the full library.
        const total = this.gallery.total || items.length;
        if (total > 0 && this.monthBoundaries && this.monthBoundaries.length > 0
            && this._boundariesSortOrder === this.gallery.sortOrder) {
            let loadedCount = 0;
            for (let i = 0; i < items.length; i++) { if (items[i]) loadedCount++; }
            if (loadedCount < total) return;
        }
        const yearBounds = [];
        const monthBounds = [];
        let currentYear = null;
        let currentYearMonth = null;
        let yearCount = 0;
        let monthCount = 0;
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!item || !item.takenDateTime) continue;
            const yr = parseInt(item.takenDateTime.substring(0, 4), 10);
            if (!isFinite(yr) || yr < 1000 || yr > 9999) continue;
            const mo = parseInt(item.takenDateTime.substring(5, 7), 10) || 1;
            const ym = yr * 100 + mo;
            if (yr !== currentYear) {
                if (currentYear !== null) {
                    yearBounds[yearBounds.length - 1].count = yearCount;
                }
                yearBounds.push({ year: yr, count: 0, startIndex: i });
                currentYear = yr;
                yearCount = 0;
            }
            if (ym !== currentYearMonth) {
                if (currentYearMonth !== null) {
                    monthBounds[monthBounds.length - 1].count = monthCount;
                }
                monthBounds.push({ year: yr, month: mo, count: 0, startIndex: i });
                currentYearMonth = ym;
                monthCount = 0;
            }
            yearCount++;
            monthCount++;
        }
        if (yearBounds.length > 0) {
            yearBounds[yearBounds.length - 1].count = yearCount;
        }
        if (monthBounds.length > 0) {
            monthBounds[monthBounds.length - 1].count = monthCount;
        }
        this.yearBoundaries = yearBounds;
        this.monthBoundaries = monthBounds;
        this._boundariesSortOrder = this.gallery.sortOrder;
    }

    renderLabels() {
        // Remove old labels
        for (const lbl of this._labels) lbl.remove();
        this._labels = [];
        if (!this.yearBoundaries.length) return;

        const trackRect = this.track.getBoundingClientRect();
        const trackH = trackRect.height;
        if (trackH <= 0) {
            // Layout not ready yet (e.g. scrubber just made visible); retry next frame.
            if (!this._renderLabelsPending) {
                this._renderLabelsPending = true;
                requestAnimationFrame(() => { this._renderLabelsPending = false; this.renderLabels(); });
            }
            return;
        }

        const totalItems = this.gallery._unfilteredItems
            ? this.gallery.items.length
            : (this.gallery.total || this.gallery.items.length);
        if (totalItems <= 0) return;

        // Pad labels 8px from top/bottom so text doesn't clip at edges
        const pad = 8;
        const usable = trackH - 2 * pad;
        if (usable <= 0) return;

        // Compute pixel positions within the track
        const positions = this.yearBoundaries.map((b, i) => ({
            year: b.year,
            count: b.count,
            top: pad + (b.startIndex / totalItems) * usable,
            idx: i
        }));

        if (positions.length <= 2) {
            for (const p of positions) this._addLabel(p);
            return;
        }

        // All labels sorted by photo count (largest first). Each is
        // placed at its natural proportional position if it doesn't
        // collide with any already-placed label. This ensures the
        // visual spacing honestly reflects the photo distribution.
        const minDist = 16;
        const candidates = positions.slice().sort((a, b) => b.count - a.count || a.idx - b.idx);
        const placed = [];

        for (const cand of candidates) {
            let ok = true;
            for (const p of placed) {
                if (Math.abs(cand.top - p.top) < minDist) { ok = false; break; }
            }
            if (ok) placed.push(cand);
        }

        // Sort by position for DOM order
        placed.sort((a, b) => a.top - b.top);
        for (const p of placed) this._addLabel(p);
    }

    _addLabel(p) {
        if (!isFinite(p.year)) return;
        const lbl = document.createElement('div');
        lbl.className = 'timeline-year-label';
        lbl.textContent = p.year;
        lbl.style.top = p.top + 'px';
        this.track.appendChild(lbl);
        this._labels.push(lbl);
    }

    updateAnchorMarker() {
        if (!this.enabled) return;
        const sc = this.gallery.scrollContainer;
        if (!sc) return;
        const maxScroll = this.gallery.maxScroll;
        const fraction = maxScroll > 0 ? sc.scrollTop / maxScroll : 0;
        const trackRect = this.track.getBoundingClientRect();
        const scrubberRect = this.el.getBoundingClientRect();
        const trackTop = trackRect.top - scrubberRect.top;
        const trackH = trackRect.height;
        const pad = 8;
        const usable = trackH - 2 * pad;
        this.anchorMarker.style.top = (trackTop + pad + fraction * usable) + 'px';
    }

    _setupEvents() {
        const self = this;

        this.el.addEventListener('mouseenter', () => {
            self.hoverMarker.style.display = '';
        });
        this.el.addEventListener('mouseleave', () => {
            if (!self._dragging) {
                self.hoverMarker.style.display = 'none';
            }
        });
        this.el.addEventListener('mousemove', (e) => {
            self._updateHover(e.clientY);
        });
        // Track drag — only on the track area, not on arrow buttons
        this.track.addEventListener('mousedown', (e) => {
            e.preventDefault();
            self._dragging = true;
            self._navigateToPosition(e.clientY);
            self._updateHover(e.clientY);
        });

        window.addEventListener('mousemove', (e) => {
            if (!self._dragging) return;
            self._navigateToPosition(e.clientY);
            self._updateHover(e.clientY);
        });
        window.addEventListener('mouseup', () => {
            self._stopArrowScroll();
            if (!self._dragging) return;
            self._dragging = false;
            clearTimeout(self._dragLoadTimer);
            // Force immediate load at current position, bypassing throttle
            self.gallery._lastLoadTime = 0;
            self.gallery.scheduleLoadVisible();
        });

        // Arrow buttons — click once scrolls one step, hold repeats
        const SCROLL_STEP = 150; // pixels per step
        const INITIAL_DELAY = 300;
        const REPEAT_DELAY = 50;

        this._setupArrowBtn(this._arrowUp, -SCROLL_STEP, INITIAL_DELAY, REPEAT_DELAY);
        this._setupArrowBtn(this._arrowDown, SCROLL_STEP, INITIAL_DELAY, REPEAT_DELAY);

        // Forward wheel events to scroll container
        this.el.addEventListener('wheel', (e) => {
            e.preventDefault();
            const sc = self.gallery.scrollContainer;
            if (sc) sc.scrollTop += e.deltaY;
        }, { passive: false });
    }

    _setupArrowBtn(btn, delta, initialDelay, repeatDelay) {
        const self = this;
        const doScroll = () => {
            const sc = self.gallery.scrollContainer;
            if (sc) sc.scrollTop += delta;
        };

        btn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            doScroll();
            // After initial delay, start repeating
            self._arrowTimer = setTimeout(function repeat() {
                doScroll();
                self._arrowTimer = setTimeout(repeat, repeatDelay);
            }, initialDelay);
        });

        btn.addEventListener('mouseup', () => self._stopArrowScroll());
        btn.addEventListener('mouseleave', () => self._stopArrowScroll());

        // Keyboard: Space/Enter trigger scroll; hold-repeat on keydown, stop on keyup
        btn.addEventListener('keydown', (e) => {
            if (e.key !== ' ' && e.key !== 'Enter') return;
            e.preventDefault();
            if (self._arrowTimer) return; // already repeating
            doScroll();
            self._arrowTimer = setTimeout(function repeat() {
                doScroll();
                self._arrowTimer = setTimeout(repeat, repeatDelay);
            }, initialDelay);
        });
        btn.addEventListener('keyup', (e) => {
            if (e.key === ' ' || e.key === 'Enter') self._stopArrowScroll();
        });
    }

    _stopArrowScroll() {
        if (this._arrowTimer) {
            clearTimeout(this._arrowTimer);
            this._arrowTimer = null;
        }
    }

    _updateHover(clientY) {
        const trackRect = this.track.getBoundingClientRect();
        const scrubberRect = this.el.getBoundingClientRect();
        const trackTop = trackRect.top - scrubberRect.top;
        const trackH = trackRect.height;
        const pad = 8;
        const usable = trackH - 2 * pad;
        const relY = clientY - trackRect.top;
        const clampedY = Math.max(0, Math.min(relY, trackH));
        this.hoverMarker.style.top = (trackTop + clampedY) + 'px';

        // Compute date label from padded position
        const fraction = usable > 0 ? Math.max(0, Math.min(1, (clampedY - pad) / usable)) : 0;
        const label = this._getDateAtFraction(fraction);
        this.hoverLabel.textContent = label;
    }

    _navigateToPosition(clientY) {
        const trackRect = this.track.getBoundingClientRect();
        const trackH = trackRect.height;
        const pad = 8;
        const usable = trackH - 2 * pad;
        const relY = clientY - trackRect.top;
        const fraction = usable > 0 ? Math.max(0, Math.min(1, (relY - pad) / usable)) : 0;
        const sc = this.gallery.scrollContainer;
        if (sc) {
            sc.scrollTop = fraction * this.gallery.maxScroll;
        }
    }

    _getDateAtFraction(fraction) {
        if (!this.yearBoundaries.length) return '';
        const totalItems = this.gallery._unfilteredItems
            ? this.gallery.items.length
            : (this.gallery.total || this.gallery.items.length);
        if (totalItems <= 0) return '';

        const index = Math.round(fraction * totalItems);
        const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

        // Use month boundaries (from real DB counts) for accurate labels
        if (this.monthBoundaries.length) {
            let best = this.monthBoundaries[0];
            for (const mb of this.monthBoundaries) {
                if (mb.startIndex > index) break;
                best = mb;
            }
            return monthNames[best.month - 1] + ' ' + best.year;
        }

        // Fallback: year-only boundaries
        let lastYear = this.yearBoundaries[0].year;
        for (const b of this.yearBoundaries) {
            if (b.startIndex > index) break;
            lastYear = b.year;
        }
        return String(lastYear);
    }
}
