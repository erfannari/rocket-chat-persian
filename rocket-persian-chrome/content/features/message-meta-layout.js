/**
 * Clock goes in an in-flow footer (bottom-right). Seen ticks stay in the
 * Rocket.Chat node and are pinned top-right via CSS (class `rp-xt-seen-ticks`).
 */

const BUBBLE_SEL =
  '.rcx-message:not(.rcx-message-system) > .rcx-message-container:not(.rcx-message-container--left)';

const CHECK_ICON_SEL = '.rcx-icon--name-check-double, .rcx-icon--name-check';

function xtBubbleMode() {
  const html = document.documentElement;
  return html.hasAttribute('data-xt-theme') && html.getAttribute('data-xt-bubbles') === 'on';
}

function isMetaOwned(el) {
  return Boolean(el?.closest?.('.rp-xt-bubble-meta'));
}

/**
 * @param {HTMLElement} bubble
 * @returns {HTMLElement | null}
 */
function findTimeSource(bubble) {
  const nodes = bubble.querySelectorAll('.rcx-message-header__time');
  for (const node of nodes) {
    if (node instanceof HTMLElement && !isMetaOwned(node) && !node.classList.contains('rp-xt-meta-clone')) {
      return node;
    }
  }
  return null;
}

/**
 * @param {HTMLElement} source
 * @param {HTMLElement} meta
 */
function syncTimeClone(source, meta) {
  source.classList.add('rp-xt-meta-src');
  let clone = meta.querySelector('.rp-xt-meta-clone-time');
  if (!(clone instanceof HTMLElement)) {
    clone = source.cloneNode(true);
    if (!(clone instanceof HTMLElement)) return;
    clone.classList.add('rp-xt-meta-clone', 'rp-xt-meta-clone-time', 'rcx-message-header__time');
    clone.classList.remove('rp-xt-meta-src');
    clone.removeAttribute('id');
    meta.appendChild(clone);
  } else if (clone.textContent !== source.textContent) {
    clone.textContent = source.textContent;
  }
}

/**
 * @param {HTMLElement} bubble
 */
function tagSeenTicks(bubble) {
  const fromHeader = bubble.querySelector('.rcx-message-header .rcx-message-status-indicator');
  if (fromHeader instanceof HTMLElement && fromHeader.querySelector(CHECK_ICON_SEL)) {
    fromHeader.classList.add('rp-xt-seen-ticks');
    return;
  }
  const icons = bubble.querySelectorAll(CHECK_ICON_SEL);
  for (const icon of icons) {
    if (!(icon instanceof HTMLElement) || isMetaOwned(icon)) continue;
    icon.classList.add('rp-xt-seen-ticks');
    const parent = icon.parentElement;
    if (
      parent instanceof HTMLElement &&
      parent !== bubble &&
      !parent.classList.contains('rcx-message-header') &&
      !parent.classList.contains('rcx-message-body') &&
      parent.childElementCount <= 2
    ) {
      parent.classList.add('rp-xt-seen-ticks');
    }
    return;
  }
}

/**
 * @param {ParentNode} [root]
 */
export function processMessageMetaLayoutScope(root = document) {
  if (!xtBubbleMode()) return;

  const bubbles = root.querySelectorAll(BUBBLE_SEL);
  for (const bubble of bubbles) {
    if (!(bubble instanceof HTMLElement)) continue;

    tagSeenTicks(bubble);

    const timeSrc = findTimeSource(bubble);
    if (timeSrc) {
      let meta = bubble.querySelector(':scope > .rp-xt-bubble-meta');
      if (!(meta instanceof HTMLElement)) {
        meta = document.createElement('div');
        meta.className = 'rp-xt-bubble-meta';
        bubble.appendChild(meta);
      }
      meta.querySelector('.rp-xt-meta-clone-status')?.remove();
      syncTimeClone(timeSrc, meta);
    }

    const header = bubble.querySelector(':scope > .rcx-message-header');
    if (header instanceof HTMLElement) {
      const leftover = header.querySelector(
        '.rcx-message-header__name-container, .rcx-message-header__role, .rp-xt-seen-ticks',
      );
      header.style.display = leftover ? '' : 'none';
    }
  }
}
