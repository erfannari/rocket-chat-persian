/**
 * Shared constants for Rocket Persian extension.
 */
export const EXTENSION_VERSION = '2.1.3';

/** Rocket theme settings blob in `chrome.storage.local.xt`. */
export const XT_STORAGE_KEY = 'xt';

/** Custom chat wallpaper (data URL) — stored separately from `xt` (size). */
export const XT_WALL_IMAGE_KEY = 'xtWallImage';

export const STORAGE_KEYS = {
  extensionEnabled: 'extensionEnabled',
  persianFont: 'persianFont',
  jalaliDates: 'jalaliDates',
  rtlLayout: 'rtlLayout',
  grantedOrigins: 'grantedOrigins',
};

/** Default feature flags (all off until user enables). */
export const DEFAULT_SETTINGS = {
  [STORAGE_KEYS.extensionEnabled]: true,
  [STORAGE_KEYS.persianFont]: false,
  [STORAGE_KEYS.jalaliDates]: false,
  [STORAGE_KEYS.rtlLayout]: false,
};

export const MESSAGE_TYPES = {
  SETTINGS_UPDATED: 'ROCKET_PERSIAN_SETTINGS_UPDATED',
  GET_SETTINGS: 'ROCKET_PERSIAN_GET_SETTINGS',
  GET_TAB_STATUS: 'ROCKET_PERSIAN_GET_TAB_STATUS',
  ENABLE_ON_ORIGIN: 'ROCKET_PERSIAN_ENABLE_ON_ORIGIN',
  PING: 'ROCKET_PERSIAN_PING',
  PONG: 'ROCKET_PERSIAN_PONG',
  XT_SETTINGS_UPDATED: 'ROCKET_PERSIAN_XT_SETTINGS_UPDATED',
  PICK_CHAT_WALL_IMAGE: 'ROCKET_PERSIAN_PICK_CHAT_WALL_IMAGE',
};

export const DOM_ATTR = {
  rootMidnight: 'data-rp-midnight',
  rootRtl: 'data-rp-rtl',
  rootJalali: 'data-rp-jalali',
  rootFont: 'data-rp-font',
  processedJalali: 'data-rp-jalali-done',
  jalaliPending: 'data-rp-jalali-pending',
  jalaliOriginalText: 'data-rp-jalali-original',
  jalaliOriginalTitle: 'data-rp-jalali-original-title',
  unreadBar: 'data-rp-unread-bar',
  unreadBarDone: 'data-rp-unread-bar-done',
  unreadBarOriginal: 'data-rp-unread-bar-original',
  messageCopyDone: 'data-rp-message-copy-done',
  clock24Done: 'data-rp-clock24-done',
  clock24Original: 'data-rp-clock24-original',
  clock24OriginalTitle: 'data-rp-clock24-original-title',
};

export const STYLE_IDS = {
  midnight: 'rocket-persian-midnight-styles',
  messageBubbles: 'rocket-persian-message-bubbles',
  rtl: 'rocket-persian-rtl-styles',
  jalali: 'rocket-persian-jalali-styles',
  persianFont: 'rocket-persian-persian-font-styles',
  unreadMessagesBar: 'rocket-persian-unread-messages-bar-styles',
  footerClock: 'rocket-persian-footer-clock-styles',
  messageCopy: 'rocket-persian-message-copy-styles',
  sidebarUnread: 'rocket-persian-sidebar-unread-styles',
  ownMessageAvatar: 'rocket-persian-own-message-avatar-styles',
  xtFonts: 'rocket-persian-theme-fonts',
  xtTheme: 'rocket-persian-xt-theme',
  xtDesignGlass: 'rocket-persian-xt-design-glass',
  xtScript: 'rocket-persian-theme-script',
};