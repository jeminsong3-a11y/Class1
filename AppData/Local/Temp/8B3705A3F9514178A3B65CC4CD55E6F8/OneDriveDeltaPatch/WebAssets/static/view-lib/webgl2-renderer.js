// Copyright (c) Microsoft Corporation.
/* eslint-disable no-undef, no-unused-vars */
class WebGLGallery {
    /**
     * @param {Object} [options]
     * @param {HTMLCanvasElement} [options.canvas] - Main WebGL canvas (default: #canvas)
     * @param {HTMLCanvasElement} [options.overlayCanvas] - Overlay 2D canvas (default: #overlay-canvas)
     * @param {boolean} [options.embedded] - Embedded mode: skips timeline, URL params, auto-init
     * @param {string} [options.layoutMode] - Initial layout mode override ('grid'|'river')
     * @param {number} [options.padding] - Layout padding override
     * @param {number} [options.gap] - Layout gap override
     * @param {number} [options.cornerRadius] - Corner radius override
     * @param {number} [options.targetRowHeight] - River row height override
     * @param {HTMLElement} [options.deleteBtn] - Optional delete hover button element (sources view only)
     */
    constructor(options) {
        var opts = options || {};
        this._opts = opts;
        this._embedded = !!opts.embedded;
        this.canvas = opts.canvas || document.getElementById('canvas');
        if (!this.canvas) {
            console.error('Canvas element not found');
            return;
        }
        this.gl = this.canvas.getContext('webgl', {
            alpha: false,
            antialias: false,
            preserveDrawingBuffer: false
        });

        if (!this.gl) {
            alert('WebGL not supported');
            return;
        }

        this.items = [];
        this.total = 0;
        this._loadedPages = new Set();
        this.textures = new Map();
        this.loadingTextures = new Set();
        this.loadingHiRes = new Set();
        this.failedTextures = new Set();
        this._suspended = false;

        // Adaptive texture cache limit — scale to GPU/system memory (each 200×200 RGBA ≈ 160KB).
        // Priority: 1) user's saved pref, 2) server nvidia-smi, 3) client heuristic.
        const savedMemoryMB = localStorage.getItem('webglTextureMemoryMB');
        if (savedMemoryMB) {
            this.maxTextureCache = Math.max(2000, Math.floor((parseInt(savedMemoryMB, 10) * 1024) / 160));
        } else {
            this.maxTextureCache = this._computeMaxTextureCache(); // immediate heuristic
        }
        // Always fetch server GPU info so slider max reflects real VRAM
        this._refineTextureCacheFromServer();
        this.scrollY = 0;
        this.targetScrollY = 0;
        this.batchSize = 100; // finalized once after first calculateLayout()

        console.log(`[perf] maxTextureCache: ${this.maxTextureCache} textures (${(this.maxTextureCache * 160 / 1024).toFixed(0)}MB GPU)`);

        // Layout properties
        this.padding = opts.padding != null ? opts.padding : (document.documentElement.classList.contains('skin-od4') ? 8 : 20);
        this.gap = opts.gap != null ? opts.gap : 8; this.cornerRadius = opts.cornerRadius != null ? opts.cornerRadius : 8;
        if (!this._embedded && localStorage.getItem('od4-layout-density') === 'compact') { this.gap = 3; this.cornerRadius = 0; }
        this.baseItemWidth = 150;
        this.zoomLevel = parseFloat(localStorage.getItem('webglZoomLevel')) || 1.0;
        this.minItemWidth = this.baseItemWidth * this.zoomLevel;
        this.itemsPerRow = 0;
        this.itemSize = 0;
        this.rowHeight = 0;

        // River layout mode
        this.layoutMode = opts.layoutMode || (this._embedded ? 'river' : (localStorage.getItem('webglLayoutMode') || 'grid'));
        this.targetRowHeight = opts.targetRowHeight || (this._embedded ? 200 : (parseFloat(localStorage.getItem('webglRiverRowHeight')) || 200));
        this._riverLayout = [];      // per-item { x, y, w, h } in scroll-absolute CSS px
        this._riverRowY = [];        // cumulative row top Y positions [y0, y1, ..., sentinel]
        this._riverRowStart = [];    // first item index per row
        this._riverRowEnd = [];      // exclusive last item index per row
        this._riverTotalHeight = 0;
        this._riverLayoutCount = 0;  // how many items are laid out so far
        this._riverRelayoutTimer = null;

        // Performance tracking
        this.frameCount = 0;
        this.lastFpsUpdate = performance.now();
        this.fps = 0;

        // Prefetch state — priority: 1) user toggle, 2) cached auto-default, 3) true (finalized after first-page)
        const userPrefetch = localStorage.getItem('webglPrefetchEnabled');
        const autoPrefetch = localStorage.getItem('webglPrefetchAutoDefault');
        this._prefetchUserChosen = userPrefetch !== null;
        if (userPrefetch !== null) {
            this.prefetchEnabled = userPrefetch !== 'false';
        } else if (autoPrefetch !== null) {
            this.prefetchEnabled = autoPrefetch !== 'false';
        } else {
            this.prefetchEnabled = true; // temporary, finalized after first-page load
        }
        this.prefetchRunning = false;

        this.needsRender = true;              // dirty-flag rendering

        // Pre-allocated reusable buffers (zero per-frame allocations)
        this._posFloats = new Float32Array(8);
        this._defaultTexCoords = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]);
        this._texFloats = new Float32Array(8);

        this.thumbIdToItem = new Map();     // O(1) textureKey -> item object lookup

        // Perf logging
        this._scrollEventCount = 0;
        this._scrollLogTimer = null;
        this._lastAction = 'init';
        this._lastScrollY = 0;

        this._viewportGen = 0;              // incremented on large jumps to abandon stale loads
        this._metaAbort = null;              // AbortController for in-flight metadata
        this._loadDebounce = null;           // debounce timer for scheduleLoadVisible

        this.selectedIndex = -1;
        this.selectedItems = new Set();   // multi-select indices
        this._lastClickedIndex = -1;      // Shift+Click anchor
        this._shiftHeld = false;
        this._shiftPreviewLo = -1;
        this._shiftPreviewHi = -1;
        this.hoveredIndex = -1;
        this._deleteBtn = opts.deleteBtn || null;
        this._hoverVideoEl = this._embedded ? null : document.getElementById('hover-video-host');
        this._hoverVideoTimer = null;
        this._hoverVideoIndex = -1;
        this._hoverVideoDelay = 300;
        this._hoverPlayer = null;
        this._hoverBlobUrl = null;
        this._hoverAbort = null;
        this.detailsPaneOpen = false;
        this._pendingNavigatePhoto = null;

        // Overlay canvas for video indicators
        this.overlayCanvas = opts.overlayCanvas || document.getElementById('overlay-canvas');
        this.overlayCtx = this.overlayCanvas ? this.overlayCanvas.getContext('2d') : null;

        this._favTogglingIds = new Set();  // driveItemIds currently being toggled
        this._starPath = new Path2D('M9.1 2.9a1 1 0 0 1 1.8 0l1.93 3.91 4.31.63a1 1 0 0 1 .56 1.7l-3.12 3.05.73 4.3a1 1 0 0 1-1.45 1.05L10 15.51l-3.86 2.03a1 1 0 0 1-1.45-1.05l.74-4.3L2.3 9.14a1 1 0 0 1 .56-1.7l4.31-.63L9.1 2.9Z');
        this._batchInFlight = false; this._pendingReload = false; // Batch loading state
        this._syncStreaming = false; this._syncStabilityTimer = null; // WS batch streaming
        this._wsItemAddedSeen = false; this._wsConnected = false;

        // Filter state — populated by early postMessage before init completes
        this._activePeopleThumbnailIds = [];
        this._peopleFilterActive = false;
        this._unfilteredItems = null;
        this._animLevel = this._embedded ? 'off' : (localStorage.getItem('vibe-animations') || 'off');
        this._entranceStartTime = 0;
        this._textureLoadTime = new Map(); // key → performance.now() when texture was uploaded

        if (this._embedded) {
            // Embedded mode: no URL params, no scrubber, no auto-init
            this.startDate = ''; this.endDate = ''; this.dateFilter = ''; this.dateQuery = '';
            this.collection = ''; this.collectionQuery = '';
            this.folderIds = ''; this.folderQuery = '';
            this.peopleEntityIds = ''; this.peopleMode = 'or'; this.peopleQuery = '';
            this.sortOrder = 'desc'; this.sortQuery = '';
            this.mediaType = 'all'; this.mediaTypeQuery = '';
            this.favoritesQuery = ''; this.dimQuery = ''; this.nlQuery = '';
            this.tagNames = [];
            this._scrubber = null;
            this._initComplete = false;
            this.setupGL();
            this._setupContextLossHandlers();
            this._setupSuspendListener();
            this.setupEventListeners();
            // In embedded mode, caller controls init via setItems()
        } else {
            const urlParams = new URLSearchParams(window.location.search);
            this.startDate = urlParams.get('startDate') || '';
            this.endDate = urlParams.get('endDate') || '';
            this.dateFilter = urlParams.get('dateFilter') || '';
            this.dateQuery = (this.startDate && this.endDate)
                ? `&startDate=${encodeURIComponent(this.startDate)}&endDate=${encodeURIComponent(this.endDate)}`
                  + (this.dateFilter ? `&dateFilter=${this.dateFilter}` : '')
                : '';

            this.collection = urlParams.get('collection') || '';
            this.collectionQuery = this.collection
                ? `&collection=${encodeURIComponent(this.collection)}` : '';

            this.folderIds = urlParams.get('folderIds') || '';
            this.folderQuery = this.folderIds ? `&folderIds=${encodeURIComponent(this.folderIds)}` : '';

            this.peopleEntityIds = urlParams.get('peopleEntityIds') || '';
            this.peopleMode = urlParams.get('peopleMode') || 'or';
            this.peopleQuery = this.peopleEntityIds
                ? `&peopleEntityIds=${encodeURIComponent(this.peopleEntityIds)}&peopleMode=${this.peopleMode}` : '';

            // Sort order support
            this.sortOrder = urlParams.get('sortOrder') || 'desc';
            this.sortQuery = this.sortOrder !== 'desc'
                ? `&sortOrder=${this.sortOrder}` : '';

            // Media type filter support
            this.mediaType = urlParams.get('mediaType') || 'all';
            this.mediaTypeQuery = this.mediaType !== 'all'
                ? `&mediaType=${encodeURIComponent(this.mediaType)}` : '';

            // Favorites filter support
            this.favoritesQuery = urlParams.get('favorites') === '1' ? '&favorites=1' : '';

            // Dimension filter support — server-side via URL params
            let _dq = '';
            for (const k of ['dimMinW', 'dimMaxW', 'dimMinH', 'dimMaxH', 'dimOrientation']) {
                const v = urlParams.get(k);
                if (v) _dq += `&${k}=${encodeURIComponent(v)}`;
            }
            this.dimQuery = _dq;

            // NL filter support — server-side via URL param
            const nlFilterIds = urlParams.get('nlFilterIds') || '';
            this.nlQuery = nlFilterIds ? `&nlFilterIds=${encodeURIComponent(nlFilterIds)}` : '';

            // Tag filter support — SQL-native via media_tag_lookup
            const tagsParam = urlParams.get('tags') || '';
            this.tagNames = tagsParam ? tagsParam.split(',').map(function(t) { return t.trim(); }).filter(Boolean) : [];

            window.addEventListener('message', (e) => { // early filter listener
                if (e.data && e.data.type === 'filters-changed') {
                    // Skip client-side people filtering when server handles it
                    this._activePeopleThumbnailIds = this.peopleEntityIds ? [] : (e.data.peopleThumbnailIds || []);
                    this._peopleFilterActive = this.peopleEntityIds ? false : (e.data.peopleFilterActive || false);
                    // Only apply immediately if init has completed (items loaded)
                    if (this._initComplete) {
                        this.applyPeopleFilter(this._activePeopleThumbnailIds, this._peopleFilterActive);
                    }
                }
            });

            this._scrubber = new TimelineScrubber(this);

            this._initComplete = false;
            this.setupGL();
            this._setupContextLossHandlers();
            this._setupSuspendListener();
            this.setupEventListeners();
            this.setupZoomControl();
            this.setupSortButton();
            this.init();
        }
    }

    _hasActiveFilters() {
        if (this.mediaType && this.mediaType !== 'all') return true;
        if (this.startDate && this.endDate) return true;
        if (this.folderIds) return true;
        if (this.peopleEntityIds) return true;
        if (this.dimQuery) return true;
        if (this.favoritesQuery) return true;
        if (this.nlQuery) return true;
        if (this._peopleFilterActive) return true;
        return false;
    }

    _updateEmptyState() {
        var el = document.getElementById('empty-filter-state');
        if (!el) return;
        var itemCount = this.items.length;
        var showEmpty = itemCount === 0 && this._hasActiveFilters() && this._initComplete;
        el.style.display = showEmpty ? '' : 'none';
        // Hide scrubber when empty; restore when items exist and scrubber is enabled
        if (this._scrubber && this._scrubber.el) {
            if (showEmpty) {
                this._scrubber.el.style.display = 'none';
            } else if (this._scrubber.enabled) {
                this._scrubber.el.style.display = '';
            }
        }
    }

    setupGL() {
        const gl = this.gl;

        const vertexShader = this.createShader(gl.VERTEX_SHADER, vertexShaderSource);
        const fragmentShader = this.createShader(gl.FRAGMENT_SHADER, fragmentShaderSource);

        this.program = gl.createProgram();
        gl.attachShader(this.program, vertexShader);
        gl.attachShader(this.program, fragmentShader);
        gl.linkProgram(this.program);

        if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
            console.error('Program link failed:', gl.getProgramInfoLog(this.program));
            return;
        }

        this.positionLocation = gl.getAttribLocation(this.program, 'a_position');
        this.texCoordLocation = gl.getAttribLocation(this.program, 'a_texCoord');
        const _u = (n) => gl.getUniformLocation(this.program, n);
        this.resolutionLocation = _u('u_resolution'); this.offsetLocation = _u('u_offset');
        this.textureLocation = _u('u_texture'); this.alphaLocation = _u('u_alpha');
        this.radiusLocation = _u('u_radius'); this.sizeLocation = _u('u_size');
        this.positionBuffer = gl.createBuffer();
        this.texCoordBuffer = gl.createBuffer();

        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this._posFloats, gl.DYNAMIC_DRAW);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, this._texFloats, gl.DYNAMIC_DRAW);

        this.placeholderTexture = this.createPlaceholderTexture();
        this.fallbackTexture = this.placeholderTexture;
        this._loadFallbackTexture();

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    _setupContextLossHandlers() {
        this._contextLost = false;
        this._errorTimer = null;
        this.canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            this._contextLost = true;
            // Ask the shell to suspend other hidden WebGL iframes to free
            // GPU memory so the browser can restore this context.
            window.parent.postMessage({ type: 'webgl-context-lost' }, '*');
            // Show a recovery spinner immediately, then swap to the error
            // screen after 10s if the browser hasn't auto-restored.
            this._showRecoveryOverlay();
            this._errorTimer = setTimeout(() => { this._errorTimer = null; this._hideRecoveryOverlay(); this._showErrorState(); }, 10000);
            console.warn('[webgl] context lost — attempting recovery');
        });
        this.canvas.addEventListener('webglcontextrestored', () => {
            console.log('[webgl] context restored — reinitializing');
            this._contextLost = false;
            if (this._errorTimer) { clearTimeout(this._errorTimer); this._errorTimer = null; }
            this._hideRecoveryOverlay();
            this._hideErrorState();
            this._reinitAfterContextRestore();
        });
    }

    _showRecoveryOverlay() {
        var el = document.getElementById('webgl-recovery-overlay');
        if (el) el.style.display = '';
    }

    _hideRecoveryOverlay() {
        var el = document.getElementById('webgl-recovery-overlay');
        if (el) el.style.display = 'none';
    }

    _showErrorState() {
        var el = document.getElementById('webgl-error-state');
        if (el) el.style.display = '';
        // Hide all other UI so the error screen is the only thing visible
        var hide = ['header', 'gallery-wrapper', 'selection-bar-float', 'info-btn', 'fav-btn-wrap', 'hover-video-host', 'loading'];
        for (var i = 0; i < hide.length; i++) {
            var h = document.getElementById(hide[i]);
            if (h) h.style.display = 'none';
        }
    }

    _hideErrorState() {
        var el = document.getElementById('webgl-error-state');
        if (el) el.style.display = 'none';
        var show = ['header', 'gallery-wrapper'];
        for (var i = 0; i < show.length; i++) {
            var s = document.getElementById(show[i]);
            if (s) s.style.display = '';
        }
    }

    _reinitAfterContextRestore() {
        // Stale GPU handles are invalid after context restore — clear everything
        this.textures.clear();
        this.loadingTextures.clear();
        this.loadingHiRes.clear();
        this.failedTextures.clear();

        // Rebuild shaders, buffers, and placeholder textures
        this.setupGL();

        // Reload visible textures
        this.needsRender = true;
        this.loadVisibleTextures();
    }

    // ---- GPU SUSPEND / RESUME ----
    // Called by the shell when this iframe is hidden/shown to free GPU memory
    // and prevent context loss from too many simultaneous WebGL contexts.

    suspend() {
        if (this._suspended || this._destroyed) return;
        this._suspended = true;
        const gl = this.gl;
        if (!gl) return;
        // Clear the canvas so the browser's cached frame is blank — prevents
        // a stale-thumbnail flash when the iframe is shown again.
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // Delete all textures to free GPU memory
        this.textures.forEach(function(tex) { gl.deleteTexture(tex.texture || tex); });
        this.textures.clear();
        this.loadingTextures.clear();
        this.loadingHiRes.clear();
        this.failedTextures.clear();
        // Delete buffers and program — trivial GPU cost but keeps context clean
        if (this.positionBuffer) { gl.deleteBuffer(this.positionBuffer); this.positionBuffer = null; }
        if (this.texCoordBuffer) { gl.deleteBuffer(this.texCoordBuffer); this.texCoordBuffer = null; }
        if (this.placeholderTexture) { gl.deleteTexture(this.placeholderTexture); this.placeholderTexture = null; }
        if (this.fallbackTexture && this.fallbackTexture !== this.placeholderTexture) {
            gl.deleteTexture(this.fallbackTexture); this.fallbackTexture = null;
        }
        if (this.program) { gl.deleteProgram(this.program); this.program = null; }
        console.log('[webgl] suspended — GPU resources released');
    }

    resume() {
        if (!this._suspended || this._destroyed) return;
        this._suspended = false;
        if (this._contextLost) return;
        // Rebuild shaders, buffers, and placeholder textures
        this.setupGL();
        this.needsRender = true;
        this.loadVisibleTextures();
        console.log('[webgl] resumed — GPU resources reloaded');
    }

    _setupSuspendListener() {
        window.addEventListener('message', (e) => {
            if (!e.data) return;
            if (e.data.type === 'webgl-suspend') this.suspend();
            else if (e.data.type === 'webgl-resume') this.resume();
        });
    }

    createShader(type, source) {
        const gl = this.gl;
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);

        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            console.error('Shader compile failed:', gl.getShaderInfoLog(shader));
            gl.deleteShader(shader);
            return null;
        }

        return shader;
    }

    createPlaceholderTexture() {
        const gl = this.gl;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);

        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            new Uint8Array(document.documentElement.getAttribute('data-theme') === 'light' ? [230, 230, 230, 255] : [42, 42, 42, 255]));

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        return texture;
    }

    updatePlaceholderTheme() {
        const gl = this.gl;
        if (!gl) return;
        // Update the 1×1 placeholder texture in-place
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        if (this.placeholderTexture) {
            gl.bindTexture(gl.TEXTURE_2D, this.placeholderTexture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
                new Uint8Array(isLight ? [230, 230, 230, 255] : [42, 42, 42, 255]));
        }
        // Rebuild the fallback (icon) texture
        this._loadFallbackTexture();
        this.needsRender = true;
    }

    _loadFallbackTexture() {
        fetchIconPath('Image20Regular').then(pathData => {
            if (!pathData) return;
            const gl = this.gl;
            const size = 256;
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';
            const canvas = document.createElement('canvas');
            canvas.width = size; canvas.height = size;
            const ctx = canvas.getContext('2d');
            if (!ctx) return;
            ctx.fillStyle = isLight ? '#e6e6e6' : '#2b2b2b';
            ctx.fillRect(0, 0, size, size);
            const iconSize = 80;
            const offset = (size - iconSize) / 2;
            const path = new Path2D(pathData);
            ctx.save();
            ctx.translate(offset, offset);
            ctx.scale(iconSize / 20, iconSize / 20);
            ctx.fillStyle = isLight ? '#888' : '#fff';
            ctx.fill(path);
            ctx.restore();

            const texture = gl.createTexture();
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            this.fallbackTexture = texture;
        }).catch(() => {});
    }

    _getPlaceholderTexture(textureKey) {
        return (textureKey && this.failedTextures.has(textureKey)) ? this.fallbackTexture : this.placeholderTexture;
    }

    _entranceAlpha(itemIndex, now) {
        if (this._animLevel === 'off' || !this._entranceStartTime) return 1;
        const stagger = this._animLevel === 'playful' ? 15 : 10;
        const duration = this._animLevel === 'playful' ? 400 : 250;
        const itemStart = this._entranceStartTime + itemIndex * stagger;
        const elapsed = now - itemStart;
        if (elapsed >= duration) return 1;
        if (elapsed <= 0) return 0;
        const t = elapsed / duration;
        return t * (2 - t); // ease-out-quad
    }

    // Returns scaleX for flip animation: 1→0→1 over duration.
    // Returns { scaleX, showReal } or null if no flip needed.
    _flipProgress(textureKey, now) {
        if (this._animLevel === 'off') return null;
        const loadTime = this._textureLoadTime.get(textureKey);
        if (!loadTime) return null;
        const duration = this._animLevel === 'playful' ? 500 : 350;
        const elapsed = now - loadTime;
        if (elapsed >= duration) {
            this._textureLoadTime.delete(textureKey); // done, stop tracking
            return null;
        }
        const t = elapsed / duration;
        if (t < 0.5) {
            // First half: shrink with placeholder
            const ht = t / 0.5; // 0→1
            return { scaleX: 1 - ht, showReal: false };
        } else {
            // Second half: grow with real texture
            const ht = (t - 0.5) / 0.5; // 0→1
            const eased = ht * (2 - ht); // ease-out-quad
            return { scaleX: eased, showReal: true };
        }
    }

    // ---- RENDER LOOP ----

    render() {
        if (this._destroyed) return;
        requestAnimationFrame(() => this.render());

        if (this._contextLost || this._suspended) return;

        // Skip rendering when nothing changed
        if (!this.needsRender) {
            this.frameCount++;
            const now = performance.now();
            if (now - this.lastFpsUpdate > 1000) {
                this.fps = Math.round(this.frameCount * 1000 / (now - this.lastFpsUpdate));
                this.notifyStatus('fps', this.fps);
                this.frameCount = 0;
                this.lastFpsUpdate = now;
            }
            return;
        }

        this._drawFrame();

        // Screenshot capture hook — runs after all GL draw calls, before buffer swap
        if (this._screenshotCallback) {
            const cb = this._screenshotCallback;
            this._screenshotCallback = null;
            cb(this.canvas.toDataURL('image/jpeg', 0.85));
        }
    }

    _drawFrame() {
        this.needsRender = false;

        this.scrollY = this.scrollContainer ? this.scrollContainer.scrollTop : 0;

        const gl = this.gl;
        const dpr = window.devicePixelRatio || 1;

        const isDark = !document.documentElement.hasAttribute('data-theme') || document.documentElement.getAttribute('data-theme') !== 'light';
        if (isDark) {
            const bg = 0.067;  /* #111 — matches --bg-neutral-1-rest */
            gl.clearColor(bg, bg, bg, 1.0);
        } else gl.clearColor(1.0, 1.0, 1.0, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        gl.useProgram(this.program);
        gl.uniform2f(this.resolutionLocation, this.canvas.width, this.canvas.height);
        gl.uniform1i(this.textureLocation, 0);
        gl.uniform1f(this.alphaLocation, 1.0);
        gl.uniform1f(this.radiusLocation, this.cornerRadius * dpr);

        const viewportHeight = this.canvas.height / dpr;
        if (this.layoutMode === 'river') {
            this._renderRiver(gl, dpr, viewportHeight);
        } else {
            this._renderGrid(gl, dpr, viewportHeight);
        }

        this.frameCount++;
        const now = performance.now();
        if (now - this.lastFpsUpdate > 1000) {
            this.fps = Math.round(this.frameCount * 1000 / (now - this.lastFpsUpdate));
            this.notifyStatus('fps', this.fps);
            this.frameCount = 0;
            this.lastFpsUpdate = now;
        }
    }

    _renderGrid(gl, dpr, viewportHeight) {
        const _now = performance.now();
        let _anyAnimating = false;
        const startRow = Math.max(0, Math.floor(Math.max(0, this.scrollY - this.padding) / this.rowHeight) - 1);
        const endRow = Math.ceil(Math.max(0, this.scrollY + viewportHeight - this.padding) / this.rowHeight) + 1;

        const startIndex = startRow * this.itemsPerRow;
        const itemCount = this._unfilteredItems ? this.items.length : (this.total || this.items.length);
        const endIndex = Math.min(itemCount, endRow * this.itemsPerRow);

        // Upload unit quad once per frame
        const scaledSize = this.itemSize * dpr;
        const pf = this._posFloats;
        pf[0] = 0;           pf[1] = 0;
        pf[2] = scaledSize;  pf[3] = 0;
        pf[4] = 0;           pf[5] = scaledSize;
        pf[6] = scaledSize;  pf[7] = scaledSize;

        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, pf);
        gl.enableVertexAttribArray(this.positionLocation);
        gl.vertexAttribPointer(this.positionLocation, 2, gl.FLOAT, false, 0, 0);
        gl.uniform2f(this.sizeLocation, scaledSize, scaledSize);

        for (let i = startIndex; i < endIndex; i++) {
            const item = this.items[i];

            const row = Math.floor(i / this.itemsPerRow);
            const col = i % this.itemsPerRow;

            const x = (this.padding + col * (this.itemSize + this.gap)) * dpr;
            const y = (this.padding + row * this.rowHeight - this.scrollY) * dpr;

            if (y + scaledSize < 0 || y > this.canvas.height) continue;

            // Check for flip animation
            const tKey = item && item.textureKey;
            const flip = tKey ? this._flipProgress(tKey, _now) : null;
            const texData = tKey ? this.textures.get(tKey) : null;

            if (flip) {
                _anyAnimating = true;
                // Compress quad horizontally around center
                const w = scaledSize * flip.scaleX;
                const xOff = x + (scaledSize - w) / 2;
                gl.uniform2f(this.offsetLocation, xOff, y);
                pf[0] = 0; pf[1] = 0; pf[2] = w; pf[3] = 0;
                pf[4] = 0; pf[5] = scaledSize; pf[6] = w; pf[7] = scaledSize;
                gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, pf);
                gl.enableVertexAttribArray(this.positionLocation);
                gl.vertexAttribPointer(this.positionLocation, 2, gl.FLOAT, false, 0, 0);

                if (flip.showReal && texData) {
                    gl.bindTexture(gl.TEXTURE_2D, texData.texture);
                    gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
                    gl.bufferSubData(gl.ARRAY_BUFFER, 0, texData.texCoords);
                } else {
                    gl.bindTexture(gl.TEXTURE_2D, this._getPlaceholderTexture(tKey));
                    gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
                    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._defaultTexCoords);
                }
            } else {
                gl.uniform2f(this.offsetLocation, x, y);
                if (texData) {
                    gl.bindTexture(gl.TEXTURE_2D, texData.texture);
                    gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
                    gl.bufferSubData(gl.ARRAY_BUFFER, 0, texData.texCoords);
                } else {
                    gl.bindTexture(gl.TEXTURE_2D, this._getPlaceholderTexture(tKey));
                    gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
                    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._defaultTexCoords);
                }
            }
            gl.enableVertexAttribArray(this.texCoordLocation);
            gl.vertexAttribPointer(this.texCoordLocation, 2, gl.FLOAT, false, 0, 0);

            const alpha = this._entranceAlpha(i, _now);
            if (alpha < 1) { gl.uniform1f(this.alphaLocation, alpha); _anyAnimating = true; }
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            if (alpha < 1) gl.uniform1f(this.alphaLocation, 1.0);

            // Restore shared quad if we modified it for flip
            if (flip) {
                pf[0] = 0; pf[1] = 0; pf[2] = scaledSize; pf[3] = 0;
                pf[4] = 0; pf[5] = scaledSize; pf[6] = scaledSize; pf[7] = scaledSize;
                gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, pf);
                gl.enableVertexAttribArray(this.positionLocation);
                gl.vertexAttribPointer(this.positionLocation, 2, gl.FLOAT, false, 0, 0);
            }
        }
        if (_anyAnimating) this.needsRender = true;

        this.updateSelectionRing();
        this.renderVideoOverlays(startIndex, endIndex);
        this.renderSelectionOverlays(startIndex, endIndex);
    }

    _renderRiver(gl, dpr, viewportHeight) {
        if (!this._riverRowY.length) return;
        const _now = performance.now();
        let _anyAnimating = false;
        const { startIndex, endIndex } = this._riverVisibleRange(this.scrollY, viewportHeight, 1);
        const pf = this._posFloats;

        for (let i = startIndex; i < endIndex; i++) {
            const r = this._riverLayout[i];
            if (!r) continue;

            const x = r.x * dpr;
            const y = (r.y - this.scrollY) * dpr;
            const w = r.w * dpr;
            const h = r.h * dpr;

            if (y + h < 0 || y > this.canvas.height) continue;

            const item = this.items[i];
            const tKey = item && item.textureKey;
            const flip = tKey ? this._flipProgress(tKey, _now) : null;
            const texData = tKey
                ? (this.textures.get('hr:' + tKey) || this.textures.get(tKey))
                : null;

            let drawW = w;
            let drawX = x;
            if (flip) {
                _anyAnimating = true;
                drawW = w * flip.scaleX;
                drawX = x + (w - drawW) / 2;
            }

            // Per-item quad dimensions
            pf[0] = 0;      pf[1] = 0;
            pf[2] = drawW;  pf[3] = 0;
            pf[4] = 0;      pf[5] = h;
            pf[6] = drawW;  pf[7] = h;
            gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, pf);
            gl.enableVertexAttribArray(this.positionLocation);
            gl.vertexAttribPointer(this.positionLocation, 2, gl.FLOAT, false, 0, 0);

            gl.uniform2f(this.offsetLocation, drawX, y);
            gl.uniform2f(this.sizeLocation, drawW, h);

            if (flip && !flip.showReal) {
                gl.bindTexture(gl.TEXTURE_2D, this._getPlaceholderTexture(tKey));
                gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._defaultTexCoords);
            } else if (texData) {
                gl.bindTexture(gl.TEXTURE_2D, texData.texture);
                // Use full image (no crop) for river mode
                gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._defaultTexCoords);
            } else {
                gl.bindTexture(gl.TEXTURE_2D, this._getPlaceholderTexture(tKey));
                gl.bindBuffer(gl.ARRAY_BUFFER, this.texCoordBuffer);
                gl.bufferSubData(gl.ARRAY_BUFFER, 0, this._defaultTexCoords);
            }
            gl.enableVertexAttribArray(this.texCoordLocation);
            gl.vertexAttribPointer(this.texCoordLocation, 2, gl.FLOAT, false, 0, 0);

            const alpha = this._entranceAlpha(i, _now);
            if (alpha < 1) { gl.uniform1f(this.alphaLocation, alpha); _anyAnimating = true; }
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            if (alpha < 1) gl.uniform1f(this.alphaLocation, 1.0);
        }
        if (_anyAnimating) this.needsRender = true;

        this.updateSelectionRing();
        this.renderVideoOverlays(startIndex, endIndex);
        this.renderSelectionOverlays(startIndex, endIndex);
    }

}
// renderVideoOverlays and renderSelectionOverlays live in webgl2-overlays.js
