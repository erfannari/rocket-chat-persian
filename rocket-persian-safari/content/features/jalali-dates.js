import { DOM_ATTR, STYLE_IDS } from '../../shared/constants.js';
import {
  DATE_BUBBLE_SELECTORS,
  DATE_DATA_TIME_SELECTORS,
  DATE_DIVIDER_SELECTORS,
  MESSAGE_TIMESTAMP_SELECTORS,
  SCROLL_DATE_SELECTORS,
  CHAT_REGION_SELECTORS,
  MESSAGE_BODY_SELECTORS,
  MESSAGE_SELECTORS,
} from '../adapters/rocket-chat-selectors.js';
import {
  convertDateSubstring,
  dateFromDataTimeAttribute,
  formatGregorianDividerDate,
  formatJalaliChatDate,
  looksLikeJalaliLabel,
  parseDisplayDate,
  looksLikeRelativeTime,
} from './jalali-lib.js';

const JALALI_CSS_URL = chrome.runtime.getURL('content/styles/jalali-dates.css');

const PROCESSED = DOM_ATTR.processedJalali;
const PENDING = DOM_ATTR.jalaliPending;
const ORIGINAL_TEXT = DOM_ATTR.jalaliOriginalText;
const ORIGINAL_TITLE = DOM_ATTR.jalaliOriginalTitle;

let jalaliStyleLink = null;

export function enableJalaliDates(root = document) {
  root.documentElement?.setAttribute?.(DOM_ATTR.rootJalali, 'true');
  ensureJalaliStylesheet();
  processJalaliScope(root);
}

export function disableJalaliDates(root = document) {
  root.documentElement?.removeAttribute?.(DOM_ATTR.rootJalali);
  restoreAll(root);
  removeJalaliStylesheet();
}

export function processJalaliScope(root = document) {
  if (root.documentElement?.getAttribute(DOM_ATTR.rootJalali) !== 'true') return;

  const regions = root.querySelectorAll(CHAT_REGION_SELECTORS);
  regions.forEach((region) => scanRegion(region));

  processScrollFloatingDates(root);

  root.querySelectorAll(DATE_BUBBLE_SELECTORS).forEach(processPlainDateElement);
  root.querySelectorAll(DATE_DATA_TIME_SELECTORS).forEach(processDataTimeDivider);
  root.querySelectorAll(MESSAGE_TIMESTAMP_SELECTORS).forEach(processTimestampElement);
  root.querySelectorAll(SCROLL_DATE_SELECTORS).forEach(processPlainDateElement);
}

/** Fast path while scrolling (before debounced full scan). */
export function processJalaliScrollTick(root = document) {
  if (root.documentElement?.getAttribute(DOM_ATTR.rootJalali) !== 'true') return;
  processScrollFloatingDates(root);
  root.querySelectorAll(DATE_BUBBLE_SELECTORS).forEach(processPlainDateElement);
}

/** BubbleDate lives beside messages-box; React rewrites label text while scrolling. */
function processScrollFloatingDates(root = document) {
  root.querySelectorAll(SCROLL_DATE_SELECTORS).forEach((el) => {
    if (el instanceof HTMLElement) processPlainDateElement(el);
    el.querySelectorAll?.('.rcx-bubble, [class*="rcx-bubble"]').forEach((node) => {
      if (node instanceof HTMLElement) processPlainDateElement(node);
    });
  });

  root.querySelectorAll('.main-content-flex .rcx-bubble, .rcx-room-body > * .rcx-bubble').forEach((el) => {
    if (!(el instanceof HTMLElement)) return;
    if (el.closest('.messages-list')) return;
    processPlainDateElement(el);
  });
}

function scanRegion(region) {
  region.querySelectorAll(DATE_DATA_TIME_SELECTORS).forEach(processDataTimeDivider);

  region.querySelectorAll(DATE_DIVIDER_SELECTORS).forEach((el) => {
    const target = findDateLabelElement(el);
    if (target) processPlainDateElement(target);
  });
  region.querySelectorAll(DATE_BUBBLE_SELECTORS).forEach(processPlainDateElement);
  region.querySelectorAll(MESSAGE_TIMESTAMP_SELECTORS).forEach(processTimestampElement);
}

function processDataTimeDivider(el) {
  if (!(el instanceof HTMLElement)) return;
  const date = dateFromDataTimeAttribute(el.getAttribute('data-time'));
  if (!date) return;

  const target = findDateLabelElement(el);
  if (!target) return;

  setDateBubblePending(target, true);
  rememberOriginalFromGregorian(target, date);
  applyJalaliToTarget(target, date);
}

function processPlainDateElement(el) {
  if (!(el instanceof HTMLElement)) return;
  if (!isDateBubbleCandidate(el)) return;
  if (el.closest(MESSAGE_BODY_SELECTORS)) return;
  if (el.closest('pre, code, a')) return;

  const text = leafText(el);
  if (!text) return;

  if (leafNeedsJalaliConversion(el)) {
    el.classList.remove('rp-jalali-date');
    setDateBubblePending(el, true);
  }

  if (isJalaliConversionFresh(el)) return;

  const hostDate = dateFromDataTimeAttribute(el.closest('[data-time]')?.getAttribute('data-time'));
  if (hostDate) {
    setDateBubblePending(el, true);
    rememberOriginalFromGregorian(el, hostDate);
    applyJalaliToTarget(el, hostDate);
    return;
  }

  if (looksLikeJalaliLabel(text)) {
    setDateBubblePending(el, false);
    return;
  }

  const date = parseDisplayDate(text);
  if (!date) {
    setDateBubblePending(el, false);
    return;
  }

  setDateBubblePending(el, true);
  rememberOriginalText(el, text);
  applyJalaliToTarget(el, date);
}

/**
 * @param {HTMLElement} target
 * @param {Date} date
 */
function applyJalaliToTarget(target, date) {
  const jalali = formatJalaliChatDate(date);
  if (!jalali) return;

  const current = leafText(target);
  if (current === jalali) {
    target.setAttribute(PROCESSED, '1');
    setDateBubblePending(target, false);
    target.classList.add('rp-jalali-date');
    return;
  }

  setLeafText(target, jalali);
  target.setAttribute(PROCESSED, '1');
  setDateBubblePending(target, false);
  target.classList.add('rp-jalali-date');
}

function isDateBubbleCandidate(el) {
  return Boolean(
    el.matches?.('.rcx-bubble, [class*="rcx-bubble"]') ||
      el.closest('[data-time]') ||
      el.closest('.main-content-flex') ||
      el.closest('.messages-list'),
  );
}

function setDateBubblePending(el, pending) {
  if (pending) el.setAttribute(PENDING, '1');
  else el.removeAttribute(PENDING);
}

function processTimestampElement(el) {
  if (!(el instanceof HTMLElement)) return;
  const processed = el.getAttribute(PROCESSED);
  const titleStale =
    processed === 'title-only' && titleNeedsJalaliConversion(el.getAttribute('title'));
  const textStale = processed === 'full' && leafNeedsJalaliConversion(el);
  if ((processed === 'title-only' || processed === 'full') && !titleStale && !textStale) return;

  const title = el.getAttribute('title');
  if (title && !looksLikeJalaliLabel(title)) {
    const date = parseDisplayDate(title) || tryParseLooseDateTime(title);
    if (date) {
      if (!el.hasAttribute(ORIGINAL_TITLE)) {
        el.setAttribute(ORIGINAL_TITLE, title);
      }
      const converted = convertDateSubstring(title, date);
      if (converted && converted !== title) {
        el.setAttribute('title', converted);
        el.setAttribute(PROCESSED, 'title-only');
      }
    }
  }

  const text = leafText(el);
  if (text && !looksLikeRelativeTime(text) && !looksLikeJalaliLabel(text)) {
    const date = parseDisplayDate(text);
    if (date) {
      rememberOriginalText(el, text);
      const jalali = formatJalaliChatDate(date);
      if (jalali && jalali !== text) {
        setLeafText(el, jalali);
        el.setAttribute(PROCESSED, 'full');
        el.classList.add('rp-jalali-date');
      }
    }
  }
}

function rememberOriginalFromGregorian(el, date) {
  if (el.hasAttribute(ORIGINAL_TEXT)) return;
  const english = formatGregorianDividerDate(date);
  if (english) el.setAttribute(ORIGINAL_TEXT, english);
}

function rememberOriginalText(el, text) {
  if (el.hasAttribute(ORIGINAL_TEXT)) return;
  if (looksLikeJalaliLabel(text)) return;
  el.setAttribute(ORIGINAL_TEXT, text);
}

/** Virtual lists / BubbleDate reuse DOM but React resets Gregorian labels. */
function isJalaliConversionFresh(el) {
  if (el.getAttribute(PROCESSED) !== '1') return false;
  return !leafNeedsJalaliConversion(el);
}

function leafNeedsJalaliConversion(el) {
  const text = leafText(el);
  if (!text || looksLikeJalaliLabel(text) || looksLikeRelativeTime(text)) return false;
  return Boolean(parseDisplayDate(text));
}

function titleNeedsJalaliConversion(title) {
  if (!title || looksLikeJalaliLabel(title)) return false;
  return Boolean(parseDisplayDate(title) || tryParseLooseDateTime(title));
}

function findDateLabelElement(root) {
  if (!(root instanceof Element)) return null;
  const bubble = root.querySelector?.('.rcx-bubble, [class*="rcx-bubble"]');
  if (bubble instanceof HTMLElement) return bubble;
  if (root.matches?.('.rcx-bubble, [class*="rcx-bubble"]')) return root;

  const text = leafText(root);
  if (text && (parseDisplayDate(text) || looksLikeJalaliLabel(text))) {
    const leaves = root.querySelectorAll('span, div, p, time');
    for (const node of leaves) {
      if (!(node instanceof HTMLElement)) continue;
      if (node.children.length > 0) continue;
      return node;
    }
    if (root.childElementCount <= 1 && root instanceof HTMLElement) return root;
  }
  return null;
}

function tryParseLooseDateTime(value) {
  const normalized = value.replace(/\b(\d{1,2})(st|nd|rd|th)\b/gi, '$1');
  const d = Date.parse(normalized);
  return Number.isNaN(d) ? null : new Date(d);
}

function leafText(el) {
  if (el.childElementCount === 0) return el.textContent?.trim() ?? '';
  if (el.childElementCount === 1 && el.firstElementChild) return leafText(el.firstElementChild);
  return el.textContent?.trim() ?? '';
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
  const leaf = findDeepestTextLeaf(el);
  if (leaf) leaf.textContent = text;
}

function findDeepestTextLeaf(el) {
  if (el.childElementCount === 0) return el;
  for (const child of el.children) {
    const found = findDeepestTextLeaf(child);
    if (found) return found;
  }
  return null;
}

function restoreGregorianForElement(el) {
  if (!(el instanceof HTMLElement)) return;

  const storedText = el.getAttribute(ORIGINAL_TEXT);
  if (storedText) {
    setLeafText(el, storedText);
    el.removeAttribute(ORIGINAL_TEXT);
  } else {
    const date = dateFromDataTimeAttribute(el.closest('[data-time]')?.getAttribute('data-time'));
    const english = date ? formatGregorianDividerDate(date) : null;
    if (english) setLeafText(el, english);
  }

  const storedTitle = el.getAttribute(ORIGINAL_TITLE);
  if (storedTitle != null) {
    el.setAttribute('title', storedTitle);
    el.removeAttribute(ORIGINAL_TITLE);
  }

  el.removeAttribute(PROCESSED);
  el.removeAttribute(PENDING);
  el.classList.remove('rp-jalali-date');
}

function restoreAll(root = document) {
  const seen = new Set();

  root.querySelectorAll(`[${ORIGINAL_TEXT}], [${ORIGINAL_TITLE}], [${PROCESSED}], .rp-jalali-date`).forEach((el) => {
    if (!(el instanceof HTMLElement) || seen.has(el)) return;
    seen.add(el);
    restoreGregorianForElement(el);
  });

  root.querySelectorAll('[data-time]').forEach((host) => {
    const target = findDateLabelElement(host);
    if (target instanceof HTMLElement && !seen.has(target)) {
      restoreGregorianForElement(target);
      seen.add(target);
    }
  });
}

function ensureJalaliStylesheet() {
  if (jalaliStyleLink?.isConnected) return;
  jalaliStyleLink = document.getElementById(STYLE_IDS.jalali);
  if (jalaliStyleLink) return;
  jalaliStyleLink = document.createElement('link');
  jalaliStyleLink.id = STYLE_IDS.jalali;
  jalaliStyleLink.rel = 'stylesheet';
  jalaliStyleLink.href = JALALI_CSS_URL;
  document.head.appendChild(jalaliStyleLink);
}

function removeJalaliStylesheet() {
  const el = document.getElementById(STYLE_IDS.jalali);
  if (el) el.remove();
  jalaliStyleLink = null;
}