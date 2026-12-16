import { DOM_ATTR, STYLE_IDS } from '../../shared/constants.js';
import {
  CHAT_REGION_SELECTORS,
  MESSAGE_BODY_SELECTORS,
  MESSAGE_ROW_SELECTORS,
  isSystemMessageRow,
} from '../adapters/rocket-chat-selectors.js';

const COPY_CSS_URL = chrome.runtime.getURL('content/styles/message-copy.css');
const ROOT_ATTR = 'data-rp-message-copy';
const BTN_CLASS = 'rp-message-copy-btn';
const TOOLBAR_SELECTOR = '.rcx-message-toolbar';
const NATIVE_BTN_SELECTOR = 'button.rcx-button:not(.rp-message-copy-btn)';
const SHELL_SELECTOR = '.rcx-message > .rcx-message-container:not(.rcx-message-container--left), .rcx-message .rcx-item__content';
const MENU_ICON_RE = /icon--name-(kebab|menu|dots|ellipsis|circle-hashtag|jump|permalink)/i;
const EMOJI_ICON_RE = /icon--name-emoji/i;
const COPY_TOOLTIP = 'Copy';
const COPY_GLYPH_SVG =
  '<rect x="8.25" y="8.25" width="11.5" height="11.5" rx="2.2" stroke="currentColor" stroke-width="1.8"/>' +
  '<path d="M15.5 8.25V6.6A1.85 1.85 0 0 0 13.65 4.75H6.6A1.85 1.85 0 0 0 4.75 6.6v7.05A1.85 1.85 0 0 0 6.6 15.5H8.25" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>';

let styleLink = null;
let enabled = false;

function ensureStylesheet() {
  if (styleLink?.isConnected) return;
  styleLink = document.getElementById(STYLE_IDS.messageCopy);
  if (styleLink) return;
  styleLink = document.createElement('link');
  styleLink.id = STYLE_IDS.messageCopy;
  styleLink.rel = 'stylesheet';
  styleLink.href = COPY_CSS_URL;
  (document.head || document.documentElement).appendChild(styleLink);
}

/**
 * @param {Element} row
 * @returns {string}
 */
function extractMessageText(row) {
  const parts = [];
  const body = row.querySelector(MESSAGE_BODY_SELECTORS);
  if (!(body instanceof HTMLElement)) return '';

  const clone = body.cloneNode(true);
  clone.querySelectorAll(`.${BTN_CLASS}`).forEach((el) => el.remove());
  const text = (clone.innerText || '').replace(/\u00a0/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (text) parts.push(text);

  const attachments = row.querySelectorAll('[data-qa-type="message-attachment"]');
  if (attachments.length) {
    const titles = [...attachments]
      .map((a) => a.getAttribute('title') || a.querySelector('a')?.textContent || '')
      .map((t) => t.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    if (titles.length) parts.push(titles.map((t) => `[پیوست: ${t}]`).join('\n'));
  }

  return parts.join('\n').trim();
}

/**
 * @param {HTMLButtonElement} btn
 * @param {string} text
 */
async function copyToClipboard(btn, text) {
  if (!text) {
    flashButton(btn, 'Empty');
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    flashButton(btn, 'Copied');
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      flashButton(btn, ok ? 'Copied' : 'Error');
    } catch {
      flashButton(btn, 'Error');
    }
  }
}

/**
 * @param {HTMLButtonElement} btn
 * @param {string} label
 */
function flashButton(btn, label) {
  const prevTitle = btn.title;
  const prevAria = btn.getAttribute('aria-label') || '';
  btn.classList.add('is-flash');
  btn.title = label;
  btn.setAttribute('aria-label', label);
  window.setTimeout(() => {
    btn.classList.remove('is-flash');
    btn.title = prevTitle;
    btn.setAttribute('aria-label', prevAria);
  }, 1400);
}

/**
 * @param {HTMLElement} toolbar
 * @returns {HTMLButtonElement | null}
 */
function isEmojiToolbarButton(btn) {
  if (EMOJI_ICON_RE.test(btn.className)) return true;
  const icon = btn.querySelector('[class*="icon--name-"]');
  if (icon && EMOJI_ICON_RE.test(icon.className)) return true;
  const label = `${btn.title || ''} ${btn.getAttribute('aria-label') || ''}`.toLowerCase();
  return /\b(emoji|reaction|react)\b/.test(label);
}

function getNativeToolbarButton(toolbar) {
  const buttons = [...toolbar.querySelectorAll(NATIVE_BTN_SELECTOR)].filter(
    (b) => b instanceof HTMLButtonElement,
  );
  const chrome = buttons.find((b) => b.querySelector('.rcx-icon') && !isEmojiToolbarButton(b));
  return chrome || buttons.find((b) => !isEmojiToolbarButton(b)) || buttons[0] || null;
}

/**
 * @param {HTMLElement} toolbar
 * @returns {HTMLButtonElement | null}
 */
function findKebabButton(toolbar) {
  const buttons = [...toolbar.querySelectorAll(NATIVE_BTN_SELECTOR)];
  const kebab = buttons.find((b) => {
    const icon = b.querySelector('[class*="icon--name-"]');
    return icon && MENU_ICON_RE.test(icon.className);
  });
  return kebab || buttons[buttons.length - 1] || null;
}

function copyIconClassName(nativeIcon) {
  const extras = nativeIcon
    ? nativeIcon.className.split(/\s+/).filter((c) => c && !c.startsWith('rcx-icon--name-'))
    : ['rcx-box', 'rcx-box--full', 'rcx-icon'];
  return [...new Set([...extras, 'rcx-icon', 'rcx-icon--name-copy', 'rp-copy-icon'])].join(' ');
}

function createCopyGlyph() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('rp-copy-glyph');
  svg.innerHTML = COPY_GLYPH_SVG;
  return svg;
}

/**
 * @param {HTMLElement} icon
 * @param {Element | null} nativeIcon
 */
function paintCopyIcon(icon, nativeIcon) {
  icon.className = copyIconClassName(nativeIcon);
  icon.setAttribute('aria-hidden', 'true');
  icon.replaceChildren(createCopyGlyph());
}

function styleCopyButton(btn, nativeBtn) {
  const classes = nativeBtn.className
    .split(/\s+/)
    .filter((c) => c && !c.startsWith('rcx-icon--name-') && c !== BTN_CLASS);
  btn.className = `${classes.join(' ')} ${BTN_CLASS}`.replace(/\s+/g, ' ').trim();
  btn.type = 'button';
  btn.title = COPY_TOOLTIP;
  btn.setAttribute('aria-label', COPY_TOOLTIP);
  btn.removeAttribute('id');
  btn.removeAttribute('data-qa-id');
  let icon = btn.querySelector('.rcx-icon');
  if (!(icon instanceof HTMLElement)) {
    icon = document.createElement('i');
  }
  paintCopyIcon(icon, nativeBtn.querySelector('.rcx-icon'));
  btn.replaceChildren(icon);
}

/**
 * @param {HTMLElement} row
 * @param {HTMLButtonElement} nativeBtn
 */
function createCopyButton(row, nativeBtn) {
  const btn = document.createElement('button');
  styleCopyButton(btn, nativeBtn);
  btn.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    void copyToClipboard(btn, extractMessageText(row));
  });
  return btn;
}

function removeExtraCopyButtons(row, keep) {
  row.querySelectorAll(`.${BTN_CLASS}`).forEach((el) => {
    if (el !== keep) el.remove();
  });
}

/**
 * @param {Element} row
 */
function ensureCopyButton(row) {
  if (!(row instanceof HTMLElement)) return;
  if (!row.querySelector(SHELL_SELECTOR)) return;

  const toolbar = row.querySelector(TOOLBAR_SELECTOR);
  if (!(toolbar instanceof HTMLElement)) {
    row.querySelectorAll(`.${BTN_CLASS}`).forEach((el) => el.remove());
    row.removeAttribute(DOM_ATTR.messageCopyDone);
    return;
  }

  const nativeBtn = getNativeToolbarButton(toolbar);
  if (!nativeBtn) return;

  const existing = toolbar.querySelector(`.${BTN_CLASS}`);
  if (existing instanceof HTMLButtonElement) {
    if (!existing.querySelector('.rp-copy-glyph') && !existing.classList.contains('is-flash')) {
      styleCopyButton(existing, nativeBtn);
    }
    removeExtraCopyButtons(row, existing);
    row.setAttribute(DOM_ATTR.messageCopyDone, '1');
    return;
  }

  removeExtraCopyButtons(row, null);

  const btn = createCopyButton(row, nativeBtn);
  const kebab = findKebabButton(toolbar);
  const parent = kebab?.parentElement || nativeBtn.parentElement || toolbar;
  if (kebab && kebab.parentElement === parent) {
    parent.insertBefore(btn, kebab);
  } else {
    parent.appendChild(btn);
  }

  row.setAttribute(DOM_ATTR.messageCopyDone, '1');
}

/**
 * @param {ParentNode} root
 */
export function processMessageCopyScope(root = document) {
  if (!enabled) return;
  const regions = root.querySelectorAll(CHAT_REGION_SELECTORS);
  const scanRoots = regions.length ? regions : [root];
  for (const region of scanRoots) {
    region.querySelectorAll(MESSAGE_ROW_SELECTORS).forEach((row) => {
      if (isSystemMessageRow(row)) return;
      ensureCopyButton(row);
    });
  }
}

export function enableMessageCopy() {
  enabled = true;
  document.documentElement.setAttribute(ROOT_ATTR, 'true');
  ensureStylesheet();
  processMessageCopyScope();
}

export function disableMessageCopy() {
  enabled = false;
  document.documentElement.removeAttribute(ROOT_ATTR);
  document.getElementById(STYLE_IDS.messageCopy)?.remove();
  styleLink = null;
  document.querySelectorAll(`.${BTN_CLASS}`).forEach((el) => el.remove());
  document.querySelectorAll(`[${DOM_ATTR.messageCopyDone}]`).forEach((el) => {
    el.removeAttribute(DOM_ATTR.messageCopyDone);
  });
}