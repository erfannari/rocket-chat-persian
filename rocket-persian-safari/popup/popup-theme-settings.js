/**
 * بخش تم راکت — ذخیره در chrome.storage.local.xt
 */

import { MESSAGE_TYPES } from '../shared/constants.js';

const XT_DEFAULTS = {
  enabled: false,
  theme: 'telegram-night',
  accent: '',
  bubbles: true,
  wall: 'none',
  density: 'cozy',
  fontSize: 13.5,
  radius: 12,
  avatar: 32,
  sidebarWidth: 272,
  clean: true,   // kept for stored settings; no longer shown in the popup
  fab: false,
  roundAvatars: true,
  __seen: true,
  __ver: 2,
};

/** Six palettes: 3 light, then 3 dark (3×2 grid). IDs are stable in storage. */
const THEMES = [
  { id: 'telegram-day', name: 'فجر', side: '#ffffff', chat: '#e6ebee', in: '#ffffff', out: '#effdde' },
  { id: 'sand', name: 'عسلی', side: '#fbf7f1', chat: '#f2ece2', in: '#ffffff', out: '#ffe8bf' },
  { id: 'pearl', name: 'مروارید', side: '#f7f8fc', chat: '#eceff5', in: '#ffffff', out: '#e7eefc' },
  { id: 'telegram-night', name: 'شب', side: '#17212b', chat: '#0e1621', in: '#182533', out: '#2b5278' },
  { id: 'midnight', name: 'کهکشان', side: '#0e1015', chat: '#08090d', in: '#171a22', out: '#3b2d63' },
  { id: 'ocean', name: 'ژرفا', side: '#0a2126', chat: '#06161a', in: '#103038', out: '#12666a' },
];

const ACCENTS = ['', '#3390ec', '#5288c1', '#8b5cf6', '#16a3a8', '#e5484d', '#f59e0b', '#10b981', '#ec4899', '#64748b'];

/** @type {typeof XT_DEFAULTS} */
let xtState = { ...XT_DEFAULTS };

/**
 * @returns {Promise<void>}
 */
export async function initThemePanel() {
  const stored = await chrome.storage.local.get(['xt']);
  const raw = stored.xt || {};
  xtState = { ...XT_DEFAULTS, ...raw };

  if (raw.__ver !== 2) {
    xtState = {
      ...xtState,
      fontSize: XT_DEFAULTS.fontSize,
      radius: XT_DEFAULTS.radius,
      avatar: XT_DEFAULTS.avatar,
      sidebarWidth: XT_DEFAULTS.sidebarWidth,
      __ver: 2,
    };
    await persistXt();
  } else if (!stored.xt) {
    await persistXt();
  }

  buildThemeCards();
  buildAccentSwatches();
  bindThemeControls();
  paintThemeUi();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.xt?.newValue) return;
    xtState = { ...XT_DEFAULTS, ...changes.xt.newValue };
    paintThemeUi();
  });
}

async function persistXt() {
  await chrome.storage.local.set({ xt: xtState });
}

function themeColor(id) {
  const map = {
    'telegram-day': '#3390ec',
    'telegram-night': '#5288c1',
    midnight: '#8b5cf6',
    ocean: '#16a3a8',
    sand: '#d98324',
    pearl: '#6574e8',
  };
  return map[id] || '#3390ec';
}

async function notifyXtOnActiveTab() {
  try {
    await chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.XT_SETTINGS_UPDATED,
      xt: xtState,
    });
  } catch {
    /* background may relay */
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.tabs.sendMessage(tab.id, {
        type: MESSAGE_TYPES.XT_SETTINGS_UPDATED,
        xt: xtState,
      });
    }
  } catch {
    /* tab has no content script yet */
  }
}

async function saveXt(patch) {
  xtState = { ...xtState, ...patch };
  await persistXt();
  paintThemeUi();
  await notifyXtOnActiveTab();
}

let rangePersistTimer = 0;

async function saveXtLive(patch) {
  xtState = { ...xtState, ...patch };
  paintThemeUi();
  await notifyXtOnActiveTab();
  window.clearTimeout(rangePersistTimer);
  rangePersistTimer = window.setTimeout(() => {
    void persistXt();
  }, 160);
}

function paintThemeUi() {
  const root = document.getElementById('theme-panel');
  const body = document.getElementById('theme-body');
  if (!root || !body) return;

  applyPopupChrome();
  root.dataset.disabled = xtState.enabled ? 'false' : 'true';

  const enabled = document.getElementById('theme-enabled');
  if (enabled) enabled.checked = !!xtState.enabled;

  document.getElementById('theme-bubbles').checked = !!xtState.bubbles;
  const roundAv = document.getElementById('theme-roundAvatars');
  if (roundAv) roundAv.checked = xtState.roundAvatars !== false;

  document.querySelectorAll('.theme-card').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.id === xtState.theme));
  });
  document.querySelectorAll('.accent-swatch').forEach((el) => {
    el.setAttribute('aria-pressed', String((el.dataset.v || '') === (xtState.accent || '')));
  });
  document.querySelectorAll('#theme-wall button').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.v === xtState.wall));
  });
  document.querySelectorAll('#theme-density button').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.v === xtState.density));
  });

  setRange('theme-radius', xtState.radius, 'px');
  setRange('theme-fontSize', xtState.fontSize, 'px');
  setRange('theme-avatar', xtState.avatar, 'px');
  setRange('theme-sidebarWidth', xtState.sidebarWidth, 'px');

  const accentInput = document.getElementById('theme-accent');
  if (accentInput) accentInput.value = xtState.accent || themeColor(xtState.theme);
}

const POPUP_DEFAULT_ACCENT = '#5b5ce2';

function applyPopupChrome() {
  const html = document.documentElement;
  if (!xtState.enabled) {
    html.removeAttribute('data-popup-skin');
    html.style.setProperty('--accent', POPUP_DEFAULT_ACCENT);
    return;
  }

  html.setAttribute('data-popup-skin', xtState.theme);
  html.style.setProperty('--accent', xtState.accent || themeColor(xtState.theme));
}

function setRange(id, value, suffix) {
  const input = document.getElementById(id);
  const out = document.getElementById(`${id}-out`);
  if (!input || !out) return;
  input.value = String(value);
  out.textContent = `${value}${suffix}`;
  const pct = ((Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100;
  input.style.setProperty('--fill', `${pct}%`);
}

function buildThemeCards() {
  const mount = document.getElementById('theme-themes');
  if (!mount || mount.childElementCount) return;

  THEMES.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'theme-card';
    b.dataset.id = t.id;
    b.title = t.name;

    const mini = document.createElement('div');
    mini.className = 'theme-mini';
    mini.style.background = t.chat;

    const side = document.createElement('div');
    side.className = 'theme-mini-side';
    side.style.background = t.side;

    const chat = document.createElement('div');
    chat.className = 'theme-mini-chat';
    chat.style.background = t.chat;

    const bin = document.createElement('div');
    bin.className = 'theme-bubble in';
    bin.style.background = t.in;
    const bout = document.createElement('div');
    bout.className = 'theme-bubble out';
    bout.style.background = t.out;
    chat.append(bin, bout);
    mini.append(side, chat);

    const name = document.createElement('span');
    name.className = 'theme-name';
    name.textContent = t.name;

    b.append(mini, name);
    b.addEventListener('click', () => saveXt({ theme: t.id, enabled: true }));
    mount.append(b);
  });
}

function buildAccentSwatches() {
  const mount = document.getElementById('theme-accents');
  if (!mount || mount.childElementCount) return;

  ACCENTS.forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'accent-swatch';
    b.dataset.v = c;
    b.title = c || 'پیش‌فرض تم';
    b.style.background = c ? c : 'conic-gradient(#3390ec, #8b5cf6, #16a3a8, #ec4899, #3390ec)';
    b.addEventListener('click', () => saveXt({ accent: c, enabled: true }));
    mount.append(b);
  });
}

function bindThemeControls() {
  document.getElementById('theme-enabled')?.addEventListener('change', (e) => {
    saveXt({ enabled: e.target.checked });
  });
  document.getElementById('theme-bubbles')?.addEventListener('change', (e) => {
    saveXt({ bubbles: e.target.checked });
  });
  document.getElementById('theme-roundAvatars')?.addEventListener('change', (e) => {
    saveXt({ roundAvatars: e.target.checked });
  });
  document.getElementById('theme-accent')?.addEventListener('input', (e) => {
    saveXt({ accent: e.target.value, enabled: true });
  });
  document.getElementById('theme-accent-reset')?.addEventListener('click', () => {
    saveXt({ accent: '' });
  });
  document.getElementById('theme-reset')?.addEventListener('click', async () => {
    xtState = { ...XT_DEFAULTS };
    await persistXt();
    paintThemeUi();
  });

  document.querySelectorAll('#theme-wall button').forEach((el) => {
    el.addEventListener('click', () => saveXt({ wall: el.dataset.v }));
  });
  document.querySelectorAll('#theme-density button').forEach((el) => {
    el.addEventListener('click', () => saveXt({ density: el.dataset.v }));
  });

  ['theme-radius', 'theme-fontSize', 'theme-avatar', 'theme-sidebarWidth'].forEach((id) => {
    document.getElementById(id)?.addEventListener('input', (e) => {
      const key = id.replace('theme-', '');
      saveXtLive({ [key]: Number(e.target.value) });
    });
  });
}