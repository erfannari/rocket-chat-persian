/**
 * Rocket.Chat DOM adapter — centralizes selectors for UI targeting.
 * Tested against Rocket.Chat develop (Fuselage Message + Item layout).
 *
 * Message ownership: RoomMessage sets `data-own={message.u._id === uid}` on the root Message row.
 * Grouping: `data-sequential={sequential}` and class `rcx-message--sequential`.
 */

/** Regions where chat-specific enhancements apply. */
export const CHAT_REGION_SELECTORS = [
  'div.messages-box',
  'footer[aria-label="Room composer"]',
  'footer[aria-label="Thread composer"]',
  'div.thread-list',
  '[data-qa="thread"]',
  '.rcx-room-body',
].join(', ');

/** Primary user message row (Fuselage Message → Item as `li`). */
export const MESSAGE_ROW_SELECTORS = [
  'li.rcx-message',
  '.rcx-message[data-mid]',
  '[data-qa-type="message"]',
  '[role="listitem"][aria-roledescription="message"].rcx-message',
].join(', ');

export const MESSAGE_SELECTORS = MESSAGE_ROW_SELECTORS;

/** Rocket.Chat marks the authenticated user's messages. */
export const OWN_MESSAGE_SELECTOR = '[data-own="true"]';
export const RECEIVED_MESSAGE_SELECTOR = '.rcx-message:not([data-own="true"])';

export const SEQUENTIAL_MESSAGE_SELECTOR = '[data-sequential="true"]';

export const SYSTEM_MESSAGE_SELECTORS = [
  'li.rcx-message-system',
  '.rcx-message-system',
  '[data-qa-type="system-message"]',
].join(', ');

export const MESSAGE_LIST_SELECTORS = [
  'ul.messages-list',
  '[role="list"].messages-list',
  'div.messages-box ul',
  'div.thread-list ul.thread',
].join(', ');

export const MESSAGE_BODY_SELECTORS = [
  '[data-qa-type="message-body"]',
  '[data-qa-type="system-message-body"]',
  '.rcx-message-body',
].join(', ');

/** Fuselage develop: MessageContainer; legacy Item layout: rcx-item__content */
export const MESSAGE_BUBBLE_SHELL_SELECTORS = [
  '.rcx-message > .rcx-message-container:not(.rcx-message-container--left)',
  '.rcx-message .rcx-item__content',
].join(', ');

export const MESSAGE_CONTENT_COLUMN_SELECTORS = [
  MESSAGE_BUBBLE_SHELL_SELECTORS,
  '.rcx-message [data-qa-type="message"] > .rcx-item__content',
].join(', ');

export const MESSAGE_AVATAR_COLUMN_SELECTORS = [
  '.rcx-message-container--left',
  '.rcx-message .rcx-item__media',
].join(', ');

export const MESSAGE_TIMESTAMP_SELECTORS = [
  '[id$="-time"]',
  '[data-qa-type="message-timestamp"]',
  '.rcx-message__time',
  '.rcx-message-header__time',
  '.rcx-message-system__time',
].join(', ');

export const COMPOSER_INPUT_SELECTORS = [
  'footer[aria-label="Room composer"] [name="msg"]',
  'footer[aria-label="Thread composer"] [name="msg"]',
  'footer[aria-label="Room composer"] textarea',
  'footer[aria-label="Thread composer"] textarea',
  'footer[aria-label="Room composer"] .js-input-message',
  'footer[aria-label="Thread composer"] .js-input-message',
  'footer[aria-label="Room composer"] [contenteditable="true"]',
  'footer[aria-label="Thread composer"] [contenteditable="true"]',
  'footer[aria-label="Room composer"] [role="textbox"]',
  'footer[aria-label="Thread composer"] [role="textbox"]',
  'footer[aria-label="Room composer"] .rcx-editor__editor',
  'footer[aria-label="Thread composer"] .rcx-editor__editor',
].join(', ');

export const ROOM_HEADER_TITLE_SELECTORS = [
  '.rcx-room-header__title',
  'header.rcx-room-header .rcx-header__title',
  '[data-qa="room-header-title"]',
].join(', ');

/** Ordered candidates for the human-readable open room name (header, then sidebar). */
export const ROOM_DISPLAY_NAME_SELECTORS = [
  '.rcx-room-header__title a',
  '.rcx-room-header__title',
  'header.rcx-room-header h1',
  'header.rcx-room-header .rcx-header__title',
  '[data-qa="room-header-title"]',
  '.rcx-sidebar-item--selected .rcx-sidebar-item__title a',
  '.rcx-sidebar-item--selected .rcx-sidebar-item__title',
  '.rcx-sidebar-item.rcx-item--selected .rcx-sidebar-item__title a',
  '.rcx-sidebar-item.rcx-item--selected .rcx-sidebar-item__title',
];

const MONGO_OBJECT_ID_RE = /^[a-f0-9]{24}$/i;

/**
 * Rocket.Chat often uses opaque ids in /direct/… URLs — never show those as labels.
 * @param {string} value
 */
export function isOpaqueRoomIdentifier(value) {
  const t = value.replace(/\s+/g, ' ').trim();
  if (!t) return true;
  if (MONGO_OBJECT_ID_RE.test(t)) return true;
  if (/^[@#]/.test(t)) return false;
  if (/\s/.test(t) || /[\u0600-\u06FF]/.test(t)) return false;
  if (t.length >= 20 && /^[a-zA-Z0-9_-]+$/.test(t)) return true;
  return false;
}

/**
 * Display name for the open room (channel, group, or DM person) — not the raw id.
 * @param {Document} doc
 */
export function resolveOpenRoomDisplayName(doc = document) {
  for (const sel of ROOM_DISPLAY_NAME_SELECTORS) {
    const node = doc.querySelector(sel);
    const text = node?.textContent?.replace(/\s+/g, ' ').trim() || '';
    if (text && !isOpaqueRoomIdentifier(text)) return text;
  }

  try {
    const match = doc.defaultView?.location?.pathname?.match?.(/\/(channel|group)\/([^/?#]+)/i);
    if (match) {
      const slug = decodeURIComponent(match[2].replace(/\+/g, ' ')).trim();
      if (slug && !isOpaqueRoomIdentifier(slug)) {
        return slug.startsWith('#') ? slug : `#${slug}`;
      }
    }
  } catch {
    // ignore
  }

  return 'این گفتگو';
}

/**
 * Date dividers between message groups (MessageDivider inside listitem wrapper).
 */
export const DATE_DIVIDER_SELECTORS = [
  '[data-qa-type="message-divider"]',
  '[class*="message-divider"]',
  '[class*="MessageDivider"]',
  '.messages-list > [role="listitem"]:not(.rcx-message):not(.rcx-message-system)',
].join(', ');

/** Fuselage unread marker between read and new messages. */
export const UNREAD_MESSAGES_DIVIDER_SELECTORS = [
  '.rcx-message-divider--unread',
  '.messages-list .rcx-message-divider__wrapper--unread',
  '.thread-list .rcx-message-divider__wrapper--unread',
].join(', ');

/** Date pill in list dividers + BubbleDate overlay (sibling of messages-box, not inside it). */
export const DATE_BUBBLE_SELECTORS = [
  '.rcx-room-body .rcx-bubble',
  '.rcx-room-body [class*="rcx-bubble"]',
  '.main-content-flex .rcx-bubble',
  '.messages-box .rcx-bubble',
  '.messages-box [class*="rcx-bubble"]',
  '.messages-list .rcx-bubble',
  '.messages-list [class*="rcx-bubble"]',
  '.thread-list .rcx-bubble',
  '.thread-list [class*="rcx-bubble"]',
].join(', ');

/** Wrapper carrying machine-readable date from MessageListItem. */
export const DATE_DATA_TIME_SELECTORS = [
  '.messages-list > [role="listitem"][data-time]',
  '.messages-list [data-time]',
].join(', ');

/** Floating date label while scrolling (BubbleDate / useDateScroll). */
export const SCROLL_DATE_SELECTORS = [
  '.main-content-flex .rcx-bubble',
  '.rcx-room-body .rcx-bubble',
  '[data-qa-type="message-list-date"]',
  '[class*="date-scroll"]',
  '[class*="DateScroll"]',
  '[class*="bubbleDate"]',
  '[class*="BubbleDate"]',
].join(', ');

export const ATTACHMENT_SELECTORS = [
  '[data-qa-type="message-attachment"]',
  '.rcx-attachment',
].join(', ');

/**
 * @param {Element} el
 * @returns {boolean}
 */
export function isUserMessageRow(el) {
  if (!(el instanceof Element)) return false;
  if (!el.matches(MESSAGE_ROW_SELECTORS)) return false;
  if (el.matches(SYSTEM_MESSAGE_SELECTORS)) return false;
  return el.hasAttribute('data-own');
}

/**
 * Uses Rocket.Chat's `data-own` flag only (not username/avatar heuristics).
 * @param {Element} el
 * @returns {boolean|null} null when ownership is unknown
 */
export function isOwnMessage(el) {
  if (!(el instanceof Element)) return null;
  if (!isUserMessageRow(el)) return null;
  return el.getAttribute('data-own') === 'true';
}

/**
 * @param {Element} el
 */
export function isSystemMessageRow(el) {
  return el instanceof Element && el.matches(SYSTEM_MESSAGE_SELECTORS);
}

/**
 * Heuristic: Rocket.Chat shell (rooms, /home, /directory, …) — not only an open chat.
 * @param {Document} doc
 */
export function detectRocketChat(doc = document) {
  if (doc.querySelector('#rocket-chat, #sidebar-region, [data-qa="sidebar-region"]')) return true;
  if (doc.querySelector('nav.rcx-sidebar--main, nav.rcx-navbar')) return true;
  if (doc.querySelector('footer[aria-label="Room composer"]')) return true;
  if (doc.querySelector('div.messages-box')) return true;
  if (doc.querySelector('[data-qa-type="message"]')) return true;
  if (doc.querySelector('li.rcx-message')) return true;
  if (doc.querySelector('meta[name="application-name"][content*="Rocket.Chat"]')) return true;
  const meteor = doc.querySelector('script#scripts, script[src*="rocketchat"]');
  if (meteor) return true;
  const path = doc.defaultView?.location?.pathname || '';
  if (/^\/(home|directory|account|omnichannel|admin|marketplace)(\/|$)/i.test(path)) {
    if (doc.querySelector('[class*="rcx-"]')) return true;
  }
  return Boolean(window.__meteor_runtime_config__ || window.RocketChat);
}

/**
 * @returns {Element[]}
 */
export function queryChatRegions(root = document) {
  return Array.from(root.querySelectorAll(CHAT_REGION_SELECTORS));
}

/**
 * @param {ParentNode} root
 * @returns {Element[]}
 */
export function queryUserMessageRows(root = document) {
  return Array.from(root.querySelectorAll(MESSAGE_ROW_SELECTORS)).filter((el) => isUserMessageRow(el));
}