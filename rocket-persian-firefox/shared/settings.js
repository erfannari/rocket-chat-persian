import { DEFAULT_SETTINGS, STORAGE_KEYS } from './constants.js';

/**
 * @typedef {{ extensionEnabled: boolean, persianFont: boolean, jalaliDates: boolean, rtlLayout: boolean }} FeatureSettings
 */

/**
 * @returns {Promise<FeatureSettings>}
 */
export async function loadSettings() {
  const stored = await chrome.storage.local.get(Object.values(STORAGE_KEYS));
  return {
    extensionEnabled: Boolean(
      stored[STORAGE_KEYS.extensionEnabled] ?? DEFAULT_SETTINGS[STORAGE_KEYS.extensionEnabled],
    ),
    persianFont: Boolean(stored[STORAGE_KEYS.persianFont] ?? DEFAULT_SETTINGS[STORAGE_KEYS.persianFont]),
    jalaliDates: Boolean(stored[STORAGE_KEYS.jalaliDates] ?? DEFAULT_SETTINGS[STORAGE_KEYS.jalaliDates]),
    rtlLayout: Boolean(stored[STORAGE_KEYS.rtlLayout] ?? DEFAULT_SETTINGS[STORAGE_KEYS.rtlLayout]),
  };
}

/**
 * @param {Partial<FeatureSettings>} partial
 * @returns {Promise<FeatureSettings>}
 */
export async function saveSettings(partial) {
  const patch = {};
  if (typeof partial.extensionEnabled === 'boolean') {
    patch[STORAGE_KEYS.extensionEnabled] = partial.extensionEnabled;
  }
  if (typeof partial.persianFont === 'boolean') {
    patch[STORAGE_KEYS.persianFont] = partial.persianFont;
  }
  if (typeof partial.jalaliDates === 'boolean') {
    patch[STORAGE_KEYS.jalaliDates] = partial.jalaliDates;
  }
  if (typeof partial.rtlLayout === 'boolean') {
    patch[STORAGE_KEYS.rtlLayout] = partial.rtlLayout;
  }
  await chrome.storage.local.set(patch);
  return loadSettings();
}