import { DOM_ATTR } from '../../shared/constants.js';
import { CHAT_REGION_SELECTORS, MESSAGE_TIMESTAMP_SELECTORS } from '../adapters/rocket-chat-selectors.js';

const DONE = DOM_ATTR.clock24Done;
const ORIGINAL = DOM_ATTR.clock24Original;
const ORIGINAL_TITLE = DOM_ATTR.clock24OriginalTitle;

const AMPM_RE = /(\d{1,2}):(\d{2})(?::(\d{2}))?[\s\u00a0]*([AaPp][Mm])\b/g;

let enabled = false;

/**
 * @param {string} hour
 * @param {string} minute
 * @param {string|undefined} second
 * @param {string} mer
 */
function to24h(hour, minute, second, mer) {
  let h = Number(hour);
  const isPm = mer.toUpperCase() === 'PM';
  if (isPm) {
    if (h !== 12) h += 12;
  } else if (h === 12) {
    h = 0;
  }
  const hh = String(h).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  if (second != null && second !== '') {
    return `${hh}:${mm}:${String(second).padStart(2, '0')}`;
  }
  return `${hh}:${mm}`;
}

/**
 * @param {string} text
 * @returns {string}
 */
export function convertAmPmTo24h(text) {
  if (!text) return text;
  AMPM_RE.lastIndex = 0;
  return text.replace(AMPM_RE, (_full, h, m, s, mer) => to24h(h, m, s, mer));
}

function hasAmPm(text) {
  if (!text) return false;
  AMPM_RE.lastIndex = 0;
  return AMPM_RE.test(text);
}

function leafText(el) {
  if (el.childElementCount === 0) return el.textContent ?? '';
  if (el.childElementCount === 1 && el.firstElementChild) return leafText(el.firstElementChild);
  return el.textContent ?? '';
}

function setLeafText(el, text) {
  if (el.childElementCount === 0) {
    el.textContent = text;
    return;
  }
  if (el.childElementCount === 1 && el.firstElementChild) {
    setLeafText(el.firstElementChild, text);
    return;
  }
  let node = el;
  while (node.childElementCount > 0 && node.firstElementChild) {
    node = node.firstElementChild;
  }
  node.textContent = text;
}

function processClockElement(el) {
  if (!(el instanceof HTMLElement)) return;
  if (el.closest('pre, code, a, .rcx-message-body, [data-qa-type="message-body"]')) return;

  const title = el.getAttribute('title');
  if (title && hasAmPm(title)) {
    if (!el.hasAttribute(ORIGINAL_TITLE)) el.setAttribute(ORIGINAL_TITLE, title);
    const nextTitle = convertAmPmTo24h(title);
    if (nextTitle !== title) el.setAttribute('title', nextTitle);
  }

  const raw = leafText(el);
  const text = raw.replace(/\s+/g, ' ').trim();
  if (!hasAmPm(text)) {
    if (text) el.setAttribute(DONE, '1');
    return;
  }

  if (!el.hasAttribute(ORIGINAL)) el.setAttribute(ORIGINAL, raw);
  const next = convertAmPmTo24h(text);
  if (next !== text) setLeafText(el, next);
  el.setAttribute(DONE, '1');
}

function restoreElement(el) {
  if (!(el instanceof HTMLElement)) return;
  const stored = el.getAttribute(ORIGINAL);
  if (stored != null) {
    setLeafText(el, stored);
    el.removeAttribute(ORIGINAL);
  }
  const storedTitle = el.getAttribute(ORIGINAL_TITLE);
  if (storedTitle != null) {
    el.setAttribute('title', storedTitle);
    el.removeAttribute(ORIGINAL_TITLE);
  }
  el.removeAttribute(DONE);
}

/**
 * @param {ParentNode} root
 */
export function processClock24hScope(root = document) {
  if (!enabled) return;
  const regions = root.querySelectorAll?.(CHAT_REGION_SELECTORS);
  const scanRoots = regions?.length ? regions : [root];
  for (const region of scanRoots) {
    region.querySelectorAll?.(MESSAGE_TIMESTAMP_SELECTORS).forEach(processClockElement);
  }
}

export function enableClock24h(root = document) {
  enabled = true;
  document.documentElement.setAttribute('data-rp-clock24', 'true');
  processClock24hScope(root);
}

export function disableClock24h(root = document) {
  enabled = false;
  document.documentElement.removeAttribute('data-rp-clock24');
  root.querySelectorAll?.(`[${DONE}], [${ORIGINAL}], [${ORIGINAL_TITLE}]`).forEach(restoreElement);
}
