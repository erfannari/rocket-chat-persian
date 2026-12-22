/**
 * Custom chat wallpaper. File pick happens in the tab (popup closes on <input file>).
 * Overlay is a canvas (page CSP cannot block it) behind the message list.
 */

import { XT_STORAGE_KEY, XT_WALL_IMAGE_KEY } from '../../shared/constants.js';
import { compressWallImageFile, isWallImageDataUrl } from '../../shared/wall-image.js';
import { loadXtFromChromeStorage } from '../../shared/xt-storage.js';

const WALL_EL_ID = 'rp-xt-chat-wall';
const FILE_ID = 'rp-xt-wall-file';

/**
 * @param {string} dataUrl
 */
function paintCanvas(el, dataUrl) {
  const canvas = el instanceof HTMLCanvasElement ? el : el.querySelector('canvas');
  if (!(canvas instanceof HTMLCanvasElement)) return;
  const img = new Image();
  img.onload = () => {
    const w = Math.max(1, img.naturalWidth || img.width);
    const h = Math.max(1, img.naturalHeight || img.height);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(img, 0, 0);
  };
  img.src = dataUrl;
}

function wallHost() {
  return (
    document.querySelector('.messages-box') ||
    document.querySelector('.rcx-room-body__scroll') ||
    document.querySelector('[data-overlayscrollbars-viewport]') ||
    document.querySelector('.rcx-room-body')
  );
}

export function unmountChatWall() {
  document.getElementById(WALL_EL_ID)?.remove();
}

/**
 * @param {string} [dataUrl]
 */
export function mountChatWall(dataUrl) {
  if (!isWallImageDataUrl(dataUrl)) {
    unmountChatWall();
    document.documentElement.removeAttribute('data-xt-wall-custom');
    return;
  }

  document.documentElement.setAttribute('data-xt-wall-custom', 'on');

  const host = wallHost();
  if (!(host instanceof HTMLElement)) return;

  let el = document.getElementById(WALL_EL_ID);
  if (!(el instanceof HTMLElement)) {
    el = document.createElement('div');
    el.id = WALL_EL_ID;
    el.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    el.appendChild(canvas);
  }
  paintCanvas(el, dataUrl.trim());
  if (el.parentElement !== host) host.appendChild(el);
}

export function refreshChatWallFromState(xt) {
  const img = typeof xt?.wallImage === 'string' ? xt.wallImage : '';
  if (isWallImageDataUrl(img)) mountChatWall(img);
  else unmountChatWall();
}

export async function refreshChatWallFromStorage() {
  const xt = await loadXtFromChromeStorage();
  refreshChatWallFromState(xt);
}

/**
 * Opens a file picker in the Rocket.Chat tab (survives popup close).
 * @returns {Promise<{ ok: boolean, error?: string }>}
 */
export function pickChatWallImage() {
  return new Promise((resolve) => {
    let input = document.getElementById(FILE_ID);
    if (!(input instanceof HTMLInputElement)) {
      input = document.createElement('input');
      input.id = FILE_ID;
      input.type = 'file';
      input.accept = 'image/png,image/jpeg,image/webp,image/gif';
      input.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;';
      document.documentElement.appendChild(input);
    }
    input.onchange = async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) {
        resolve({ ok: false, error: 'cancelled' });
        return;
      }
      try {
        const wallImage = await compressWallImageFile(file);
        const stored = await chrome.storage.local.get([XT_STORAGE_KEY]);
        const xt = { ...(stored[XT_STORAGE_KEY] || {}), wall: 'none', wallImage: '', enabled: true };
        await chrome.storage.local.set({
          [XT_STORAGE_KEY]: xt,
          [XT_WALL_IMAGE_KEY]: wallImage,
        });
        mountChatWall(wallImage);
        resolve({ ok: true });
      } catch {
        resolve({ ok: false, error: 'save' });
      }
    };
    input.click();
  });
}

export async function clearChatWallImage() {
  const stored = await chrome.storage.local.get([XT_STORAGE_KEY]);
  const xt = { ...(stored[XT_STORAGE_KEY] || {}), wallImage: '' };
  await chrome.storage.local.set({
    [XT_STORAGE_KEY]: xt,
    [XT_WALL_IMAGE_KEY]: '',
  });
  unmountChatWall();
}

globalThis.__xtMountChatWall = mountChatWall;
globalThis.__xtPickChatWallImage = pickChatWallImage;
