import { CHAT_REGION_SELECTORS, detectRocketChat } from './adapters/rocket-chat-selectors.js';

/**
 * @typedef {{ onChatMutation: () => void, onScrollTick?: () => void }} ObserverCallbacks
 */

let observer = null;
let debounceTimer = null;
let observedRoot = null;
/** @type {(() => void) | null} */
let scrollCleanup = null;
let scrollRaf = null;

/**
 * @param {ObserverCallbacks} callbacks
 */
export function startChatObserver(callbacks) {
  stopChatObserver();
  if (!detectRocketChat()) return false;

  const root = findObservationRoot();
  if (!(root instanceof Node)) return false;
  observedRoot = root;

  observer = new MutationObserver((records) => {
    if (!records.some(shouldHandleRecord)) return;
    schedule(callbacks.onChatMutation);
  });

  observer.observe(observedRoot, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['title', 'data-time', 'data-id', 'data-qa-type', 'class'],
  });

  scrollCleanup = bindChatScrollRescan(observedRoot, () => {
    if (typeof callbacks.onScrollTick === 'function') {
      if (scrollRaf) cancelAnimationFrame(scrollRaf);
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = null;
        callbacks.onScrollTick();
      });
    }
    schedule(callbacks.onChatMutation);
  });
  return true;
}

export function stopChatObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  if (scrollCleanup) {
    scrollCleanup();
    scrollCleanup = null;
  }
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  if (scrollRaf) {
    cancelAnimationFrame(scrollRaf);
    scrollRaf = null;
  }
  observedRoot = null;
}

/** Room body includes BubbleDate overlay (outside messages-box) and the message list. */
function findObservationRoot() {
  return (
    document.querySelector('.rcx-room-body') ||
    document.querySelector('.main-content-flex') ||
    document.querySelector('div.messages-box') ||
    document.body ||
    document.documentElement
  );
}

/**
 * @param {Element} root
 * @param {() => void} onScroll
 */
function bindChatScrollRescan(root, onScroll) {
  root.addEventListener('scroll', onScroll, { passive: true, capture: true });
  return () => {
    root.removeEventListener('scroll', onScroll, { capture: true });
  };
}

function isCopyControlNode(node) {
  return node instanceof Element && Boolean(node.closest?.('.rp-message-copy-btn'));
}

function shouldHandleRecord(record) {
  const target = record.target;
  if (!(target instanceof Element)) return false;
  if (isCopyControlNode(target)) return false;
  if (record.type === 'childList') {
    const added = [...record.addedNodes];
    if (added.length && added.every((node) => isCopyControlNode(node))) return false;
  }
  if (target.closest(CHAT_REGION_SELECTORS)) return true;
  if (target.matches?.(CHAT_REGION_SELECTORS)) return true;
  if (record.type === 'childList') {
    for (const node of record.addedNodes) {
      if (
        node instanceof Element &&
        (node.matches(CHAT_REGION_SELECTORS) || node.querySelector(CHAT_REGION_SELECTORS))
      ) {
        return true;
      }
    }
  }
  return false;
}

function schedule(fn) {
  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    debounceTimer = null;
    fn();
  }, 80);
}