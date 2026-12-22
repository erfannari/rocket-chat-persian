/**
 * Liquid Glass — SVG optical primitives + lightweight press/hover feedback.
 * Scoped to html[data-xt-design-style="liquid-glass"].
 */

const FILTER_ROOT_ID = 'rp-liquid-glass-filters';
const PRESS_SELECTOR = [
  'header.rcx-room-header',
  'footer[aria-label="Room composer"]',
  'footer[aria-label="Thread composer"]',
  '.rcx-footer-composer',
  '.messages-container > footer',
  '.rcx-room-header .rcx-button',
  '.rcx-popover__content',
  '.rcx-menu',
].join(', ');

let listenersBound = false;

function isLiquidGlassActive() {
  return document.documentElement.getAttribute('data-xt-design-style') === 'liquid-glass';
}

export function ensureLiquidGlassFilters() {
  if (document.getElementById(FILTER_ROOT_ID)) return;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = FILTER_ROOT_ID;
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';

  svg.innerHTML = `
<defs>
  <filter id="rp-lg-lens" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
    <feGaussianBlur in="SourceGraphic" stdDeviation="0.35" result="soft" />
    <feColorMatrix in="soft" type="matrix"
      values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1.08 0" result="lift" />
    <feMerge>
      <feMergeNode in="lift" />
    </feMerge>
  </filter>
  <linearGradient id="rp-lg-edge-gloss" x1="0%" y1="0%" x2="100%" y2="100%">
    <stop offset="0%" stop-color="white" stop-opacity="0.55" />
    <stop offset="38%" stop-color="white" stop-opacity="0" />
    <stop offset="62%" stop-color="white" stop-opacity="0" />
    <stop offset="100%" stop-color="white" stop-opacity="0.22" />
  </linearGradient>
</defs>`;

  (document.body || document.documentElement).appendChild(svg);
}

function clearPressed() {
  document.querySelectorAll('.lg-pressed').forEach((el) => el.classList.remove('lg-pressed'));
}

function onPointerDown(event) {
  if (!isLiquidGlassActive()) return;
  const target = event.target instanceof Element ? event.target.closest(PRESS_SELECTOR) : null;
  if (!target) return;
  clearPressed();
  target.classList.add('lg-pressed');
}

function onPointerUp() {
  clearPressed();
}

function bindLiquidGlassListeners() {
  if (listenersBound) return;
  document.addEventListener('pointerdown', onPointerDown, true);
  document.addEventListener('pointerup', onPointerUp, true);
  document.addEventListener('pointercancel', onPointerUp, true);
  listenersBound = true;
}

function unbindLiquidGlassListeners() {
  if (!listenersBound) return;
  document.removeEventListener('pointerdown', onPointerDown, true);
  document.removeEventListener('pointerup', onPointerUp, true);
  document.removeEventListener('pointercancel', onPointerUp, true);
  listenersBound = false;
  clearPressed();
}

export function syncLiquidGlassChrome() {
  if (!isLiquidGlassActive()) {
    teardownLiquidGlassChrome();
    return;
  }
  ensureLiquidGlassFilters();
  bindLiquidGlassListeners();
  document.documentElement.classList.add('lg-root-ready');
}

export function teardownLiquidGlassChrome() {
  unbindLiquidGlassListeners();
  document.getElementById(FILTER_ROOT_ID)?.remove();
  document.documentElement.classList.remove('lg-root-ready');
  clearPressed();
}