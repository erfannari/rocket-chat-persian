import { MESSAGE_TYPES, STORAGE_KEYS } from '../shared/constants.js';
import {
  ensureTabReady,
  registerSiteModule,
  unregisterRocketPersianContentScripts,
} from '../shared/inject-content.js';
import { loadSettings } from '../shared/settings.js';

chrome.runtime.onInstalled.addListener(() => {
  unregisterRocketPersianContentScripts().catch(console.error);
});

chrome.runtime.onStartup.addListener(() => {
  unregisterRocketPersianContentScripts().catch(console.error);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status !== 'complete' || !tab.url) return;
  ensureInjected(tabId, tab.url).catch(() => {});
});

chrome.permissions.onAdded.addListener(() => {
  chrome.tabs.query({}).then((tabs) => {
    tabs.forEach((tab) => {
      if (tab.id && tab.url) ensureInjected(tab.id, tab.url).catch(() => {});
    });
  });
});

/**
 * @param {number} tabId
 * @param {string} url
 */
async function ensureInjected(tabId, url) {
  let origin;
  try {
    const parsed = new URL(url);
    origin = parsed.origin;
    if (!/^https?:$/i.test(parsed.protocol)) return;
  } catch {
    return;
  }

  const pattern = `${origin}/*`;
  const granted = await chrome.permissions.contains({ origins: [pattern] });
  if (!granted) return;

  await registerSiteModule(origin);
  await ensureTabReady(tabId, origin);
}

async function broadcastSettings(settings) {
  const tabs = await chrome.tabs.query({});
  await Promise.all(
    tabs.map(async (tab) => {
      if (!tab.id) return;
      try {
        await chrome.tabs.sendMessage(tab.id, {
          type: MESSAGE_TYPES.SETTINGS_UPDATED,
          settings,
        });
      } catch {
        // Content script not loaded on this tab
      }
    }),
  );
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    if (message?.type === MESSAGE_TYPES.ENABLE_ON_ORIGIN) {
      const pattern = `${message.origin}/*`;
      const granted = await chrome.permissions.contains({ origins: [pattern] });
      if (!granted) {
        sendResponse({ ok: false });
        return;
      }
      await registerSiteModule(message.origin);
      const tabId = message.tabId;
      if (tabId && message.url) {
        await ensureTabReady(tabId, message.origin);
      }
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === MESSAGE_TYPES.SETTINGS_UPDATED) {
      const settings = await loadSettings();
      await broadcastSettings(settings);
      sendResponse({ ok: true, settings });
      return;
    }

    if (message?.type === MESSAGE_TYPES.XT_SETTINGS_UPDATED && message.xt) {
      const tabs = await chrome.tabs.query({});
      await Promise.all(
        tabs.map(async (tab) => {
          if (!tab.id) return;
          try {
            await chrome.tabs.sendMessage(tab.id, {
              type: MESSAGE_TYPES.XT_SETTINGS_UPDATED,
              xt: message.xt,
            });
          } catch {
            /* no content script */
          }
        }),
      );
      sendResponse({ ok: true });
      return;
    }

    if (message?.type === MESSAGE_TYPES.GET_SETTINGS) {
      sendResponse({ settings: await loadSettings() });
      return;
    }
  })().catch((err) => {
    console.error('[Rocket Persian]', err);
    sendResponse({ ok: false, error: String(err) });
  });
  return true;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (![STORAGE_KEYS.jalaliDates, STORAGE_KEYS.rtlLayout, STORAGE_KEYS.persianFont].some((k) => changes[k])) {
    return;
  }
  loadSettings().then(broadcastSettings).catch(console.error);
});