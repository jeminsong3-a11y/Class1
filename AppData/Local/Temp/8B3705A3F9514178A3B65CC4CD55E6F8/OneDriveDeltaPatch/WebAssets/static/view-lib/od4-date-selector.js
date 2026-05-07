// Copyright (c) Microsoft Corporation.
// ─── Date selector (jump-to, not filter) ────────────────
// L4 shell module: month/year picker for the OD4 gallery heading.
// Extracted from shell-od4-init.js for file-size compliance.
// Must be loaded after shell-od4-init.js (uses `shell` global).

/* global shell */
(function() {
    var pill = document.getElementById('od4DateRange'), dropdown = document.getElementById('od4DateDropdown');
    var yearLabel = document.getElementById('od4DateYearLabel'), monthGrid = document.getElementById('od4DateMonthGrid');
    var pillText = document.getElementById('od4DateRangeText');
    var prevBtn = document.getElementById('od4DateYearPrev'), nextBtn = document.getElementById('od4DateYearNext');
    if (!pill || !dropdown || !prevBtn || !nextBtn) return;

    var isRTL = document.documentElement.dir === 'rtl';

    var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    var FULL_MONTHS = ['January','February','March','April','May','June',
                       'July','August','September','October','November','December'];
    var currentYear = new Date().getFullYear(), selectedMonth = null;
    var minDate = null, maxDate = null;
    var yearSelectorMode = false, yearPageStart = null, YEARS_PER_PAGE = 12;
    var dataSet = null;

    function processYearCounts(years) {
        var earliest = null, latest = null;
        dataSet = {};
        for (var i = 0; i < years.length; i++) {
            var ms = years[i].months || [];
            for (var j = 0; j < ms.length; j++) {
                var val = years[i].year * 12 + ms[j].month;
                dataSet[val] = true;
                if (earliest === null || val < earliest) earliest = val;
                if (latest === null || val > latest) latest = val;
            }
        }
        if (earliest !== null) {
            minDate = { year: Math.floor((earliest - 1) / 12), month: ((earliest - 1) % 12) };
            maxDate = { year: Math.floor((latest - 1) / 12), month: ((latest - 1) % 12) };
            currentYear = maxDate.year;
        } else {
            minDate = null;
            maxDate = null;
        }
        updatePillText(); renderMonthGrid();
    }
    // Expose whether year-counts have been received — used by view-date-range handler
    // to avoid updating the pill during the transitional period after filter clear.
    window._od4DateSelectorHasCounts = function() { return minDate !== null; };
    window.addEventListener('message', function(e) {
        if (e.data && e.data.type === 'year-counts' && e.data.years) {
            processYearCounts(e.data.years);
        }
    });

    function isMonthInRange(year, month) {
        if (!dataSet) return false;
        // months in data are 1-indexed, so key = year*12 + (month+1)
        return dataSet[year * 12 + (month + 1)] === true;
    }
    function isYearInRange(year) {
        if (!dataSet) return false;
        for (var m = 1; m <= 12; m++) {
            if (dataSet[year * 12 + m] === true) return true;
        }
        return false;
    }

    function applySlide(slideDir) {
        if (!slideDir) return;
        monthGrid.classList.remove('slide-left', 'slide-right');
        void monthGrid.offsetWidth;
        monthGrid.classList.add(slideDir === 'left' ? 'slide-left' : 'slide-right');
    }

    function updateChevronState() {
        if (!minDate || !maxDate) {
            prevBtn.disabled = true;
            nextBtn.disabled = true;
            return;
        }
        if (yearSelectorMode) {
            var calYear = new Date().getFullYear();
            var canGoEarlier = yearPageStart !== null && (yearPageStart - YEARS_PER_PAGE) >= minDate.year;
            var ns = yearPageStart !== null ? yearPageStart + YEARS_PER_PAGE : 0;
            if (ns > calYear) ns = calYear;
            var canGoLater = yearPageStart !== null && ns > yearPageStart;
            prevBtn.disabled = !canGoEarlier;
            nextBtn.disabled = !canGoLater;
        } else {
            prevBtn.disabled = currentYear <= minDate.year;
            nextBtn.disabled = currentYear >= new Date().getFullYear();
        }
    }

    function renderYearGrid(slideDir) {
        monthGrid.innerHTML = '';
        applySlide(slideDir);
        if (!minDate || !maxDate) return;
        if (yearPageStart === null) yearPageStart = maxDate.year;
        // Always render exactly 12 cells
        var displayEnd = yearPageStart - YEARS_PER_PAGE + 1;
        yearLabel.textContent = yearPageStart === displayEnd ? String(yearPageStart) : yearPageStart + ' - ' + displayEnd;
        for (var y = yearPageStart; y >= displayEnd; y--) {
            var cell = document.createElement('button');
            cell.className = 'od4-date-year-cell';
            cell.textContent = y;
            if (y === currentYear) cell.classList.add('selected');
            var hasData = isYearInRange(y);
            if (!hasData) cell.classList.add('no-data');
            (function(yr, enabled) {
                cell.addEventListener('click', function(e) {
                    e.stopPropagation();
                    if (!enabled) return;
                    currentYear = yr; yearSelectorMode = false; yearPageStart = null;
                    renderMonthGrid();
                });
            })(y, hasData);
            monthGrid.appendChild(cell);
        }
        updateChevronState();
    }

    function renderMonthGrid(slideDir) {
        if (yearSelectorMode) { renderYearGrid(slideDir); return; }
        monthGrid.innerHTML = '';
        yearLabel.textContent = currentYear;
        applySlide(slideDir);
        for (var m = 0; m < 12; m++) {
            var cell = document.createElement('button');
            cell.className = 'od4-date-month-cell';
            cell.textContent = MONTHS[m];
            cell.dataset.month = m;
            var inRange = isMonthInRange(currentYear, m);
            if (!inRange) cell.classList.add('no-data');
            if (selectedMonth && selectedMonth.year === currentYear && selectedMonth.month === m) cell.classList.add('selected');
            (function(year, month, enabled) {
                cell.addEventListener('click', function() { if (enabled) jumpToMonth(year, month); });
            })(currentYear, m, inRange);
            monthGrid.appendChild(cell);
        }
        updateChevronState();
    }

    function jumpToMonth(year, month) {
        selectedMonth = { year: year, month: month };
        dropdown.classList.remove('open');
        updatePillText(); renderMonthGrid();
        if (typeof shell !== 'undefined') {
            // Running in shell — forward to active iframe
            var iframe = shell.getActiveIframe();
            if (iframe) {
                try { iframe.contentWindow.postMessage({ type: 'jump-to-date', year: year, month: month + 1 }, '*'); } catch (e) {}
            }
        } else {
            // Running inside a view iframe (e.g. sources) — dispatch on own window
            window.postMessage({ type: 'jump-to-date', year: year, month: month + 1 }, '*');
        }
    }

    function updatePillText() {
        if (!minDate || !maxDate) { pillText.textContent = 'All dates'; return; }
        if (minDate.year === maxDate.year && minDate.month === maxDate.month) {
            pillText.textContent = FULL_MONTHS[minDate.month] + ' ' + minDate.year;
        } else {
            pillText.textContent = FULL_MONTHS[maxDate.month] + ' ' + maxDate.year + ' - ' + FULL_MONTHS[minDate.month] + ' ' + minDate.year;
        }
    }

    pill.addEventListener('click', function(e) {
        e.stopPropagation();
        var wasOpen = dropdown.classList.contains('open');
        dropdown.classList.toggle('open');
        if (!wasOpen) renderMonthGrid();
    });
    yearLabel.addEventListener('click', function(e) {
        e.stopPropagation();
        if (!yearSelectorMode) { yearSelectorMode = true; renderMonthGrid(); }
    });
    prevBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        if (yearSelectorMode) {
            if (minDate && yearPageStart !== null) {
                var ns = yearPageStart - YEARS_PER_PAGE;
                if (ns >= minDate.year) { yearPageStart = ns; renderMonthGrid('left'); }
            }
            return;
        }
        if (minDate && currentYear > minDate.year) {
            currentYear--; renderMonthGrid('left');
        }
    });
    nextBtn.addEventListener('click', function(e) {
        e.stopPropagation();
        if (yearSelectorMode) {
            if (maxDate && yearPageStart !== null) {
                var ns = yearPageStart + YEARS_PER_PAGE;
                var calYear = new Date().getFullYear();
                if (ns > calYear) ns = calYear;
                if (ns > yearPageStart) { yearPageStart = ns; renderMonthGrid('right'); }
            }
            return;
        }
        var calYear = new Date().getFullYear();
        if (currentYear < calYear) {
            currentYear++; renderMonthGrid('right');
        }
    });
    document.addEventListener('click', function(e) {
        if (!pill.contains(e.target) && !dropdown.contains(e.target)) dropdown.classList.remove('open');
    });
    document.addEventListener('keydown', function(e) { if (e.key === 'Escape') dropdown.classList.remove('open'); });
    new MutationObserver(function() {
        pill.classList.toggle('selected', dropdown.classList.contains('open'));
    }).observe(dropdown, { attributes: true, attributeFilter: ['class'] });
})();
