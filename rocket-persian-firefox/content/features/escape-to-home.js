const HOME_PATH = '/home';
const ROOM_PATH_RE = /^\/(direct|channel|group|team|live|d|c)(\/|$)/i;
const HOME_LINK_SELECTOR = [
  'a[href="/home"]',
  'a[href$="/home"]',
  'nav.rcx-navbar a[href*="/home"]',
  '[data-qa="sidebar-home"] a',
  'button[title="Home"]',
  'button[aria-label="Home"]',
].join(', ');
const OVERLAY_SELECTOR = [
  '[role="dialog"]:not([aria-hidden="true"])',
  '.rcx-modal',
  '.rcx-modal__inner',
  '[role="menu"]:not([hidden])',
  '.rcx-dropdown__box',
  '[data-floating-ui-portal]',
].join(', ');

let enabled = false;

function isHome() {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  return path === HOME_PATH;
}

function isInChat() {
  if (isHome()) return false;
  if (ROOM_PATH_RE.test(location.pathname)) return true;
  return Boolean(
    document.querySelector('[data-qa-rc-room], .rcx-room-body, footer[aria-label="Room composer"], .messages-box'),
  );
}

function hasBlockingOverlay() {
  if (document.documentElement.getAttribute('data-xt-editing') === 'on') return true;
  const overlay = document.querySelector(OVERLAY_SELECTOR);
  if (!(overlay instanceof HTMLElement)) return false;
  const style = getComputedStyle(overlay);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

function goHome() {
  if (isHome()) return;
  const link = document.querySelector(HOME_LINK_SELECTOR);
  if (link instanceof HTMLElement) {
    link.click();
    return;
  }
  try {
    const router = globalThis.FlowRouter;
    if (router && typeof router.go === 'function') {
      router.go(HOME_PATH);
      return;
    }
  } catch {
    /* ignore */
  }
  location.assign(HOME_PATH);
}

/**
 * @param {KeyboardEvent} event
 */
function onKeyDown(event) {
  if (!enabled) return;
  if (event.key !== 'Escape' && event.key !== 'Esc') return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.defaultPrevented) return;
  if (event.repeat) return;
  if (hasBlockingOverlay()) return;
  if (!isInChat()) return;
  event.preventDefault();
  event.stopPropagation();
  goHome();
}

export function enableEscapeToHome() {
  if (enabled) return;
  enabled = true;
  document.addEventListener('keydown', onKeyDown, true);
}

export function disableEscapeToHome() {
  enabled = false;
  document.removeEventListener('keydown', onKeyDown, true);
}
