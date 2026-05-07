// Copyright (c) Microsoft Corporation.
/**
 * strings.js
 *
 * Loads localized OD4 shell strings from a static per-locale JSON file and
 * exposes window.Od4Strings = { load, t }.
 *
 * Locale resolution order:
 *   1. window._webView2Context.userLocale  (user account locale, injected by C++ host)
 *   2. navigator.language                  (OS/browser locale, fallback when not signed in)
 *   3. "en-US"                             (final fallback)
 *
 * Fetches /static/strings/{locale}.json, then tries the base language (e.g. fr-CA -> fr),
 * then falls back to en-US. Falls back gracefully to the key name when strings have not
 * yet loaded or when running outside the OD4 WebView2 host.
 *
 * t(key, options) supports simple {{variable}} interpolation via options object.
 * i18next is not required.
 */
(function () {
    'use strict';

    var _loadPromise = null;
    var _strings = {};

    function _resolveLocale() {
        var ctx = (typeof window._webView2Context !== 'undefined') ? window._webView2Context : null;
        return (ctx && ctx.userLocale) || navigator.language || 'en-US';
    }

    function _fetchJson(locale) {
        return fetch('/static/strings/' + locale + '.json')
            .then(function (r) { return r.ok ? r.json() : null; })
            .catch(function () { return null; });
    }

    function _fetchWithFallback(locale) {
        return _fetchJson(locale).then(function (data) {
            if (data) return data;
            // Try base language tag (e.g. fr-CA -> fr).
            var base = locale.split('-')[0];
            if (base !== locale) {
                return _fetchJson(base).then(function (d) { return d || null; });
            }
            return null;
        }).then(function (data) {
            if (data) return data;
            // Final fallback to English.
            if (locale !== 'en-US' && locale.split('-')[0] !== 'en') {
                return _fetchJson('en-US').then(function (d) { return d || {}; });
            }
            return {};
        });
    }

    /**
     * Fetch the locale-appropriate strings file and cache the result.
     * Safe to call multiple times — returns the same promise on subsequent calls.
     * @returns {Promise<void>}
     */
    function load() {
        if (_loadPromise) return _loadPromise;
        _loadPromise = _fetchWithFallback(_resolveLocale())
            .then(function (data) { _strings = data || {}; });
        return _loadPromise;
    }

    /**
     * Look up a localized string with optional {{variable}} interpolation.
     * Returns the key if strings have not yet loaded or the key is not found.
     * @param {string} key
     * @param {object} [options] - interpolation variables, e.g. { count: 3 }
     * @returns {string}
     */
    function t(key, options) {
        var value = _strings[key];
        if (value === undefined) {
            return (options && options.defaultValue !== undefined) ? options.defaultValue : key;
        }
        if (options) {
            value = value.replace(/\{\{(\w+)\}\}/g, function (_, name) {
                return Object.prototype.hasOwnProperty.call(options, name) ? options[name] : '{{' + name + '}}';
            });
        }
        return value;
    }

    /**
     * Return the text direction ('ltr' or 'rtl') for a BCP 47 locale tag.
     * If locale is omitted, resolves it the same way load() does
     * (_webView2Context.userLocale → navigator.language → 'en-US').
     * Uses Intl.Locale.getTextInfo() where available (Node 18+ / modern browsers),
     * falling back to a known RTL primary-language list for older environments.
     * Safe to call before load() resolves.
     * @param {string} [locale] - BCP 47 locale tag (e.g. 'ar-SA', 'en-US'); defaults to resolved locale
     * @returns {'ltr'|'rtl'}
     */
    function dir(locale) {
        var tag = locale || _resolveLocale();
        try {
            var l = new Intl.Locale(tag);
            if (l.getTextInfo) return l.getTextInfo().direction;
        } catch (e) {}
        // Fallback: known RTL primary language subtags (covers Windows-supported RTL locales).
        return /^(ar|he|fa|ur|dv|sd|ug|ps|yi)\b/i.test(tag) ? 'rtl' : 'ltr';
    }

    window.Od4Strings = { load: load, t: t, dir: dir };
}());
