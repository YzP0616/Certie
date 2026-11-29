// Self-contained MV3 content script injected strictly on Certie /track/* landing pages.
// Uses zero runtime imports so Vite bundles it as a standalone classic script.

(function initCertieTrackingBridge() {
  if (!window.location.pathname.startsWith('/track/')) {
    return;
  }

  window.addEventListener('message', (event) => {
    if (event.source !== window || event.origin !== window.location.origin) {
      return;
    }

    const msg = event.data as { source?: string; type?: string; payload?: unknown } | null;
    if (!msg || msg.source !== 'certie-dashboard') {
      return;
    }

    if (msg.type === 'CERTIE_PING') {
      chrome.runtime.sendMessage({ type: 'CERTIE_PING' }, (response) => {
        if (chrome.runtime.lastError || !response?.ok) {
          return;
        }
        window.postMessage(
          {
            source: 'certie-extension',
            type: 'CERTIE_PONG',
            installed: true,
            version: response.version ?? '2.0.0',
          },
          window.location.origin
        );
      });
      return;
    }

    if (msg.type === 'CERTIE_START_MONITORED_SESSION') {
      chrome.runtime.sendMessage(
        {
          type: 'CERTIE_START_FROM_TRACKING',
          payload: msg.payload,
        },
        (response) => {
          const errMsg = chrome.runtime.lastError?.message;
          window.postMessage(
            {
              source: 'certie-extension',
              type: 'CERTIE_SESSION_STARTED',
              ok: Boolean(!errMsg && response?.ok),
              error: errMsg || response?.error,
            },
            window.location.origin
          );
        }
      );
    }
  });
})();
