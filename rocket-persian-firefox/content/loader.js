/**
 * Classic-script bootstrap (no top-level import). Retries bundle load after extension reload.
 */
(function rocketPersianLoaderBootstrap() {
  const PING = 'ROCKET_PERSIAN_PING';
  const PONG = 'ROCKET_PERSIAN_PONG';
  const INDEX_MODULE = () => chrome.runtime.getURL('content/index.js');

  /** @type {Promise<void> | null} */
  let importPromise = null;

  function contextOk() {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  }

  function syncBootstrapGeneration() {
    try {
      const id = chrome.runtime?.id;
      if (!id) return false;
      const runtimeChanged = globalThis.__rocketPersianRuntimeId !== id;
      const wasInvalid = Boolean(globalThis.__rocketPersianContextInvalid);
      if (runtimeChanged || wasInvalid) {
        globalThis.__rocketPersianRuntimeId = id;
        globalThis.__rocketPersianContextInvalid = false;
        globalThis.__rocketPersianLoaderAttached = false;
        globalThis.__rocketPersianMessageBridge = false;
        globalThis.__rocketPersianRootObserverStarted = false;
        globalThis.__rocketPersianReady = false;
        importPromise = null;
      }
      return true;
    } catch {
      return false;
    }
  }

  function attachPingListener() {
    if (globalThis.__rocketPersianLoaderAttached) return;
    globalThis.__rocketPersianLoaderAttached = true;

    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      try {
        if (!contextOk()) return false;
        if (message?.type !== PING) return false;
        if (!globalThis.__rocketPersianReady) {
          loadBundle();
        }
        sendResponse({
          type: PONG,
          initialized: Boolean(globalThis.__rocketPersianReady),
          attached: true,
        });
        return true;
      } catch {
        return false;
      }
    });
  }

  function loadBundle() {
    if (!contextOk()) return null;
    if (globalThis.__rocketPersianReady) return null;
    if (importPromise) return importPromise;

    importPromise = import(INDEX_MODULE())
      .then((mod) => {
        importPromise = null;
        if (typeof mod.rehydrateRocketPersian === 'function') {
          mod.rehydrateRocketPersian();
        }
      })
      .catch((err) => {
        importPromise = null;
        const msg =
          err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
        if (msg.includes('Extension context invalidated')) return;
        console.error('[Rocket Persian] failed to load content bundle', err);
      });

    return importPromise;
  }

  if (!syncBootstrapGeneration()) return;
  attachPingListener();
  loadBundle();
})();