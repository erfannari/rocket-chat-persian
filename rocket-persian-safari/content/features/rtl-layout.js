import { DOM_ATTR, STYLE_IDS } from '../../shared/constants.js';
import {
  CHAT_REGION_SELECTORS,
  COMPOSER_INPUT_SELECTORS,
  MESSAGE_BODY_SELECTORS,
  MESSAGE_CONTENT_COLUMN_SELECTORS,
  resolveOpenRoomDisplayName,
  queryUserMessageRows,
} from '../adapters/rocket-chat-selectors.js';

const RTL_CSS_URL = chrome.runtime.getURL('content/styles/rtl.css');

const BIDI_FLAG = 'data-rp-bidi';
const COMPOSER_FLAG = 'data-rp-composer-rtl';
const ORIGINAL_PLACEHOLDER = 'data-rp-composer-placeholder-original';

/** @type {WeakMap<Element, string|null>} */
const originalDir = new WeakMap();

let linkEl = null;

export function enableRtlLayout(root = document) {
  root.documentElement.setAttribute(DOM_ATTR.rootRtl, 'true');
  ensureStylesheet();
  processRtlLayoutScope(root);
}

export function disableRtlLayout(root = document) {
  root.documentElement.removeAttribute(DOM_ATTR.rootRtl);
  restoreBidi(root);
  removeStylesheet();
}

let roomNavHookBound = false;

function bindRoomNavigationHook() {
  if (roomNavHookBound) return;
  roomNavHookBound = true;
  const refresh = () => processRtlLayoutScope();
  window.addEventListener('hashchange', refresh);
  window.addEventListener('popstate', refresh);
}

export function processRtlLayoutScope(root = document) {
  if (root.documentElement?.getAttribute(DOM_ATTR.rootRtl) !== 'true') return;
  bindRoomNavigationHook();

  root.querySelectorAll(CHAT_REGION_SELECTORS).forEach((region) => {
    region.querySelectorAll(MESSAGE_BODY_SELECTORS).forEach(applyBidiAuto);
    region.querySelectorAll(MESSAGE_CONTENT_COLUMN_SELECTORS).forEach(applyBidiAuto);
  });

  root.querySelectorAll(COMPOSER_INPUT_SELECTORS).forEach(applyComposerRtl);

  // Ensure new rows are picked up (no-op if CSS-only; bidi attrs for bodies)
  queryUserMessageRows(root).forEach((row) => {
    row.querySelectorAll(MESSAGE_BODY_SELECTORS).forEach(applyBidiAuto);
  });
}

/**
 * @param {Element} el
 */
function applyBidiAuto(el) {
  if (!(el instanceof HTMLElement)) return;
  if (el.hasAttribute(BIDI_FLAG)) return;
  if (el.closest('pre, code, .rcx-editor__editor')) return;

  if (el.hasAttribute('dir')) {
    originalDir.set(el, el.getAttribute('dir'));
  } else {
    originalDir.set(el, null);
  }
  el.setAttribute('dir', 'auto');
  el.setAttribute(BIDI_FLAG, '1');
}

function restoreBidi(root = document) {
  root.querySelectorAll(`[${COMPOSER_FLAG}]`).forEach((el) => {
    if (!(el instanceof HTMLElement)) return;
    const prev = originalDir.get(el);
    if (prev === null || prev === undefined) el.removeAttribute('dir');
    else el.setAttribute('dir', prev);
    el.style.textAlign = '';
    const origPh = el.getAttribute(ORIGINAL_PLACEHOLDER);
    if (origPh !== null) {
      setComposerPlaceholder(el, origPh);
      el.removeAttribute(ORIGINAL_PLACEHOLDER);
    }
    el.removeAttribute(COMPOSER_FLAG);
    originalDir.delete(el);
  });

  root.querySelectorAll(`[${BIDI_FLAG}]`).forEach((el) => {
    const prev = originalDir.get(el);
    if (prev === null || prev === undefined) el.removeAttribute('dir');
    else el.setAttribute('dir', prev);
    el.removeAttribute(BIDI_FLAG);
    originalDir.delete(el);
  });
}

/**
 * @param {HTMLElement} el
 */
function applyComposerRtl(el) {
  if (!(el instanceof HTMLElement)) return;

  if (!el.hasAttribute(COMPOSER_FLAG)) {
    if (el.hasAttribute('dir')) originalDir.set(el, el.getAttribute('dir'));
    else originalDir.set(el, null);
    const current = readComposerPlaceholder(el);
    if (current) el.setAttribute(ORIGINAL_PLACEHOLDER, current);
    el.setAttribute(COMPOSER_FLAG, '1');
  }

  el.setAttribute('dir', 'rtl');
  el.style.textAlign = 'right';
  setComposerPlaceholder(el, `پیام به ${resolveOpenRoomDisplayName()}`);
}

/**
 * @param {HTMLElement} el
 */
function readComposerPlaceholder(el) {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) return el.placeholder || '';
  return (
    el.getAttribute('data-placeholder') ||
    el.getAttribute('aria-placeholder') ||
    el.getAttribute('placeholder') ||
    ''
  );
}

/**
 * @param {HTMLElement} el
 * @param {string} text
 */
function setComposerPlaceholder(el, text) {
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    el.placeholder = text;
    return;
  }
  el.setAttribute('data-placeholder', text);
  el.setAttribute('aria-placeholder', text);
}

function ensureStylesheet() {
  if (linkEl?.isConnected) return;
  linkEl = document.getElementById(STYLE_IDS.rtl);
  if (linkEl) return;
  linkEl = document.createElement('link');
  linkEl.id = STYLE_IDS.rtl;
  linkEl.rel = 'stylesheet';
  linkEl.href = RTL_CSS_URL;
  document.head.appendChild(linkEl);
}

function removeStylesheet() {
  const el = document.getElementById(STYLE_IDS.rtl);
  if (el) el.remove();
  linkEl = null;
}