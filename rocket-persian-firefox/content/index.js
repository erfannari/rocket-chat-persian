import { MESSAGE_TYPES } from '../shared/constants.js';
import {
  isExtensionContextInvalidatedError,
  isExtensionContextValid,
  markExtensionInvalidated,
  syncBootstrapGeneration,
} from '../shared/extension-context.js';
import { detectRocketChat } from './adapters/rocket-chat-selectors.js';
import { bootstrapContent, teardownContent } from './feature-manager.js';

function attachMessageBridge() {
  if (globalThis.__rocketPersianMessageBridge) return;
  globalThis.__rocketPersianMessageBridge = true;
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    try {
      if (!isExtensionContextValid()) return false;
      if (message?.type === MESSAGE_TYPES.PING) {
        sendResponse({
          type: MESSAGE_TYPES.PONG,
          initialized: Boolean(globalThis.__rocketPersianReady),
          attached: true,
        });
        return true;
      }
    } catch {
      return false;
    }
    return false;
  });
}

syncBootstrapGeneration();
attachMessageBridge();

/** Called on every loader executeScript / dynamic import (including after extension reload). */
export function rehydrateRocketPersian() {
  syncBootstrapGeneration();
  attachMessageBridge();
  tryBootstrap();
}

let hydrateTimer = null;
/** @type {MutationObserver | null} */
let rootObserver = null;

function shutdownAfterInvalidation() {
  if (!markExtensionInvalidated()) return;
  if (hydrateTimer) {
    clearTimeout(hydrateTimer);
    hydrateTimer = null;
  }
  if (rootObserver) {
    rootObserver.disconnect();
    rootObserver = null;
  }
  window.removeEventListener('pageshow', tryBootstrap);
  try {
    teardownContent();
  } catch {
    // context already dead
  }
  globalThis.__rocketPersianReady = false;
  console.info('[Rocket Persian] افزونه Reload شد — لطفاً این تب Rocket.Chat را یک‌بار رفرش کنید.');
}

function tryBootstrap() {
  if (!isExtensionContextValid()) {
    shutdownAfterInvalidation();
    return;
  }
  if (!detectRocketChat()) return;
  bootstrapContent().catch((err) => {
    if (isExtensionContextInvalidatedError(err)) {
      shutdownAfterInvalidation();
      return;
    }
    const detail =
      err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
    console.error(
      '[Rocket Persian] خطا در راه‌اندازی افزونه:',
      detail,
      err,
      '\n→ یک‌بار صفحه را رفرش کنید (F5). اگر ادامه داشت، در chrome://extensions افزونه را Reload کنید و دوباره رفرش کنید.',
    );
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', tryBootstrap, { once: true });
} else {
  tryBootstrap();
}

if (isExtensionContextValid() && !globalThis.__rocketPersianRootObserverStarted) {
  globalThis.__rocketPersianRootObserverStarted = true;
  rootObserver = new MutationObserver(() => {
    if (!isExtensionContextValid()) {
      shutdownAfterInvalidation();
      return;
    }
    if (!detectRocketChat()) return;
    if (hydrateTimer) clearTimeout(hydrateTimer);
    hydrateTimer = setTimeout(() => {
      hydrateTimer = null;
      tryBootstrap();
    }, 250);
  });
  if (document.documentElement instanceof Node) {
    rootObserver.observe(document.documentElement, { childList: true, subtree: true });
  }
  window.addEventListener('pageshow', tryBootstrap);
  window.addEventListener('popstate', tryBootstrap);
}