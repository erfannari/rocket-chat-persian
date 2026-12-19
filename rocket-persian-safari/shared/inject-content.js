import { MESSAGE_TYPES } from './constants.js';

export const LOADER_FILE = 'content/loader.js';
const SCRIPT_ID_PREFIX = 'rocket-persian-';

/**
 * @param {string} origin
 */
export function scriptIdForOrigin(origin) {
  return `${SCRIPT_ID_PREFIX}${origin.replace(/[^a-zA-Z0-9]/g, '_')}`;
}

/**
 * Drop registrations from older builds (`type: 'module'`, `content/index.js`, etc.).
 */
export async function unregisterRocketPersianContentScripts() {
  try {
    const registered = await chrome.scripting.getRegisteredContentScripts();
    const ids = registered.filter((s) => s.id.startsWith(SCRIPT_ID_PREFIX)).map((s) => s.id);
    if (ids.length) {
      await chrome.scripting.unregisterContentScripts({ ids });
    }
  } catch (err) {
    console.warn('[Rocket Persian] unregisterContentScripts:', err);
  }
}

function isDesiredRegistration(entry) {
  return (
    entry?.js?.length === 1 &&
    entry.js[0] === LOADER_FILE &&
    entry.runAt === 'document_idle'
  );
}

/**
 * Best-effort persistent registration. Never passes `type` (unsupported on many Chrome builds).
 * Failure is OK — {@link injectLoader} runs from popup / service worker.
 * @param {string} origin
 */
export async function registerSiteModule(origin) {
  const id = scriptIdForOrigin(origin);
  const matches = [`${origin}/*`];

  let registered = [];
  try {
    registered = await chrome.scripting.getRegisteredContentScripts();
  } catch {
    return false;
  }

  const existing = registered.find((s) => s.id === id);
  if (isDesiredRegistration(existing)) {
    return true;
  }

  try {
    if (existing) {
      await chrome.scripting.unregisterContentScripts({ ids: [id] });
    }
  } catch (err) {
    console.warn('[Rocket Persian] unregister before register:', err);
  }

  const script = {
    id,
    matches,
    js: [LOADER_FILE],
    runAt: 'document_idle',
  };

  try {
    await chrome.scripting.registerContentScripts([script]);
    return true;
  } catch (err) {
    console.warn('[Rocket Persian] registerContentScripts:', err);
    return false;
  }
}

/**
 * @param {number} tabId
 */
export async function injectLoader(tabId) {
  await chrome.scripting.executeScript({
    target: { tabId },
    files: [LOADER_FILE],
  });
}

/**
 * @param {number} tabId
 */
export async function pingTab(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { type: MESSAGE_TYPES.PING });
  } catch {
    return null;
  }
}

/**
 * @param {number} tabId
 * @param {string} origin
 */
export async function isExtensionActiveInTab(tabId) {
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => document.documentElement.hasAttribute('data-rp-midnight'),
    });
    return Boolean(result?.result);
  } catch {
    return false;
  }
}

/**
 * @param {unknown} pong
 */
function isPongReady(pong) {
  return pong?.type === MESSAGE_TYPES.PONG && Boolean(pong.initialized);
}

/**
 * @param {unknown} pong
 */
function isPongAttached(pong) {
  return pong?.type === MESSAGE_TYPES.PONG && Boolean(pong.attached);
}

/**
 * Fast check for popup UI — does not block on full bootstrap like {@link ensureTabReady}.
 * @returns {Promise<{ attached: boolean, ready: boolean }>}
 */
export async function probeTabConnection(tabId, origin) {
  const empty = { attached: false, ready: false };
  if (!tabId || !origin) return empty;

  let pong = await pingTab(tabId);
  if (isPongReady(pong) || isPongAttached(pong)) {
    return { attached: true, ready: isPongReady(pong) };
  }

  await registerSiteModule(origin);

  pong = await pingTab(tabId);
  if (isPongReady(pong) || isPongAttached(pong)) {
    return { attached: true, ready: isPongReady(pong) };
  }

  try {
    await injectLoader(tabId);
  } catch {
    return empty;
  }

  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 100 + i * 80));
    pong = await pingTab(tabId);
    if (isPongReady(pong) || isPongAttached(pong)) {
      return { attached: true, ready: isPongReady(pong) };
    }
  }

  return { attached: isPongAttached(pong), ready: isPongReady(pong) };
}

export async function ensureTabReady(tabId, origin) {
  let pong = await pingTab(tabId);
  if (isPongReady(pong)) return true;
  if (await isExtensionActiveInTab(tabId)) return true;

  await registerSiteModule(origin);

  pong = await pingTab(tabId);
  if (isPongReady(pong)) return true;
  if (await isExtensionActiveInTab(tabId)) return true;

  try {
    await injectLoader(tabId);
  } catch {
    return false;
  }

  for (let attempt = 0; attempt < 24; attempt++) {
    await new Promise((r) => setTimeout(r, 50 + attempt * 50));
    pong = await pingTab(tabId);
    if (isPongReady(pong)) return true;
    if (await isExtensionActiveInTab(tabId)) return true;
    if (isPongAttached(pong) && attempt >= 8) {
      await injectLoader(tabId).catch(() => {});
    }
  }

  return (await isExtensionActiveInTab(tabId)) || isPongReady(await pingTab(tabId));
}