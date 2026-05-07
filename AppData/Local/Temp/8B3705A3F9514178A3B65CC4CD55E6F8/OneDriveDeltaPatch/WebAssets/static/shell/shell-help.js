// Copyright (c) Microsoft Corporation.
// ─── Shell Help Pane (L3) ──────────────────────────────────────────
// In-app help pane using the Marvel Help iframe (support.office.com).
// Lazy-loads the iframe on first open. Handles postMessage communication
// with the Marvel Help service for custom link data and navigation.

// eslint-disable-next-line no-unused-vars -- entry point called from shell-od4-init.js
function initHelp() {
    var overlay = document.getElementById('od4HelpOverlay');
    var body = document.getElementById('od4HelpBody');
    if (!overlay || !body) return { openHelp: function() {}, closeHelp: function() {} };

    var iframe = null;
    var iframeLoaded = false;

    // ─── Help link data (matches old OD4 / odsp-web contract) ──────
    var HELP_LINK_DATA = {
        LegalLink: { text: 'Legal', url: 'https://go.microsoft.com/fwlink/?linkid=866263', target: '_blank' },
        PrivacyLink: { text: 'Privacy & Cookies', url: 'https://go.microsoft.com/fwlink/?linkid=521839', target: '_blank' },
        PrivacyChoicesLink: { text: 'Your Privacy Choices', url: 'https://account.microsoft.com/privacy/ad-settings', target: '_blank' },
        CustomWorkloadLinks: [
            { text: 'Windows data settings', url: 'ms-settings:privacy-feedback', target: '_blank' },
            { text: 'Contact Support', url: 'https://go.microsoft.com/fwlink/?linkid=2131409', target: '_blank' },
            { text: 'Report a Concern', url: 'https://go.microsoft.com/fwlink/?linkid=2131312', target: '_blank' }
        ]
    };

    // ─── Build iframe URL ──────────────────────────────────────────
    function buildHelpUrl() {
        var isDark = !document.documentElement.hasAttribute('data-theme') ||
            document.documentElement.getAttribute('data-theme') !== 'light';
        var locale = navigator.language || 'en-US';

        var context = JSON.stringify({
            ThemeId: isDark ? 4 : 6,
            IsConsumer: true,
            IsWebShell: true,
            FlightRing: 'WorldWide'
        });

        var params = new URLSearchParams();
        params.set('NS', 'ONEDRIVE');
        params.set('Context', context);
        params.set('Locale', locale);
        params.set('ShowNav', 'true');
        params.set('Version', '16');
        params.set('omkt', locale);
        params.set('feedback', '0');
        params.set('moveSupportCard', '0');

        return 'https://support.office.com/client/results?' + params.toString();
    }

    // ─── postMessage handler ───────────────────────────────────────
    function onMessage(e) {
        if (!iframe) return;
        var data = e.data;
        if (typeof data === 'string') {
            try { data = JSON.parse(data); } catch (_) { return; }
        }
        if (!data || typeof data !== 'object') return;

        if (data.MessageId === 'SocHelpResults') {
            // Marvel Help iframe is ready — send custom link data
            iframe.contentWindow.postMessage(JSON.stringify({
                MessageId: 'CustomLinkData',
                MessageData: HELP_LINK_DATA
            }), '*');
        } else if (data.MessageId === 'SocEscKey') {
            closeHelp();
        } else if (data.MessageId === 'LinkClicked' && data.MessageData && data.MessageData.url) {
            window.open(data.MessageData.url, '_blank');
        }
    }

    // ─── Open / close ──────────────────────────────────────────────
    function openHelp() {
        // Lazy-load iframe on first open
        if (!iframeLoaded) {
            iframe = document.createElement('iframe');
            iframe.name = 'helpPaneFullFrame';
            iframe.title = 'Help';
            iframe.src = buildHelpUrl();
            iframe.allowFullscreen = true;
            iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox');
            body.appendChild(iframe);
            iframeLoaded = true;
            window.addEventListener('message', onMessage);
        }
        overlay.classList.add('open');
    }

    function closeHelp() {
        overlay.classList.remove('open');
    }

    return { openHelp: openHelp, closeHelp: closeHelp };
}
