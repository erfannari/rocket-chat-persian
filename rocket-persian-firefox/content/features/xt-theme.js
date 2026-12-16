import { EXTENSION_VERSION, STYLE_IDS } from '../../shared/constants.js';
import { bootXtThemeRuntime } from '../xt-theme/js/theme-runtime.js';

const FONTS_CSS = chrome.runtime.getURL('content/xt-theme/css/fonts.css');
const THEME_CSS = chrome.runtime.getURL('content/xt-theme/css/theme.css');

let runtimeBootPromise = null;

/**
 * @param {string} id
 * @param {string} url
 */
function hasCurrentThemeCss(id) {
  const el = document.getElementById(id);
  return Boolean(el?.textContent) && el.dataset.rpXtCssVer === EXTENSION_VERSION;
}

async function injectStyleText(id, url, { force = false } = {}) {
  if (!force && hasCurrentThemeCss(id)) return;
  const versioned = `${url}?v=${encodeURIComponent(EXTENSION_VERSION)}`;
  const css = await fetch(versioned).then((r) => {
    if (!r.ok) throw new Error(`Theme CSS failed: ${url}`);
    return r.text();
  });
  let el = document.getElementById(id);
  if (el) {
    el.textContent = css;
    el.dataset.rpXtCssVer = EXTENSION_VERSION;
    return;
  }
  el = document.createElement('style');
  el.id = id;
  el.dataset.rpXtCssVer = EXTENSION_VERSION;
  el.textContent = css;
  (document.head || document.documentElement).appendChild(el);
}

function removeStyleText(id) {
  document.getElementById(id)?.remove();
}

function ensureXtRuntime() {
  if (!runtimeBootPromise) {
    runtimeBootPromise = Promise.resolve().then(() => {
      bootXtThemeRuntime();
    });
  }
  return runtimeBootPromise;
}

async function repaintFromStorage() {
  await ensureXtRuntime();
  return new Promise((resolve) => {
    if (!globalThis.__xtTheme?.load) {
      resolve();
      return;
    }
    globalThis.__xtTheme.load((raw) => {
      const defaults = globalThis.__xtTheme.defaults || {};
      const merged = { ...defaults, ...raw, enabled: true };
      if (globalThis.__xtTheme.syncPaint) globalThis.__xtTheme.syncPaint(merged);
      else globalThis.__xtTheme.apply(merged);
      resolve();
    });
  });
}

/**
 * @param {Record<string, unknown>} xt
 */
let xtPaintGen = 0;

export async function applyXtThemePatch(xt) {
  const gen = ++xtPaintGen;
  await injectStyleText(STYLE_IDS.xtFonts, FONTS_CSS);
  await injectStyleText(STYLE_IDS.xtTheme, THEME_CSS);
  if (gen !== xtPaintGen) return;
  await ensureXtRuntime();
  if (gen !== xtPaintGen) return;
  const defaults = globalThis.__xtTheme?.defaults || {};
  const merged = { ...defaults, ...xt };
  if (merged.enabled === false) {
    disableXtTheme();
    return;
  }
  if (globalThis.__xtTheme?.syncPaint) globalThis.__xtTheme.syncPaint(merged);
  else if (globalThis.__xtTheme?.apply) globalThis.__xtTheme.apply(merged);
}

/**
 * @returns {Promise<boolean>}
 */
export async function isXtThemeEnabled() {
  const stored = await chrome.storage.local.get(['xt']);
  const xt = stored.xt;
  if (xt == null) return false;
  return xt.enabled !== false;
}

export async function enableXtTheme() {
  await injectStyleText(STYLE_IDS.xtFonts, FONTS_CSS);
  await injectStyleText(STYLE_IDS.xtTheme, THEME_CSS);
  await repaintFromStorage();
}

export function disableXtTheme() {
  removeStyleText(STYLE_IDS.xtFonts);
  removeStyleText(STYLE_IDS.xtTheme);

  if (globalThis.__xtTheme?.apply) {
    globalThis.__xtTheme.apply({ enabled: false });
  } else {
    const html = document.documentElement;
    html.removeAttribute('data-xt-theme');
    html.removeAttribute('data-xt-bubbles');
    html.removeAttribute('data-xt-wall');
    html.removeAttribute('data-xt-density');
    html.removeAttribute('data-xt-clean');
    html.removeAttribute('data-xt-avatars');
    html.removeAttribute('data-xt-editing');
    document.getElementById('xt-fab')?.remove();
  }
}