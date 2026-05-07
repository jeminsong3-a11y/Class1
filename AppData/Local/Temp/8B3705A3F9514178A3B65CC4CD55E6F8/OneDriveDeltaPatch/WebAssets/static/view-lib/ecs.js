// Copyright (c) Microsoft Corporation.
// ─── ViewLib.ECS — ECS ramp, setting, and killswitch queries ─────────
// Synchronous client for checking ECS flighting and URS killswitches from views.
// Values are injected at boot time into window._webView2Context.ecsConfig by the
// C++ host (AbstractNativeHostWindow::UpdateWebView2Context), so all checks are
// synchronous reads — no fetch calls or promises.

window.ViewLib = window.ViewLib || {};

(function() {
    function _getConfig() {
        return (window._webView2Context && window._webView2Context.ecsConfig) || {};
    }

    /**
     * Check if an ECS ramp is enabled.
     * @param {number} rampId - The ECS ramp ID.
     * @returns {boolean}
     */
    function isRampEnabled(rampId) {
        var config = _getConfig();
        var ramps = config.ramps || {};
        return !!ramps[rampId];
    }

    /**
     * Get an ECS setting as a string.
     * @param {number} settingId - The ECS setting ID.
     * @returns {string}
     */
    function getSettingString(settingId) {
        var config = _getConfig();
        var settings = config.settings || {};
        return settings[settingId] || '';
    }

    /**
     * Get an ECS setting as an integer.
     * @param {number} settingId - The ECS setting ID.
     * @param {number} [defaultValue=0] - Default if not found or not a number.
     * @returns {number}
     */
    function getSettingInt(settingId, defaultValue) {
        var val = getSettingString(settingId);
        var n = parseInt(val, 10);
        return isNaN(n) ? (defaultValue !== undefined ? defaultValue : 0) : n;
    }

    /**
     * Check if a URS killswitch is safe (not killed).
     * The killswitches object contains killed IDs (present = killed).
     * @param {number} killswitchId - The URS killswitch ID.
     * @returns {boolean} true = safe, false = killed.
     */
    function isKillswitchSafe(killswitchId) {
        var config = _getConfig();
        var killswitches = config.killswitches || {};
        return !killswitches[killswitchId];
    }

    /**
     * Batch-read multiple ramps, settings, and killswitches.
     * @param {{ramps?: number[], settings?: number[], killswitches?: number[]}} query
     * @returns {{ramps: Object<string, boolean>, settings: Object<string, string>, killswitches: Object<string, boolean>}}
     */
    function getBatch(query) {
        var config = _getConfig();
        var result = { ramps: {}, settings: {}, killswitches: {} };
        var i, id;

        if (query.ramps) {
            var ramps = config.ramps || {};
            for (i = 0; i < query.ramps.length; i++) {
                id = query.ramps[i];
                result.ramps[id] = !!ramps[id];
            }
        }
        if (query.settings) {
            var settings = config.settings || {};
            for (i = 0; i < query.settings.length; i++) {
                id = query.settings[i];
                result.settings[id] = settings[id] || '';
            }
        }
        if (query.killswitches) {
            var killswitches = config.killswitches || {};
            for (i = 0; i < query.killswitches.length; i++) {
                id = query.killswitches[i];
                result.killswitches[id] = !killswitches[id];
            }
        }

        return result;
    }

    window.ViewLib.ECS = {
        isRampEnabled: isRampEnabled,
        getSettingString: getSettingString,
        getSettingInt: getSettingInt,
        isKillswitchSafe: isKillswitchSafe,
        getBatch: getBatch
    };
})();
