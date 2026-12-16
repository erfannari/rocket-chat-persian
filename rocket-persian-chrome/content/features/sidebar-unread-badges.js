import { STYLE_IDS } from '../../shared/constants.js';

const CSS_URL = chrome.runtime.getURL('content/styles/sidebar-unread.css');
const ROOT_ATTR = 'data-rp-sidebar-unread';
const BADGE_CLASS = 'rp-sidebar-unread-badge';
const ITEM_SELECTOR = '#sidebar-region .rcx-sidebar-item, [data-qa="sidebar-region"] .rcx-sidebar-item, nav.rcx-sidebar--main .rcx-sidebar-item';
const UNREAD_COUNT_RE = /(\d+)\s*(?:unread|unreads|نخوانده|پیام جدید)/i;
const UNREAD_WORD_RE = /\bunread\b|نخوانده|پیام جدید/i;
const DM_HREF_RE = /\/(direct|d)(\/|$)/i;
const ROOM_HREF_RE = /\/(channel|group|team|live|c)(\/|$)/i;
const ROOM_ICON_RE = /icon--name-(hashtag|hash|lock|team|discussion|balloon|fillet)/i;
const DM_GROUP_RE = /direct\s*messages?|پیام[‌ ]?مستقیم/i;
const ROOM_GROUP_RE = /^(channels?|teams?|discussions?)\b/i;

let styleLink = null;
let enabled = false;
let mo = null;
let timer = 0;

function ensureStylesheet() {
  if (styleLink?.isConnected) return;
  styleLink = document.getElementById(STYLE_IDS.sidebarUnread);
  if (styleLink) return;
  styleLink = document.createElement('link');
  styleLink.id = STYLE_IDS.sidebarUnread;
  styleLink.rel = 'stylesheet';
  styleLink.href = CSS_URL;
  (document.head || document.documentElement).appendChild(styleLink);
}

function nativeBadge(item) {
  return item.querySelector(`.rcx-badge:not(.${BADGE_CLASS})`);
}

function injectedBadge(item) {
  return item.querySelector(`.${BADGE_CLASS}`);
}

function isHighlighted(item) {
  if (item.getAttribute('data-unread') === 'true') return true;
  if (item.classList.contains('rcx-sidebar-item--unread')) return true;
  return Boolean(
    item.querySelector(
      '.rcx-sidebar-item__title--highlighted, .rcx-sidebar-item__subtitle--highlighted, .rcx-sidebar-item__icon--highlighted',
    ),
  );
}

function labelText(item) {
  return `${item.getAttribute('aria-label') || ''} ${item.getAttribute('title') || ''}`.trim();
}

function isSelected(item) {
  return (
    item.classList.contains('rcx-sidebar-item--selected') ||
    item.classList.contains('rcx-item--selected') ||
    item.getAttribute('aria-current') === 'page'
  );
}

function itemHref(item) {
  return item.getAttribute('href') || item.querySelector('a[href]')?.getAttribute('href') || '';
}

function groupTitle(item) {
  const group = item.closest('.rcx-sidebar-collapse-group, .rcx-sidebar-accordion-item');
  const title = group?.querySelector(
    '.rcx-sidebar-collapse-group__title, .rcx-sidebar-accordion-item__title, .rcx-item-group-title',
  );
  return (title?.textContent || '').replace(/\s+/g, ' ').trim();
}

function isDirectMessage(item) {
  const href = itemHref(item);
  if (DM_HREF_RE.test(href)) return true;
  if (ROOM_HREF_RE.test(href)) return false;
  const heading = groupTitle(item);
  if (DM_GROUP_RE.test(heading)) return true;
  if (ROOM_GROUP_RE.test(heading)) return false;
  const icon = item.querySelector('[class*="icon--name-"]');
  if (icon && ROOM_ICON_RE.test(icon.className)) return false;
  return true;
}

function unreadCount(item) {
  if (isSelected(item)) return null;
  const native = nativeBadge(item);
  if (native) {
    const n = parseInt((native.textContent || '').replace(/[^\d]/g, ''), 10);
    if (Number.isFinite(n) && n > 0) return n;
  }
  const label = labelText(item);
  const counted = label.match(UNREAD_COUNT_RE);
  if (counted) return Number(counted[1]);
  if (UNREAD_WORD_RE.test(label) || isHighlighted(item)) return 0;
  return null;
}

function formatCount(n) {
  if (n <= 0) return '1';
  return n > 99 ? '99+' : String(n);
}

function ensureInjected(item, text, mark) {
  let badge = injectedBadge(item);
  if (!(badge instanceof HTMLElement)) {
    badge = document.createElement('span');
    badge.className = `rcx-badge rcx-badge--danger ${BADGE_CLASS}`;
    badge.setAttribute('aria-hidden', 'true');
  }
  if (badge.textContent !== text) badge.textContent = text;
  badge.classList.toggle(`${BADGE_CLASS}--mark`, mark);
  badge.classList.remove(`${BADGE_CLASS}--dot`);
  if (badge.parentElement !== item) item.appendChild(badge);
}

function placeBadge(item) {
  if (isDirectMessage(item)) item.setAttribute('data-rp-dm', 'true');
  else item.removeAttribute('data-rp-dm');

  if (isSelected(item)) {
    injectedBadge(item)?.remove();
    return;
  }

  const count = unreadCount(item);
  const native = nativeBadge(item);
  const dm = item.getAttribute('data-rp-dm') === 'true';

  if (count === null && !native) {
    injectedBadge(item)?.remove();
    return;
  }

  if (dm) {
    if (native) {
      injectedBadge(item)?.remove();
      return;
    }
    ensureInjected(item, formatCount(count ?? 1), false);
    return;
  }

  if (native) {
    injectedBadge(item)?.remove();
    return;
  }
  ensureInjected(item, '!', true);
}

function processSidebarUnread() {
  if (!enabled) return;
  document.querySelectorAll(ITEM_SELECTOR).forEach((item) => {
    if (!(item instanceof HTMLElement)) return;
    placeBadge(item);
  });
}

function schedule() {
  if (timer) return;
  timer = window.requestAnimationFrame(() => {
    timer = 0;
    processSidebarUnread();
  });
}

function observeSidebar() {
  if (mo) return;
  const root =
    document.querySelector('#sidebar-region') ||
    document.querySelector('[data-qa="sidebar-region"]') ||
    document.querySelector('nav.rcx-sidebar--main');
  if (!(root instanceof Node)) {
    window.setTimeout(() => {
      if (enabled && !mo) observeSidebar();
    }, 400);
    return;
  }
  mo = new MutationObserver(() => schedule());
  mo.observe(root, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ['aria-label', 'title', 'class', 'data-unread'],
  });
}

export function processSidebarUnreadScope() {
  processSidebarUnread();
}

export function enableSidebarUnreadBadges() {
  enabled = true;
  document.documentElement.setAttribute(ROOT_ATTR, 'true');
  ensureStylesheet();
  observeSidebar();
  processSidebarUnread();
}

export function disableSidebarUnreadBadges() {
  enabled = false;
  document.documentElement.removeAttribute(ROOT_ATTR);
  mo?.disconnect();
  mo = null;
  document.getElementById(STYLE_IDS.sidebarUnread)?.remove();
  styleLink = null;
  document.querySelectorAll(`.${BADGE_CLASS}`).forEach((el) => el.remove());
}
