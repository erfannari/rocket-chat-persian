/**
 * After chrome://extensions Reload, old content scripts lose `chrome.runtime` but may keep running.
 */

export function isExtensionContextValid() {
  try {
    return Boolean(chrome?.runtime?.id);
  } catch {
    return false;
  }
}

/**
 * @param {unknown} err
 */
export function isExtensionContextInvalidatedError(err) {
  const message = err && typeof err === 'object' && 'message' in err ? String(err.message) : String(err);
  const lower = message.toLowerCase();
  return (
    lower.includes('extension context invalidated') ||
    lower.includes('receiving end does not exist') ||
    lower.includes('message port closed') ||
    lower.includes('could not establish connection')
  );
}

/** @returns {boolean} true only the first time we handle invalidation in this page world */
export function markExtensionInvalidated() {
  if (globalThis.__rocketPersianContextInvalid) return false;
  globalThis.__rocketPersianContextInvalid = true;
  globalThis.__rocketPersianReady = false;
  return true;
}

export function getExtensionRuntimeId() {
  try {
    return chrome?.runtime?.id ?? null;
  } catch {
    return null;
  }
}

/**
 * After extension reload (or a failed import), allow loader/index to bootstrap again.
 * @returns {boolean} false when `chrome.runtime` is unavailable
 */
export function syncBootstrapGeneration() {
  const id = getExtensionRuntimeId();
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
  }

  return true;
}