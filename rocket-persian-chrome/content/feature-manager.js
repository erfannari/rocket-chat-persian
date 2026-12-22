import { DOM_ATTR, MESSAGE_TYPES, XT_WALL_IMAGE_KEY } from '../shared/constants.js';
import { loadXtFromChromeStorage } from '../shared/xt-storage.js';
import { isExtensionContextValid } from '../shared/extension-context.js';
import { loadSettings } from '../shared/settings.js';
import { detectRocketChat } from './adapters/rocket-chat-selectors.js';
import {
  disableJalaliDates,
  enableJalaliDates,
  processJalaliScope,
  processJalaliScrollTick,
} from './features/jalali-dates.js';
import { disableMidnightMessenger, enableMidnightMessenger } from './features/midnight-messenger.js';
import { applyXtThemePatch, disableXtTheme, enableXtTheme, isXtThemeEnabled } from './features/xt-theme.js';
import { disablePersianFont, enablePersianFont } from './features/persian-font.js';
import { disableRtlLayout, enableRtlLayout, processRtlLayoutScope } from './features/rtl-layout.js';
import { processUnreadMessagesBarScope } from './features/unread-messages-bar.js';
import { disableFooterClock, enableFooterClock, processFooterClockScope } from './features/footer-clock.js';
import { disableMessageCopy, enableMessageCopy, processMessageCopyScope } from './features/message-copy.js';
import {
  disableSidebarUnreadBadges,
  enableSidebarUnreadBadges,
  processSidebarUnreadScope,
} from './features/sidebar-unread-badges.js';
import { processPinnedMessageLayoutScope } from './features/pinned-messages.js';
import { disableEscapeToHome, enableEscapeToHome } from './features/escape-to-home.js';
import { disableClock24h, enableClock24h, processClock24hScope } from './features/clock-24h.js';
import { processMessageMetaLayoutScope } from './features/message-meta-layout.js';
import { pickChatWallImage } from './features/chat-wall.js';
import { startChatObserver, stopChatObserver } from './observer.js';

/** @type {import('../shared/settings.js').FeatureSettings | null} */
let currentSettings = null;
let initialized = false;
let listenersBound = false;
/** @type {boolean} cached from storage when visual theme is applied */
let xtThemeActive = false;

export async function bootstrapContent() {
  if (!isExtensionContextValid()) return;
  if (!detectRocketChat()) return;

  if (initialized && !globalThis.__rocketPersianReady) {
    stopChatObserver();
    initialized = false;
  }

  if (listenersBound === false) {
    listenForUpdates();
    listenersBound = true;
  }

  try {
    currentSettings = await loadSettings();
  } catch (err) {
    if (!isExtensionContextValid()) throw err;
    console.warn('[Rocket Persian] تنظیمات بارگذاری نشد؛ از پیش‌فرض استفاده می‌شود.', err);
    currentSettings = { extensionEnabled: true, persianFont: false, jalaliDates: false, rtlLayout: false };
  }

  await applySettingsState(currentSettings);
}

function listenForUpdates() {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === MESSAGE_TYPES.SETTINGS_UPDATED) {
      void applySettingsState(message.settings).then(() => sendResponse({ ok: true }));
      return true;
    }
    if (message?.type === MESSAGE_TYPES.XT_SETTINGS_UPDATED) {
      void (async () => {
        if (!currentSettings?.extensionEnabled) {
          sendResponse({ ok: false });
          return;
        }
        const xtNotify = await loadXtFromChromeStorage().catch(() => message.xt || {});
        xtThemeActive = xtNotify.enabled !== false;
        if (xtThemeActive) {
          disableMidnightMessenger();
          await applyXtThemePatch(xtNotify);
        } else {
          disableXtTheme();
          enableMidnightMessenger();
        }
        sendResponse({ ok: true });
      })();
      return true;
    }
    if (message?.type === MESSAGE_TYPES.PICK_CHAT_WALL_IMAGE) {
      void pickChatWallImage().then((result) => sendResponse(result));
      return true;
    }
    if (message?.type === MESSAGE_TYPES.PING) {
      sendResponse({
        type: MESSAGE_TYPES.PONG,
        initialized: Boolean(globalThis.__rocketPersianReady),
        attached: true,
        rocketChat: detectRocketChat(),
      });
      return true;
    }
    return false;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (!isExtensionContextValid()) return;
    if (area !== 'local') return;
    if (changes.xt || changes[XT_WALL_IMAGE_KEY]) {
      loadSettings().then(async (settings) => {
        if (!settings.extensionEnabled) return;
        const xt = await loadXtFromChromeStorage();
        if (xt && xt.enabled !== false) {
          xtThemeActive = true;
          disableMidnightMessenger();
          await applyXtThemePatch(xt);
        } else {
          await applyVisualTheme();
        }
        applyAll(settings);
      });
    }
    const keys = ['extensionEnabled', 'persianFont', 'jalaliDates', 'rtlLayout'];
    if (!keys.some((k) => changes[k])) return;
    loadSettings().then((settings) => applySettingsState(settings));
  });
}

async function applyVisualTheme() {
  try {
    xtThemeActive = await isXtThemeEnabled();
  } catch (err) {
    if (!isExtensionContextValid()) throw err;
    console.warn('[Rocket Persian] وضعیت تم خوانده نشد.', err);
    xtThemeActive = false;
  }

  if (xtThemeActive) {
    disableMidnightMessenger();
    try {
      await enableXtTheme();
    } catch (err) {
      if (!isExtensionContextValid()) throw err;
      console.warn('[Rocket Persian] تم راکت بارگذاری نشد؛ بقیهٔ امکانات فعال می‌مانند.', err);
      xtThemeActive = false;
      disableXtTheme();
      enableMidnightMessenger();
    }
  } else {
    disableXtTheme();
    enableMidnightMessenger();
  }
  return xtThemeActive;
}

/**
 * @param {import('../shared/settings.js').FeatureSettings} settings
 */
async function applySettingsState(settings) {
  currentSettings = settings;
  if (!settings.extensionEnabled) {
    teardownContent();
    globalThis.__rocketPersianReady = false;
    return;
  }

  await applyVisualTheme();
  applyAll(settings);
  enableFooterClock();
  enableMessageCopy();
  enableSidebarUnreadBadges();
  enableEscapeToHome();
  enableClock24h();

  if (!initialized) {
    initialized = Boolean(
      startChatObserver({
        onChatMutation: onDomUpdate,
        onScrollTick: onJalaliScrollTick,
      }),
    );
  } else {
    onDomUpdate();
  }

  globalThis.__rocketPersianReady = true;
}

/**
 * @param {import('../shared/settings.js').FeatureSettings} settings
 */
function applyAll(settings) {
  if (settings.persianFont) {
    enablePersianFont();
  } else {
    disablePersianFont();
  }

  if (settings.jalaliDates) {
    enableJalaliDates();
  } else {
    disableJalaliDates();
  }

  if (settings.rtlLayout) {
    enableRtlLayout();
  } else {
    disableRtlLayout();
  }
  onDomUpdate();
}

function onDomUpdate() {
  processUnreadMessagesBarScope();
  processMessageCopyScope();
  processSidebarUnreadScope();
  processPinnedMessageLayoutScope();
  // the sidebar footer is outside the chat region the observer watches, but
  // Rocket.Chat re-renders it on navigation — keep the clock mounted there.
  processFooterClockScope();
  if (currentSettings?.jalaliDates) {
    processJalaliScope();
  }
  processClock24hScope();
  processMessageMetaLayoutScope();
  if (currentSettings?.rtlLayout) {
    processRtlLayoutScope();
  }
}

function onJalaliScrollTick() {
  if (currentSettings?.jalaliDates) {
    processJalaliScrollTick();
  }
  processClock24hScope();
}

export function teardownContent() {
  stopChatObserver();
  disableFooterClock();
  disableMessageCopy();
  disableSidebarUnreadBadges();
  disableEscapeToHome();
  disableClock24h();
  disableXtTheme();
  disableMidnightMessenger();
  disablePersianFont();
  disableJalaliDates();
  disableRtlLayout();
  initialized = false;
  currentSettings = null;
  globalThis.__rocketPersianReady = false;
}