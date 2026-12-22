/**
 * Design style registry (visual language). Color themes stay independent in `xt.theme`.
 */

/** @type {readonly ['classic', 'liquid-glass']} */
export const DESIGN_STYLE_IDS = Object.freeze(['classic', 'liquid-glass']);

export const DEFAULT_DESIGN_STYLE = 'classic';

/**
 * @typedef {{ id: string, name: string, desc: string }} DesignStyleMeta
 */

/** @type {DesignStyleMeta[]} */
export const DESIGN_STYLES = [
  {
    id: 'classic',
    name: 'کلاسیک',
    desc: 'ظاهر استاندارد افزونه؛ بدون تغییر',
  },
  {
    id: 'liquid-glass',
    name: 'Liquid Glass',
    desc: 'شیشهٔ لایه‌ای iOS — عمق، بازتاب لبه و حرکت نرم',
  },
];

/**
 * @param {unknown} value
 * @returns {'classic' | 'liquid-glass'}
 */
export function normalizeDesignStyle(value) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v === 'glassmorphism') return 'liquid-glass';
  return /** @type {'classic' | 'liquid-glass'} */ (
    DESIGN_STYLE_IDS.includes(/** @type {string} */ (v)) ? v : DEFAULT_DESIGN_STYLE
  );
}