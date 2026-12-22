import { EXTENSION_VERSION, STYLE_IDS } from '../../shared/constants.js';
import { normalizeDesignStyle } from '../../shared/design-styles.js';
import { loadXtFromChromeStorage } from '../../shared/xt-storage.js';
import { bootXtThemeRuntime } from '../xt-theme/js/theme-runtime.js';
import { syncLiquidGlassChrome, teardownLiquidGlassChrome } from './liquid-glass-runtime.js';
import { refreshChatWallFromState, unmountChatWall } from './chat-wall.js';

const FONTS_CSS = chrome.runtime.getURL('content/xt-theme/css/fonts.css');
const THEME_CSS = chrome.runtime.getURL('content/xt-theme/css/theme.css');
const DESIGN_CSS = chrome.runtime.getURL('content/xt-theme/css/design-liquid-glass.css');

let runtimeBootPromise = null;

function hasCurrentThemeCss(id) {
  const el = document.getElementById(id);
  return Boolean(el?.textContent) && el.dataset.rpXtCssVer === EXTENSION_VERSION;
}

async function fetchCssText(url) {
  const versioned = `${url}?v=${encodeURIComponent(EXTENSION_VERSION)}`;
  const res = await fetch(versioned);
  if (!res.ok) throw new Error(`Theme CSS failed: ${url}`);
  return res.text();
}

/** Theme + design-style sheets ship as one injected block so glass rules always load with theme.css. */
async function injectXtThemeBundle({ force = false } = {}) {
  if (!force && hasCurrentThemeCss(STYLE_IDS.xtTheme)) return;
  const [themeCss, designCss] = await Promise.all([fetchCssText(THEME_CSS), fetchCssText(DESIGN_CSS)]);
  const css = `${themeCss}\n/* --- xt-design-liquid-glass --- */\n${designCss}`;

  let el = document.getElementById(STYLE_IDS.xtTheme);
  if (el) {
    el.textContent = css;
    el.dataset.rpXtCssVer = EXTENSION_VERSION;
    return;
  }
  el = document.createElement('style');
  el.id = STYLE_IDS.xtTheme;
  el.dataset.rpXtCssVer = EXTENSION_VERSION;
  el.textContent = css;
  (document.head || document.documentElement).appendChild(el);
}

async function injectStyleText(id, url, { force = false } = {}) {
  if (!force && hasCurrentThemeCss(id)) return;
  const css = await fetchCssText(url);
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

/**
 * @param {Record<string, unknown>} defaults
 * @param {Record<string, unknown>} stored
 */
function mergeXtState(defaults, stored) {
  return {
    ...defaults,
    ...stored,
    designStyle: normalizeDesignStyle(stored.designStyle ?? defaults.designStyle),
  };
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
      const merged = mergeXtState(defaults, { ...raw, enabled: true });
      if (globalThis.__xtTheme.syncPaint) globalThis.__xtTheme.syncPaint(merged);
      else globalThis.__xtTheme.apply(merged);
      refreshChatWallFromState(merged);
      syncLiquidGlassChrome();
      resolve();
    });
  });
}

let xtPaintGen = 0;

export async function applyXtThemePatch(_xt) {
  const gen = ++xtPaintGen;
  await injectStyleText(STYLE_IDS.xtFonts, FONTS_CSS);
  await injectXtThemeBundle();
  if (gen !== xtPaintGen) return;
  await ensureXtRuntime();
  if (gen !== xtPaintGen) return;
  const defaults = globalThis.__xtTheme?.defaults || {};
  const stored = await loadXtFromChromeStorage();
  const merged = mergeXtState(defaults, stored);
  if (merged.enabled === false) {
    disableXtTheme();
    return;
  }
  if (globalThis.__xtTheme?.syncPaint) globalThis.__xtTheme.syncPaint(merged);
  else if (globalThis.__xtTheme?.apply) globalThis.__xtTheme.apply(merged);
  refreshChatWallFromState(merged);
  syncLiquidGlassChrome();
}

export async function isXtThemeEnabled() {
  const stored = await chrome.storage.local.get(['xt']);
  const xt = stored.xt;
  if (xt == null) return false;
  return xt.enabled !== false;
}

export async function enableXtTheme() {
  await injectStyleText(STYLE_IDS.xtFonts, FONTS_CSS);
  await injectXtThemeBundle();
  await repaintFromStorage();
}

export function disableXtTheme() {
  teardownLiquidGlassChrome();
  removeStyleText(STYLE_IDS.xtFonts);
  removeStyleText(STYLE_IDS.xtTheme);
  removeStyleText(STYLE_IDS.xtDesignGlass);

  if (globalThis.__xtTheme?.apply) {
    globalThis.__xtTheme.apply({ enabled: false });
  } else {
    const html = document.documentElement;
    html.removeAttribute('data-xt-theme');
    html.removeAttribute('data-xt-bubbles');
    html.removeAttribute('data-xt-wall');
    html.removeAttribute('data-xt-wall-custom');
    html.removeAttribute('data-xt-density');
    html.removeAttribute('data-xt-clean');
    html.removeAttribute('data-xt-avatars');
    html.removeAttribute('data-xt-editing');
    html.removeAttribute('data-xt-design-style');
    document.getElementById('xt-fab')?.remove();
  }
  unmountChatWall();
}