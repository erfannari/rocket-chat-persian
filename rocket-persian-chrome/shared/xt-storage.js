import { XT_STORAGE_KEY, XT_WALL_IMAGE_KEY } from './constants.js';

/**
 * @param {Record<string, unknown> | null | undefined} xt
 * @param {unknown} wallImageFromKey
 * @returns {Record<string, unknown>}
 */
export function mergeXtStorage(xt, wallImageFromKey) {
  const base = xt && typeof xt === 'object' ? xt : {};
  const wallImage =
    typeof wallImageFromKey === 'string' && wallImageFromKey
      ? wallImageFromKey
      : typeof base.wallImage === 'string'
        ? base.wallImage
        : '';
  return { ...base, wallImage };
}

/**
 * @returns {Promise<Record<string, unknown>>}
 */
export async function loadXtFromChromeStorage() {
  const stored = await chrome.storage.local.get([XT_STORAGE_KEY, XT_WALL_IMAGE_KEY]);
  return mergeXtStorage(stored[XT_STORAGE_KEY], stored[XT_WALL_IMAGE_KEY]);
}