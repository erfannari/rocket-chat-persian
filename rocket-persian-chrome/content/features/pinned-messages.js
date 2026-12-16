import {
  CHAT_REGION_SELECTORS,
  MESSAGE_ROW_SELECTORS,
  SYSTEM_MESSAGE_SELECTORS,
} from '../adapters/rocket-chat-selectors.js';

const PIN_LABEL = /pinned\s+a\s+message|message\s+pinned|پین\s+شد|سنجاق/i;
const PIN_SYSTEM_TYPES = new Set(['message_pinned', 'message_pinned_e2e']);
export const ATTR_PIN_EVENT = 'data-rp-pin-event';
export const ATTR_PIN_PREVIEW = 'data-rp-pin-preview';
export const ATTR_PIN_UNPACK = 'data-rp-pin-unpack';

const PIN_ROW_SELECTORS = [MESSAGE_ROW_SELECTORS, SYSTEM_MESSAGE_SELECTORS].join(', ');

function isPinSystemText(text) {
  return PIN_LABEL.test(text || '');
}

function isPinSystemElement(el) {
  if (!(el instanceof Element)) return false;
  const type =
    el.getAttribute('data-system-message-type') ||
    el.closest('[data-system-message-type]')?.getAttribute('data-system-message-type');
  if (type && PIN_SYSTEM_TYPES.has(type)) return true;
  return isPinSystemText(el.textContent);
}

function hasQuoteAttachment(row) {
  if (!(row instanceof Element)) return false;
  return Boolean(
    row.querySelector(
      'blockquote.rcx-attachment__details, .rcx-attachment__details, .rcx-attachment__content, .rcx-attachment--quote, .rcx-attachment[data-type="quote"], [data-qa-type="message-attachment"] .rcx-attachment__details',
    ),
  );
}

function quotedMessageId(row) {
  const link = row.querySelector(
    '.rcx-attachment a[href*="msg="], a[href*="msg="], a[href*="/msg/"]',
  );
  if (!(link instanceof HTMLAnchorElement)) return null;
  try {
    const url = new URL(link.href, location.origin);
    const fromQuery = url.searchParams.get('msg');
    if (fromQuery) return fromQuery;
    const parts = url.pathname.split('/').filter(Boolean);
    const msgIdx = parts.indexOf('msg');
    if (msgIdx >= 0 && parts[msgIdx + 1]) return parts[msgIdx + 1];
  } catch {
    /* ignore */
  }
  return link.getAttribute('data-mid');
}

function applyQuotedMessageAlignment(row) {
  const mid = quotedMessageId(row);
  if (mid) {
    const orig = document.querySelector(`[data-mid="${CSS.escape(mid)}"]`);
    if (orig instanceof HTMLElement && orig.hasAttribute('data-own')) {
      row.setAttribute('data-own', orig.getAttribute('data-own'));
      return;
    }
  }

  const ownUsername =
    window.Meteor?.user?.()?.username ||
    document.querySelector('.rcx-message[data-own="true"] .rcx-message-header__name[data-username]')?.getAttribute(
      'data-username',
    );
  const quotedName = row.querySelector(
    '.rcx-attachment__author [data-username], .rcx-attachment__author-name, .rcx-attachment__author a',
  );
  const quotedUsername =
    quotedName?.getAttribute?.('data-username') ||
    quotedName?.textContent?.trim()?.replace(/^@/, '');
  if (ownUsername && quotedUsername) {
    row.setAttribute('data-own', String(ownUsername === quotedUsername));
  }
}

function markPinEvent(el) {
  if (el instanceof HTMLElement) el.setAttribute(ATTR_PIN_EVENT, '1');
}

function markPinPreviewRow(row) {
  if (!(row instanceof HTMLElement)) return;
  row.setAttribute(ATTR_PIN_PREVIEW, '1');
  if (!hasQuoteAttachment(row)) return;
  row.setAttribute(ATTR_PIN_UNPACK, '1');
  row.setAttribute('data-sequential', 'false');
  applyQuotedMessageAlignment(row);
}

function pinContextBefore(row) {
  let prev = row.previousElementSibling;
  for (let i = 0; i < 4 && prev; i++) {
    if (prev.getAttribute?.(ATTR_PIN_EVENT) === '1' || isPinSystemElement(prev)) return true;
    if (prev.matches?.('.rcx-message, .rcx-message-system, li.rcx-message, li.rcx-message-system')) break;
    prev = prev.previousElementSibling;
  }
  return false;
}

function resolvePinHost(el) {
  if (!(el instanceof HTMLElement)) return null;
  if (el.classList.contains('rcx-message-system__body')) {
    return el.closest('.rcx-message-system, li.rcx-message-system, .rcx-message, li.rcx-message');
  }
  return el;
}

/**
 * @param {ParentNode} root
 */
export function processPinnedMessageLayoutScope(root = document) {
  const regions = root.querySelectorAll(CHAT_REGION_SELECTORS);
  const scanRoots = regions.length ? regions : [root];

  for (const region of scanRoots) {
    region.querySelectorAll('.rcx-message-system__body, .rcx-message-system, li.rcx-message-system').forEach((el) => {
      if (!(el instanceof HTMLElement)) return;
      if (!isPinSystemElement(el)) return;

      const host = resolvePinHost(el);
      if (!(host instanceof HTMLElement)) return;
      markPinEvent(host);

      if (hasQuoteAttachment(host)) {
        markPinPreviewRow(host);
        return;
      }

      const next = host.nextElementSibling;
      if (next instanceof HTMLElement && next.matches(PIN_ROW_SELECTORS)) {
        markPinPreviewRow(next);
      }
    });

    region.querySelectorAll(PIN_ROW_SELECTORS).forEach((row) => {
      if (!(row instanceof HTMLElement)) return;

      const sysInRow = row.querySelector('.rcx-message-system__body');
      if (sysInRow && (isPinSystemElement(row) || isPinSystemText(sysInRow.textContent))) {
        markPinEvent(row);
        if (hasQuoteAttachment(row)) markPinPreviewRow(row);
        return;
      }

      if (row.getAttribute(ATTR_PIN_PREVIEW) === '1') {
        if (row.getAttribute(ATTR_PIN_UNPACK) === '1') applyQuotedMessageAlignment(row);
        return;
      }

      if (hasQuoteAttachment(row) && pinContextBefore(row)) {
        markPinPreviewRow(row);
      }
    });
  }
}