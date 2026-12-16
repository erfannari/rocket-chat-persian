import { DOM_ATTR, STYLE_IDS } from '../../shared/constants.js';

const FONT_CSS_URL = chrome.runtime.getURL('content/styles/persian-font.css');
const FONT_FACE_STYLE_ID = 'rocket-persian-persian-font-face';

const BUNDLED_FONTS = {
  regular: chrome.runtime.getURL('assets/fonts/Vazirmatn-Regular.woff2'),
  bold: chrome.runtime.getURL('assets/fonts/Vazirmatn-Bold.woff2'),
  iranRegularWoff2: chrome.runtime.getURL('assets/fonts/IRANSansWeb.woff2'),
  iranRegularWoff: chrome.runtime.getURL('assets/fonts/IRANSansWeb.woff'),
  iranBoldWoff2: chrome.runtime.getURL('assets/fonts/IRANSansWeb_Bold.woff2'),
  iranBoldWoff: chrome.runtime.getURL('assets/fonts/IRANSansWeb_Bold.woff'),
};

let linkEl = null;

export function enablePersianFont(root = document) {
  root.documentElement.setAttribute(DOM_ATTR.rootFont, 'true');
  ensureFontFaceStyle();
  ensureStylesheet();
}

export function disablePersianFont(root = document) {
  root.documentElement.removeAttribute(DOM_ATTR.rootFont);
  removeStylesheet();
  document.getElementById(FONT_FACE_STYLE_ID)?.remove();
}

function ensureFontFaceStyle() {
  if (document.getElementById(FONT_FACE_STYLE_ID)) return;

  const { regular, bold, iranRegularWoff2, iranRegularWoff, iranBoldWoff2, iranBoldWoff } =
    BUNDLED_FONTS;

  const style = document.createElement('style');
  style.id = FONT_FACE_STYLE_ID;
  style.textContent = `
@font-face {
  font-family: 'RocketPersian UI';
  src: url('${regular}') format('woff2');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'RocketPersian UI';
  src: url('${bold}') format('woff2');
  font-weight: 600 700;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'RocketPersian IranSans';
  src:
    url('${iranRegularWoff2}') format('woff2'),
    url('${iranRegularWoff}') format('woff');
  font-weight: 400;
  font-style: normal;
  font-display: swap;
}
@font-face {
  font-family: 'RocketPersian IranSans';
  src:
    url('${iranBoldWoff2}') format('woff2'),
    url('${iranBoldWoff}') format('woff');
  font-weight: 600;
  font-style: normal;
  font-display: swap;
}
`;
  document.head.appendChild(style);
}

function ensureStylesheet() {
  if (linkEl?.isConnected) return;
  linkEl = document.getElementById(STYLE_IDS.persianFont);
  if (linkEl instanceof HTMLLinkElement) return;
  linkEl = document.createElement('link');
  linkEl.id = STYLE_IDS.persianFont;
  linkEl.rel = 'stylesheet';
  linkEl.href = FONT_CSS_URL;
  document.head.appendChild(linkEl);
}

function removeStylesheet() {
  document.getElementById(STYLE_IDS.persianFont)?.remove();
  linkEl = null;
}