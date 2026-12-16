import { DOM_ATTR } from '../../shared/constants.js';
import { CHAT_REGION_SELECTORS } from '../adapters/rocket-chat-selectors.js';

const LABEL_FA = 'پیام‌های خوانده نشده';
const UNREAD_TEXT_RE = /^unread\s+messages$/i;
const PROCESSED = DOM_ATTR.unreadBarDone;
const ORIGINAL = DOM_ATTR.unreadBarOriginal;

/**
 * @param {ParentNode} root
 */
export function processUnreadMessagesBarScope(root = document) {
  const roots = root.querySelectorAll(CHAT_REGION_SELECTORS);
  const scanRoot = roots.length ? roots : [root];
  for (const region of scanRoot) {
    region.querySelectorAll('.rcx-message-divider--unread').forEach(processUnreadDivider);
    region.querySelectorAll('[role="listitem"] .rcx-message-divider__wrapper--unread').forEach((wrapper) => {
      const divider = wrapper.closest('.rcx-message-divider');
      if (divider) processUnreadDivider(divider);
    });
  }
}

/**
 * @param {Element} divider
 */
function processUnreadDivider(divider) {
  if (!(divider instanceof HTMLElement)) return;
  divider.classList.add('rp-unread-messages-bar');
  divider.setAttribute(DOM_ATTR.unreadBar, 'true');

  const wrapper =
    divider.querySelector('.rcx-message-divider__wrapper--unread') ||
    divider.querySelector('.rcx-message-divider__wrapper');
  if (!(wrapper instanceof HTMLElement)) return;

  const labelEl = findDeepestTextLeaf(wrapper) || wrapper;
  const text = leafText(labelEl).trim();

  if (labelEl.getAttribute(PROCESSED) === '1' && leafText(labelEl).trim() === LABEL_FA) return;
  if (!UNREAD_TEXT_RE.test(text) && text !== LABEL_FA) return;

  if (UNREAD_TEXT_RE.test(text) && !labelEl.hasAttribute(ORIGINAL)) {
    labelEl.setAttribute(ORIGINAL, text);
  }
  if (leafText(labelEl).trim() !== LABEL_FA) {
    setLeafText(labelEl, LABEL_FA);
  }
  labelEl.setAttribute(PROCESSED, '1');
}

/**
 * @param {Element} el
 */
function findDeepestTextLeaf(el) {
  let node = el;
  while (node instanceof HTMLElement) {
    const only = [...node.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE || n instanceof Element);
    if (only.length === 1 && only[0] instanceof HTMLElement) {
      node = only[0];
      continue;
    }
    break;
  }
  return node instanceof HTMLElement ? node : el;
}

/**
 * @param {Element} el
 */
function leafText(el) {
  if (el instanceof HTMLInputElement) return el.value;
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}

/**
 * @param {Element} el
 * @param {string} text
 */
function setLeafText(el, text) {
  if (el instanceof HTMLInputElement) {
    el.value = text;
    return;
  }
  el.textContent = text;
}