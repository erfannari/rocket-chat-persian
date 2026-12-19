import { EXTENSION_VERSION, MESSAGE_TYPES } from '../shared/constants.js';
import { ensureTabReady, probeTabConnection, registerSiteModule } from '../shared/inject-content.js';
import { loadSettings, saveSettings } from '../shared/settings.js';
import { initThemePanel } from './popup-theme-settings.js';

const els = {
  statusText: document.getElementById('status-text'),
  statusDot: document.getElementById('status-dot'),
  inactivePanel: document.getElementById('inactive-panel'),
  inactiveMessage: document.getElementById('inactive-message'),
  enableBtn: document.getElementById('btn-enable-origin'),
  features: document.getElementById('features'),
  featureToggles: document.getElementById('feature-toggles'),
  toggleExtension: document.getElementById('toggle-extension'),
  toggleFont: document.getElementById('toggle-font'),
  toggleJalali: document.getElementById('toggle-jalali'),
  toggleRtl: document.getElementById('toggle-rtl'),
  version: document.getElementById('version'),
  footerStatus: document.getElementById('footer-status'),
};

/** @type {chrome.tabs.Tab | undefined} */
let activeTab;

init().catch((err) => {
  console.error(err);
  setStatus('خطا در بارگذاری افزونه', 'inactive');
});

async function init() {
  els.version.textContent = `نسخه ${EXTENSION_VERSION.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]).replace(/\./g, '٫')}`;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab;

  const settings = await loadSettings();
  applySettingsToUi(settings);

  const context = await evaluateTabContext(tab);
  updateContextUi(context);

  bindToggles();
  await initThemePanel();
  els.enableBtn?.addEventListener('click', () => enableOnCurrentOrigin().catch(console.error));

  void refreshContextWhenReady(tab, settings);
}

function applySettingsToUi(settings) {
  els.toggleExtension.checked = settings.extensionEnabled;
  els.toggleFont.checked = settings.persianFont;
  els.toggleJalali.checked = settings.jalaliDates;
  els.toggleRtl.checked = settings.rtlLayout;
  els.featureToggles?.classList.toggle('is-disabled', !settings.extensionEnabled);
}

function bindToggles() {
  const broadcast = async (settings) => {
    applySettingsToUi(settings);
    await chrome.runtime.sendMessage({ type: MESSAGE_TYPES.SETTINGS_UPDATED });
    if (activeTab?.id) {
      try {
        await chrome.tabs.sendMessage(activeTab.id, {
          type: MESSAGE_TYPES.SETTINGS_UPDATED,
          settings,
        });
      } catch {
        await tryInjectAndNotify(settings);
      }
    }
  };

  const onFeatureChange = async () => {
    const settings = await saveSettings({
      persianFont: els.toggleFont.checked,
      jalaliDates: els.toggleJalali.checked,
      rtlLayout: els.toggleRtl.checked,
    });
    await broadcast(settings);
  };

  const onMasterChange = async () => {
    const settings = await saveSettings({ extensionEnabled: els.toggleExtension.checked });
    applySettingsToUi(settings);
    if (!settings.extensionEnabled) {
      setStatus('افزونه خاموش', 'inactive');
      els.footerStatus.textContent = 'خاموش';
    } else {
      setStatus('در حال راه‌اندازی…', 'active');
      els.footerStatus.textContent = 'در حال اتصال';
    }
    await broadcast(settings);
    await reloadActiveTabForMasterToggle();
  };

  els.toggleExtension.addEventListener('change', () => onMasterChange());
  els.toggleFont.addEventListener('change', () => onFeatureChange());
  els.toggleJalali.addEventListener('change', () => onFeatureChange());
  els.toggleRtl.addEventListener('change', () => onFeatureChange());
}

/** بعد از خاموش/روشن کل افزونه، تب Rocket.Chat را یک‌بار رفرش می‌کند. */
async function reloadActiveTabForMasterToggle() {
  if (!activeTab?.id || !activeTab.url) return;

  let url;
  try {
    url = new URL(activeTab.url);
  } catch {
    return;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const pattern = `${url.origin}/*`;
  if (!(await chrome.permissions.contains({ origins: [pattern] }))) return;

  try {
    await chrome.tabs.reload(activeTab.id);
  } catch {
    // popup may close before reload finishes
  }
}

async function tryInjectAndNotify(settings) {
  if (!activeTab?.id || !activeTab.url) return;
  const origin = new URL(activeTab.url).origin;
  const pattern = `${origin}/*`;
  if (!(await chrome.permissions.contains({ origins: [pattern] }))) return;
  const ready = await ensureContentScriptConnected(activeTab);
  if (!ready) return;
  try {
    await chrome.tabs.sendMessage(activeTab.id, {
      type: MESSAGE_TYPES.SETTINGS_UPDATED,
      settings,
    });
  } catch {
    // ignore
  }
}

/**
 * @param {chrome.tabs.Tab} tab
 * @returns {Promise<boolean>}
 */
async function ensureContentScriptConnected(tab) {
  if (!tab?.id || !tab.url) return false;

  let origin;
  try {
    origin = new URL(tab.url).origin;
  } catch {
    return false;
  }

  if (!(await chrome.permissions.contains({ origins: [`${origin}/*`] }))) {
    return false;
  }

  await registerSiteModule(origin);
  return ensureTabReady(tab.id, origin);
}

/**
 * Called straight from the enable button's click listener.
 *
 * Firefox only allows `permissions.request` to be invoked synchronously from the
 * user-input handler; any earlier `await` (even a harmless `permissions.contains`)
 * drops the gesture and the request rejects with "permissions.request may only
 * be called from a user input handler" — which surfaced in the popup as
 * «خطا در درخواست دسترسی». Chrome tolerates the await, so this only broke on Firefox.
 *
 * So: validate synchronously, start the request immediately, then continue async.
 * Requesting an origin that is already granted resolves true without a prompt.
 */
function enableOnCurrentOrigin() {
  if (!activeTab?.url || !activeTab.id) return Promise.resolve();
  const tab = activeTab;

  let url;
  try {
    url = new URL(tab.url);
  } catch {
    setStatus('آدرس این صفحه معتبر نیست', 'inactive');
    return Promise.resolve();
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    setStatus('فقط آدرس‌های http و https پشتیبانی می‌شوند', 'inactive');
    return Promise.resolve();
  }

  const pattern = `${url.origin}/*`;

  let request;
  try {
    request = chrome.permissions.request({ origins: [pattern] });
  } catch (err) {
    console.error(err);
    setStatus('خطا در درخواست دسترسی', 'inactive');
    return Promise.resolve();
  }

  return finishOriginEnable({ tab, url, pattern, request });
}

/**
 * @param {{ tab: chrome.tabs.Tab, url: URL, pattern: string, request: Promise<boolean> }} params
 */
async function finishOriginEnable({ tab, url, pattern, request }) {
  let granted = false;
  try {
    granted = await request;
  } catch (err) {
    console.error(err);
    setStatus('خطا در درخواست دسترسی', 'inactive');
    return;
  }

  if (!granted) {
    setStatus('دسترسی به سایت تأیید نشد', 'inactive');
    return;
  }

  await registerSiteModule(url.origin);

  try {
    await chrome.runtime.sendMessage({
      type: MESSAGE_TYPES.ENABLE_ON_ORIGIN,
      origin: url.origin,
      url: url.href,
      tabId: tab.id,
    });
  } catch (err) {
    console.error(err);
    setStatus('خطا در اتصال به پس‌زمینه افزونه', 'inactive');
    return;
  }

  let connected = await ensureContentScriptConnected(tab);
  if (!connected) {
    await chrome.tabs.reload(tab.id);
    await new Promise((r) => setTimeout(r, 1200));
    connected = await ensureContentScriptConnected(tab);
  }
  if (connected) {
    const settings = await loadSettings();
    try {
      await chrome.tabs.sendMessage(tab.id, {
        type: MESSAGE_TYPES.SETTINGS_UPDATED,
        settings,
      });
    } catch (err) {
      console.error(err);
    }
  } else {
    setStatus('صفحه را یک‌بار رفرش کنید و دوباره امتحان کنید', 'inactive');
  }

  const context = await evaluateTabContext(tab);
  updateContextUi(context);
}

/**
 * @param {chrome.tabs.Tab | undefined} tab
 * @param {import('../shared/settings.js').FeatureSettings} settings
 */
async function refreshContextWhenReady(tab, settings) {
  if (!tab?.id || !tab.url || !settings.extensionEnabled) return;

  let origin;
  try {
    origin = new URL(tab.url).origin;
  } catch {
    return;
  }

  const pattern = `${origin}/*`;
  if (!(await chrome.permissions.contains({ origins: [pattern] }))) return;

  const ready = await ensureTabReady(tab.id, origin);
  if (!ready) return;

  const context = await evaluateTabContext(tab);
  updateContextUi(context);
}

/**
 * @param {chrome.tabs.Tab | undefined} tab
 */
async function evaluateTabContext(tab) {
  if (!tab?.id || !tab.url || tab.url.startsWith('chrome://')) {
    return { rocketChat: false, injected: false, canEnable: false };
  }

  let originPattern;
  try {
    originPattern = `${new URL(tab.url).origin}/*`;
  } catch {
    return { rocketChat: false, injected: false, canEnable: false };
  }

  const hasPermission = await chrome.permissions.contains({ origins: [originPattern] });

  if (!hasPermission) {
    return { rocketChat: null, injected: false, canEnable: true };
  }

  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const doc = document;
        const path = location.pathname || '';
        const isRc =
          Boolean(doc.querySelector('#rocket-chat, #sidebar-region, [data-qa="sidebar-region"]')) ||
          Boolean(doc.querySelector('nav.rcx-sidebar--main, nav.rcx-navbar')) ||
          Boolean(doc.querySelector('footer[aria-label="Room composer"], footer[aria-label="Thread composer"]')) ||
          Boolean(doc.querySelector('div.messages-box, .rcx-room-body, [data-qa-rc-room]')) ||
          Boolean(doc.querySelector('[data-qa-type="message"], li.rcx-message')) ||
          Boolean(doc.querySelector('meta[name="application-name"][content*="Rocket.Chat"]')) ||
          Boolean(doc.querySelector('script#scripts, script[src*="rocketchat"]')) ||
          (/^\/(home|directory|account|omnichannel|admin|marketplace|direct|channel|group|team|live)(\/|$)/i.test(path) &&
            Boolean(doc.querySelector('[class*="rcx-"]'))) ||
          Boolean(window.__meteor_runtime_config__ || window.RocketChat);
        return { rocketChat: isRc };
      },
    });
    const rocketChat = Boolean(result?.result?.rocketChat);
    if (rocketChat) {
      let origin;
      try {
        origin = new URL(tab.url).origin;
      } catch {
        return { rocketChat: true, injected: false, ready: false, canEnable: true };
      }
      const { attached, ready } = await probeTabConnection(tab.id, origin);
      return { rocketChat: true, injected: attached, ready, canEnable: true };
    }
    return { rocketChat: false, injected: false, ready: false, canEnable: true };
  } catch {
    return { rocketChat: false, injected: false, canEnable: true };
  }
}

/**
 * @param {{ rocketChat: boolean | null, injected: boolean, ready?: boolean, canEnable: boolean }} context
 */
function updateContextUi(context) {
  if (context.rocketChat === false) {
    setStatus('تنظیمات سراسری', 'inactive');
    els.inactivePanel.classList.remove('hidden');
    els.inactiveMessage.textContent = 'این افزونه روی این صفحه فعال نیست. تغییرات روی تب‌های Rocket.Chat اعمال می‌شود.';
    els.enableBtn.classList.add('hidden');
    els.features.classList.remove('is-disabled');
    els.footerStatus.textContent = 'غیرفعال در این صفحه';
    return;
  }

  if (context.rocketChat === null) {
    setStatus('نیازمند دسترسی سایت', 'inactive');
    els.inactivePanel.classList.remove('hidden');
    els.inactiveMessage.textContent = 'برای اعمال خودکار روی این سرور Rocket.Chat، دسترسی را فعال کنید.';
    els.enableBtn.classList.remove('hidden');
    els.features.classList.remove('is-disabled');
    els.footerStatus.textContent = 'نیازمند دسترسی';
    return;
  }

  els.inactivePanel.classList.add('hidden');
  els.enableBtn.classList.add('hidden');
  els.features.classList.remove('is-disabled');
  if (context.injected) {
    if (!els.toggleExtension?.checked) {
      setStatus('افزونه خاموش', 'inactive');
      els.footerStatus.textContent = 'خاموش';
    } else if (context.ready === false) {
      setStatus('Rocket.Chat شناسایی شد — در حال بارگذاری افزونه', 'active');
      els.footerStatus.textContent = 'در حال اتصال';
    } else {
      setStatus('فعال روی این گفتگو', 'active');
      els.footerStatus.textContent = 'فعال';
    }
  } else {
    setStatus('Rocket.Chat شناسایی شد — در حال بارگذاری افزونه', 'active');
    els.footerStatus.textContent = 'در حال اتصال';
  }
}

function setStatus(text, mode) {
  els.statusText.textContent = text;
  els.statusDot.classList.remove('is-active', 'is-inactive');
  els.statusDot.classList.add(mode === 'active' ? 'is-active' : 'is-inactive');
}