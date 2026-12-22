export const WALL_IMAGE_STORAGE_MAX = 450 * 1024;
export const WALL_IMAGE_MAX_DIM = 1280;

export function isWallImageDataUrl(value) {
  return typeof value === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value.trim());
}

/**
 * @param {File} file
 * @returns {Promise<string>}
 */
export function compressWallImageFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      const scale = Math.min(1, WALL_IMAGE_MAX_DIM / Math.max(width, height, 1));
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('canvas'));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      let quality = 0.82;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);
      while (dataUrl.length > WALL_IMAGE_STORAGE_MAX && quality > 0.4) {
        quality -= 0.08;
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
      if (dataUrl.length > WALL_IMAGE_STORAGE_MAX) {
        reject(new Error('large'));
        return;
      }
      resolve(dataUrl);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('decode'));
    };
    img.src = objectUrl;
  });
}
