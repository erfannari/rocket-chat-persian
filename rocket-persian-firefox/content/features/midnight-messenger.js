import { DOM_ATTR, STYLE_IDS } from '../../shared/constants.js';

const THEME_CSS_URL = chrome.runtime.getURL('content/styles/midnight-messenger.css');
const BUBBLES_CSS_URL = chrome.runtime.getURL('content/styles/message-bubbles.css');
const UNREAD_BAR_CSS_URL = chrome.runtime.getURL('content/styles/unread-messages-bar.css');
const OWN_AVATAR_CSS_URL = chrome.runtime.getURL('content/styles/own-message-avatar.css');

/** @type {HTMLLinkElement | null} */
let linkEl = null;
/** @type {HTMLLinkElement | null} */
let bubblesLinkEl = null;
/** @type {HTMLLinkElement | null} */
let unreadBarLinkEl = null;
/** @type {HTMLLinkElement | null} */
let ownAvatarLinkEl = null;

/** Always-on visual theme while Rocket Persian is active on Rocket.Chat. */
export function enableMidnightMessenger(root = document) {
  root.documentElement.setAttribute(DOM_ATTR.rootMidnight, 'true');
  ensureStylesheet();
}

export function disableMidnightMessenger(root = document) {
  root.documentElement.removeAttribute(DOM_ATTR.rootMidnight);
  removeStylesheet();
}

function ensureStylesheet() {
  if (!linkEl?.isConnected) {
    linkEl = document.getElementById(STYLE_IDS.midnight);
    if (!(linkEl instanceof HTMLLinkElement)) {
      linkEl = document.createElement('link');
      linkEl.id = STYLE_IDS.midnight;
      linkEl.rel = 'stylesheet';
      linkEl.href = THEME_CSS_URL;
      document.head.appendChild(linkEl);
    }
  }

  if (!bubblesLinkEl?.isConnected) {
    bubblesLinkEl = document.getElementById(STYLE_IDS.messageBubbles);
    if (!(bubblesLinkEl instanceof HTMLLinkElement)) {
      bubblesLinkEl = document.createElement('link');
      bubblesLinkEl.id = STYLE_IDS.messageBubbles;
      bubblesLinkEl.rel = 'stylesheet';
      bubblesLinkEl.href = BUBBLES_CSS_URL;
      document.head.appendChild(bubblesLinkEl);
    }
  }

  if (!unreadBarLinkEl?.isConnected) {
    unreadBarLinkEl = document.getElementById(STYLE_IDS.unreadMessagesBar);
    if (!(unreadBarLinkEl instanceof HTMLLinkElement)) {
      unreadBarLinkEl = document.createElement('link');
      unreadBarLinkEl.id = STYLE_IDS.unreadMessagesBar;
      unreadBarLinkEl.rel = 'stylesheet';
      unreadBarLinkEl.href = UNREAD_BAR_CSS_URL;
      document.head.appendChild(unreadBarLinkEl);
    }
  }

  if (!ownAvatarLinkEl?.isConnected) {
    ownAvatarLinkEl = document.getElementById(STYLE_IDS.ownMessageAvatar);
    if (!(ownAvatarLinkEl instanceof HTMLLinkElement)) {
      ownAvatarLinkEl = document.createElement('link');
      ownAvatarLinkEl.id = STYLE_IDS.ownMessageAvatar;
      ownAvatarLinkEl.rel = 'stylesheet';
      ownAvatarLinkEl.href = OWN_AVATAR_CSS_URL;
      document.head.appendChild(ownAvatarLinkEl);
    }
  }
}

function removeStylesheet() {
  document.getElementById(STYLE_IDS.midnight)?.remove();
  document.getElementById(STYLE_IDS.messageBubbles)?.remove();
  document.getElementById(STYLE_IDS.unreadMessagesBar)?.remove();
  document.getElementById(STYLE_IDS.ownMessageAvatar)?.remove();
  linkEl = null;
  bubblesLinkEl = null;
  unreadBarLinkEl = null;
  ownAvatarLinkEl = null;
}