/**
 * بخش تم راکت — ذخیره در chrome.storage.local.xt
 */

import { MESSAGE_TYPES, XT_WALL_IMAGE_KEY } from '../shared/constants.js';
import { DESIGN_STYLES, normalizeDesignStyle } from '../shared/design-styles.js';
import { isWallImageDataUrl } from '../shared/wall-image.js';

const XT_DEFAULTS = {
  enabled: false,
  designStyle: 'classic',
  theme: 'telegram-night',
  accent: '',
  bubbles: true,
  wall: 'none',
  wallImage: '',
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

/** Active tab when the popup opened — used so file-pick executeScript stays in the click gesture. */
let activeTabId = null;

/**
 * @returns {Promise<void>}
 */
export async function initThemePanel() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTabId = tab?.id ?? null;
  } catch {
    activeTabId = null;
  }
  const stored = await chrome.storage.local.get(['xt', XT_WALL_IMAGE_KEY]);
  const raw = stored.xt || {};
  xtState = {
    ...XT_DEFAULTS,
    ...raw,
    designStyle: normalizeDesignStyle(raw.designStyle),
    wallImage: typeof stored[XT_WALL_IMAGE_KEY] === 'string' ? stored[XT_WALL_IMAGE_KEY] : raw.wallImage || '',
  };

  if (isWallImageDataUrl(xtState.wallImage) && !stored[XT_WALL_IMAGE_KEY]) {
    await persistXt();
  }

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

  buildDesignStyleCards();
  buildThemeCards();
  buildAccentSwatches();
  bindThemeControls();
  paintThemeUi();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (!changes.xt?.newValue && changes[XT_WALL_IMAGE_KEY] === undefined) return;
    const base = changes.xt?.newValue ? { ...XT_DEFAULTS, ...changes.xt.newValue } : { ...xtState };
    void chrome.storage.local.get([XT_WALL_IMAGE_KEY]).then((imgStore) => {
      xtState = {
        ...base,
        designStyle: normalizeDesignStyle(base.designStyle),
        wallImage:
          typeof imgStore[XT_WALL_IMAGE_KEY] === 'string'
            ? imgStore[XT_WALL_IMAGE_KEY]
            : base.wallImage || '',
      };
      paintThemeUi();
    });
  });
}

async function persistXt() {
  const { wallImage, ...xtBlob } = xtState;
  const payload = { xt: { ...xtBlob, wallImage: '' } };
  payload[XT_WALL_IMAGE_KEY] = isWallImageDataUrl(wallImage) ? wallImage.trim() : '';
  try {
    await chrome.storage.local.set(payload);
  } catch {
    window.alert('تصویر پس‌زمینه ذخیره نشد (حجم زیاد). عکس کوچک‌تری انتخاب کنید.');
    xtState = { ...xtState, wallImage: '' };
    payload[XT_WALL_IMAGE_KEY] = '';
    await chrome.storage.local.set(payload);
  }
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
  /** Content scripts reload full theme state from storage (wall image is too large to message). */
  try {
    await chrome.runtime.sendMessage({ type: MESSAGE_TYPES.XT_SETTINGS_UPDATED });
  } catch {
    /* background may relay */
  }
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      await chrome.tabs.sendMessage(tab.id, { type: MESSAGE_TYPES.XT_SETTINGS_UPDATED });
    }
  } catch {
    /* tab has no content script yet */
  }
}

/**
 * Popup dies when the OS file dialog opens, so the picker lives in the Rocket.Chat tab.
 * executeScript keeps the user gesture; sendMessage is fallback if scripting is blocked.
 */
function startChatWallPickInTab() {
  const tabId = activeTabId;
  if (!tabId) {
    window.alert('اول صفحهٔ راکت‌چت را باز کنید.');
    return;
  }
  chrome.scripting.executeScript(
    {
      target: { tabId },
      func: () => {
        const pick = globalThis.__xtPickChatWallImage;
        if (typeof pick !== 'function') return { ok: false };
        void pick();
        return { ok: true };
      },
    },
    (results) => {
      if (!chrome.runtime.lastError && results?.[0]?.result?.ok) return;
      chrome.tabs.sendMessage(tabId, { type: MESSAGE_TYPES.PICK_CHAT_WALL_IMAGE }, () => {
        if (chrome.runtime.lastError) {
          window.alert('افزونه روی این تب فعال نیست. صفحهٔ راکت‌چت را باز کنید و دوباره تلاش کنید.');
        }
      });
    },
  );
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

  document.querySelectorAll('.design-style-card').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.id === normalizeDesignStyle(xtState.designStyle)));
  });
  document.querySelectorAll('.theme-card').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.id === xtState.theme));
  });
  document.querySelectorAll('.accent-swatch').forEach((el) => {
    el.setAttribute('aria-pressed', String((el.dataset.v || '') === (xtState.accent || '')));
  });
  const wallImageActive = isWallImageDataUrl(xtState.wallImage);
  document.querySelectorAll('#theme-wall button').forEach((el) => {
    if (wallImageActive) {
      el.setAttribute('aria-pressed', 'false');
    } else {
      el.setAttribute('aria-pressed', String(el.dataset.v === xtState.wall));
    }
  });
  document.querySelectorAll('#theme-density button').forEach((el) => {
    el.setAttribute('aria-pressed', String(el.dataset.v === xtState.density));
  });

  setRange('theme-radius', xtState.radius, 'px');
  setRange('theme-fontSize', xtState.fontSize, 'px');
  setRange('theme-avatar', xtState.avatar, 'px');
  setRange('theme-sidebarWidth', xtState.sidebarWidth, 'px');

  paintWallImageUi();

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

function paintWallImageUi() {
  const preview = document.getElementById('theme-wall-image-preview');
  const removeBtn = document.getElementById('theme-wall-image-remove');
  const img = isWallImageDataUrl(xtState.wallImage) ? xtState.wallImage.trim() : '';
  if (preview instanceof HTMLImageElement) {
    if (img) {
      preview.src = img;
      preview.hidden = false;
    } else {
      preview.removeAttribute('src');
      preview.hidden = true;
    }
  }
  if (removeBtn instanceof HTMLButtonElement) removeBtn.hidden = !img;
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

function buildDesignStyleCards() {
  const mount = document.getElementById('theme-design-styles');
  if (!mount || mount.childElementCount) return;

  DESIGN_STYLES.forEach((style) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'design-style-card';
    b.dataset.id = style.id;
    b.title = style.desc;

    const preview = document.createElement('div');
    preview.className = `design-style-preview design-style-preview--${style.id}`;

    const name = document.createElement('span');
    name.className = 'design-style-name';
    name.textContent = style.name;

    const desc = document.createElement('span');
    desc.className = 'design-style-desc';
    desc.textContent = style.desc;

    b.append(preview, name, desc);
    b.addEventListener('click', () => saveXt({ designStyle: style.id, enabled: true }));
    mount.append(b);
  });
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
    el.addEventListener('click', () => saveXt({ wall: el.dataset.v, wallImage: '' }));
  });

  document.getElementById('theme-wall-image-pick')?.addEventListener('click', () => {
    startChatWallPickInTab();
  });
  document.getElementById('theme-wall-image-remove')?.addEventListener('click', () => {
    saveXt({ wallImage: '' });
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