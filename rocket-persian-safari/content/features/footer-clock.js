import { STYLE_IDS } from '../../shared/constants.js';
import { toPersianDigits } from './jalali-lib.js';

const FOOTER_CLOCK_CSS_URL = chrome.runtime.getURL('content/styles/footer-clock.css');

let footerClockStyleLink = null;

function ensureStylesheet() {
  if (footerClockStyleLink?.isConnected) return;
  footerClockStyleLink = document.getElementById(STYLE_IDS.footerClock);
  if (footerClockStyleLink) return;
  footerClockStyleLink = document.createElement('link');
  footerClockStyleLink.id = STYLE_IDS.footerClock;
  footerClockStyleLink.rel = 'stylesheet';
  footerClockStyleLink.href = FOOTER_CLOCK_CSS_URL;
  footerClockStyleLink.dataset.rpFooterClock = 'true';
  (document.head || document.documentElement).appendChild(footerClockStyleLink);
}

/**
 * Always-on footer clock: greeting + live Jalali date/time, appended to the
 * sidebar footer (the "Powered by Rocket.Chat" block) in every navigation state.
 * No settings, no toggle — it mounts whenever the extension is active.
 */

const CLOCK_ID = 'rp-footer-clock';
const WELCOME_ID = 'rp-footer-welcome';
const CLOCK_ATTR = 'data-rp-footer-clock';
const SEGMENT_ATTR = 'data-rp-footer-segment';

// Host on the footer itself (not its branding child): the telegram-style theme's
// "clean" mode hides .rcx-sidebar-footer__content with display:none, which would
// hide the clock too. The footer element stays visible in every mode.
const FOOTER_SELECTORS = ['.rcx-sidebar-footer', '.rcx-sidebar-footer__content'];

const clockState = {
  mounted: false,
  timer: null,
  segment: null,
  username: '',
  footer: null,
};

function isVisible(el) {
  return Boolean(el && el.getClientRects().length > 0);
}

function resolveFooterContent() {
  for (const sel of FOOTER_SELECTORS) {
    const el = document.querySelector(sel);
    if (el && isVisible(el)) return el;
  }
  return null;
}

/**
 * Current user's display name, without depending on Rocket.Chat internals:
 * 1) our own latest message header (data-username on .rcx-message-header__name)
 * 2) the account box in the sidebar
 * 3) anything carrying data-username
 * Falls back to a localisation-neutral greeting.
 */
export function resolveCurrentUsername() {
  for (const sel of [
    '[data-xt-theme] [data-own="true"] .rcx-message-header__name[data-username]',
    '.rcx-message[data-own="true"] .rcx-message-header__name[data-username]',
    '.rcx-sidebar .rcx-avatar[data-username]',
    '.rcx-sidebar [data-username]',
    '[data-username]',
  ]) {
    const el = document.querySelector(sel);
    const name = el?.getAttribute('data-username')?.trim();
    if (name) return name;
  }
  return '';
}

function formatPersianClock(now) {
  try {
    const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      numberingSystem: 'arabext',
    });
    return fmt.format(now).replace(/\u200f/g, '').replace(/\s+/g, ' ').trim();
  } catch {
    return toPersianDigits(now.toLocaleString('fa-IR'));
  }
}

function ensureStructure() {
  const host = resolveFooterContent();
  if (!host) return null;

  const welcome = host.querySelector(`#${WELCOME_ID}`);
  const clock = host.querySelector(`#${CLOCK_ID}`);
  if (welcome && clock) {
    clockState.footer = host;
    return host;
  }
  if (welcome) welcome.remove();
  if (clock) clock.remove();

  const segment = document.createElement('div');
  segment.setAttribute(SEGMENT_ATTR, 'true');
  segment.setAttribute('dir', 'rtl');
  segment.setAttribute('lang', 'fa');
  const welcomeEl = document.createElement('div');
  welcomeEl.id = WELCOME_ID;
  const clockEl = document.createElement('div');
  clockEl.id = CLOCK_ID;
  segment.append(welcomeEl, clockEl);
  host.appendChild(segment);
  clockState.footer = host;
  return host;
}

function renderSegment() {
  const segment = clockState.footer?.querySelector(`[${SEGMENT_ATTR}]`);
  if (!segment) return;
  const welcomeEl = segment.querySelector(`#${WELCOME_ID}`);
  const clockEl = segment.querySelector(`#${CLOCK_ID}`);
  if (!welcomeEl || !clockEl) return;

  const name = clockState.username || resolveCurrentUsername();
  if (name) clockState.username = name;
  welcomeEl.textContent = name ? `${name} خوش آمدید` : 'خوش آمدید';
  clockEl.textContent = formatPersianClock(new Date());
}

function startTimer() {
  if (clockState.timer) return;
  renderSegment();
  clockState.timer = setInterval(renderSegment, 1000);
}

function stopTimer() {
  if (clockState.timer) {
    clearInterval(clockState.timer);
    clockState.timer = null;
  }
}

export function enableFooterClock() {
  document.documentElement.setAttribute(CLOCK_ATTR, 'true');
  mountFooterClock();
}

export function disableFooterClock() {
  unmountFooterClock();
}

export function mountFooterClock() {
  ensureStylesheet();
  const hadFooter = Boolean(clockState.footer);
  const host = ensureStructure();
  if (!host) {
    stopTimer();
    clockState.footer = null;
    return;
  }
  if (!clockState.mounted || !hadFooter) {
    startTimer();
  }
  clockState.mounted = true;
  clockState.segment = host.querySelector(`[${SEGMENT_ATTR}]`);
  renderSegment();
}

export function processFooterClockScope() {
  clockState.username = resolveCurrentUsername() || clockState.username;
  if (resolveFooterContent()) {
    mountFooterClock();
    return;
  }
  stopTimer();
  clockState.footer = null;
  clockState.mounted = false;
  clockState.segment = null;
}

export function unmountFooterClock() {
  stopTimer();
  document.getElementById(STYLE_IDS.footerClock)?.remove();
  footerClockStyleLink = null;
  document.querySelectorAll(`#${CLOCK_ID}, #${WELCOME_ID}`).forEach((el) => el.remove());
  document.querySelectorAll(`[${SEGMENT_ATTR}]`).forEach((el) => el.remove());
  document.documentElement.removeAttribute(CLOCK_ATTR);
  clockState.mounted = false;
  clockState.footer = null;
  clockState.segment = null;
  clockState.username = '';
}

export function isFooterClockMounted() {
  return clockState.mounted && Boolean(document.getElementById(CLOCK_ID));
}