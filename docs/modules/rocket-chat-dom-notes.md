# Dev notes — Rocket.Chat 9.0 DOM map & gotchas

Everything below was measured on **Rocket.Chat 9.0.0** (Fuselage `rcx-*` components), which is what
your Rocket.Chat server's `/api/info` endpoint reports.

## 1. Room shell

```
#rocket-chat.menu-nav
├─ #sidebar-region.rcx-sidebar
│  └─ nav.rcx-sidebar.rcx-sidebar--main.sidebar-region-item.rcx-sidebar--medium
│     ├─ (search box)
│     ├─ div.rcx-item-divider.rcx-sidebar--divider
│     ├─ div[data-testid=virtuoso-item-list][role=list]        ← virtualised chat list
│     │   └─ .rcx-sidebar-collapse-group → .rcx-item-group (Channels / Direct messages)
│     │       └─ .rcx-sidebar-item  ← unread `.rcx-badge` is often in `.rcx-item__actions`
│     │          (Fuselage sets `block-size: 0` / hover-only; we unhide + inject `.rp-sidebar-unread-badge`)
│     │          Unread pills use `--xt-unread` / `--xt-unread-ink` (red, 20px).
│     │          DMs (`data-rp-dm`) keep a count; rooms show `!`; both use `--xt-accent`.
│     └─ footer.rcx-sidebar-footer
           ├─ .rcx-sidebar-footer__content   ← برندینگ «rocket.chat» (مخفی در clean)
           └─ [data-rp-footer-segment]       ← خوش‌آمد + ساعت جلالی (always-on)
└─ main#main-content
   ├─ (route `/home`) tiles tagged `data-rp-home-tile`; `<html data-xt-route="home">`
   └─ div[data-qa-rc-room]                                        ← room id in the attribute
      ├─ header.rcx-room-header
      └─ section.messages-container.messages-container--main
         └─ .messages-container-wrapper > .messages-container-main
            ├─ .messages-box > .wrapper > [data-overlayscrollbars=host] > .messages-list
            └─ footer.rc-message-box                              ← composer
```

## 2. A message

```html
<div class="rcx-message" role="listitem" tabindex="0"
     data-id="…" data-mid="…" data-unread="false" data-sequential="false" data-own="true">
  <div class="rcx-message-container rcx-message-container--left">   <!-- avatar column -->
    <figure class="rcx-avatar rcx-avatar--x36"><img class="rcx-avatar__element"></figure>
  </div>
  <div class="rcx-message-container">           <!-- <- the bubble -->
    <div class="rcx-message-header"><div class="rcx-message-header__wrapper">
        <span class="rcx-message-header__name-container"><span class="rcx-message-header__name" data-username="nima">nima</span></span>
        <span class="rcx-message-header__role"><span class="rcx-tag">Owner</span></span>
        <span class="rcx-message-header__time" title="…">14:09</span>
        <div class="rcx-message-status-indicator"></div>
    </div></div>
    <div class="rcx-message-body" role="document" dir="auto">…</div>
    <div class="rcx-message-block">…reactions / thread metrics…</div>
    <pre data-code-block-wrapper>…</pre>
  </div>
  <div class="rcx-message-toolbar__wrapper"><div class="rcx-message-toolbar">…</div></div>
</div>
```

Rocket Persian injects a **copy** toolbar button (`rp-message-copy-btn`) immediately before the overflow / kebab control so it shares the hover pill with Rocket.Chat actions. The glyph is an inline 20px stroke SVG (`.rp-copy-glyph`), not the smaller Fuselage `copy` font icon. The clipboard text is the message body (and attachment titles), not the sender username.

Key facts:

* Role chips sit in `.rcx-message-header__role` (often a Fuselage `.rcx-tag`). `theme.css` paints
  them with a 10% `--xt-text` wash and `--xt-chip-text` so light themes are not dark-on-white.
* `@mention` chips in `.rcx-message-body` (`.mention-link` / `.rcx-tag`) use `--xt-accent` wash +
  ink instead of Fuselage's dark tag + `font-pure-white`. The clickable pill is
  `button.rcx-box.rcx-tag.rcx-tag--large.rcx-tag--clickable`. Every `data-xt-theme`
  (light and dark) paints that tag from `--xt-accent` mixed with
  `--xt-bubble-in` (or `--xt-bubble-own` on `data-own="true"`), even outside
  `.rcx-message-body`. The user glyph is an icon-font character inside
  `.rcx-icon.rcx-icon--name-user` — set `color`, not `background-color`, or the box paints a solid square.
* File cards are Fuselage `.rcx-message-generic-preview` (not `.rcx-attachment`). Their
  `--rcx-message-generic-preview-*` tokens stay dark unless overridden; `theme.css` paints the
  card from `--xt-bubble-in` / `--xt-bubble-own` and the filename from `--xt-accent`.
* `data-own="true|false"` — set by `RoomMessage.tsx` from `message.u._id === uid`. **Do not** try to
  detect "own" from the DOM tree; use this attribute.
* `data-sequential="true"` — continuation of the same author; Rocket.Chat already hides the avatar
  and the name header for those rows, so grouped bubbles need a **left gutter** re-added in CSS
  (`padding-inline-start: calc(var(--xt-avatar) + 30px)`) **and** the empty
  `.rcx-message-container--left` slot must be `display: none`, otherwise its 4 px margins + the row
  `gap` push continuation bubbles 20-24 px right of the group's first bubble.
* The bubble is `.rcx-message-container` **without** the `--left` modifier. There are two elements
  with `.rcx-message-container` per message — always exclude `--left`.
* Clock is cloned into `.rp-xt-bubble-meta` (bottom-right, in-flow). Seen ticks (`check` /
  `check-double` / `.rcx-message-status-indicator`) stay in the Rocket.Chat node, tagged
  `rp-xt-seen-ticks`, and are pinned to the **top-right** of the bubble with extra padding so they
  do not cover the sender name.
  Visible clock text (and the same node's `title`) is rewritten to 24-hour (`14:09`, not `2:09 PM`)
  in `clock-24h.js` without moving the node. Source: `rocket-persian-chrome/content/features/clock-24h.js`
* Every message must keep `min-width` (84 px incoming, 108 px outgoing) or the absolutely
  positioned timestamp escapes very short bubbles ("👌").
* `:has()` is used for grouping (`:not(:has(+ .rcx-message[data-sequential="true"]))`), hence
  Firefox ≥ 121.

## 3. Theming

Rocket.Chat 9 exposes the whole palette as CSS custom properties on `:root`
(179 of them). The useful ones:

```
--rcx-color-surface-tint|room|sidebar|light|neutral|hover|selected|disabled|overlay
--rcx-color-font-default|titles-labels|annotation|hint|secondary-info|info|pure-black|pure-white
--rcx-color-stroke-extra-light|light|medium|dark|extra-dark|highlight
--rcx-color-button-background-primary-*
--rcx-color-badge-background-level-N
--rcx-color-status-bullet-*
```

`theme.css` re-maps them under `html[data-xt-theme]` (attribute + element = higher specificity than
`:root`), which re-colours menus, modals, dropdowns and inputs without touching their markup.

Gotchas:

* Rocket.Chat 9 compiles most component styles to **atomic CSS-in-JS classes** (`rcx-css-1abcd2`).
  Those hashes change between builds — never target them; stick to semantic `rcx-*` classes and
  `data-*` attributes, and use `!important` where Rocket.Chat sets inline atomic values.
* `color-mix()` is used heavily (derived accents). Supported in Firefox 113+, Chromium 111+.
* The app may run in light **or** dark scheme depending on OS/`prefers-color-scheme`; the theme
  sets `color-scheme` itself so scrollbars and native controls match.

## 4. Local lab pitfalls (only relevant when using `lab/`)

* RC 9 enables **e-mail 2FA for new users by default** (`Accounts_TwoFactorAuthentication_*`) —
  password logins return `totp-required` until those settings are switched off.
* The login API is rate limited (10 calls/min); `tools/lab-rebuild.sh` raises the limit.
* `chat.postMessage` expects `roomId` in RC 9 (`rid` is rejected by the schema).
* RC 9 wants **MongoDB 8**; on MongoDB 7 the client can boot but never receives collections
  (empty sidebar/message list, no console errors). `mongod` must be a replica set with `rs0` in
  `PRIMARY` state *before* the app container starts, otherwise migrations fail with
  `Invalid role [error-invalid-role]`.
* The virtualised message list mounts asynchronously — poll for `.rcx-message` before measuring.
* Date chips: in-list dividers use `data-time` (`YYYYMMDD`, local). The scroll overlay
  (`BubbleDate`, beside `.messages-box`) has only the English label. Parse that label with
  local calendar fields. UTC fields are the previous day in `Asia/Tehran`.
  Source: `rocket-persian-chrome/content/features/jalali-lib.js`

## 5. Fonts and bidi

* Latin uses **Inter**, Persian/Arabic **Vazirmatn**; both are bundled and **inlined into
  `fonts.css` as `data:` URIs**. That is not laziness: Chromium resolves relative `url()` inside
  injected content-script CSS against the *page* origin, so `../fonts/x.woff2` 404s, and Firefox
  needs `web_accessible_resources` for `moz-extension://` files. Data URIs avoid both, and let the
  verify script assert the faces actually loaded.
* The stack is `"Inter Var", "Vazirmatn Var", …` — Inter has no Arabic glyphs, so Persian falls
  through per glyph. No language detection needed.
* Direction: Rocket.Chat already sets `dir="auto"` on `.rcx-message-body`, so the browser resolves
  each message. It does **not** mirror the bubble furniture, so `theme.js` tags every row with
  `data-xt-dir="rtl|ltr"` (MutationObserver + rAF). CSS then moves the timestamp to the start edge,
  pushes the sender name to the end edge (`margin-inline-start: auto` inside the `flex: 1` wrapper —
  `justify-content` on the header alone does nothing), and mirrors the squared beak corner.
* Persian needs more leading than Latin in Vazirmatn: `line-height: 1.55` on RTL bodies vs `1.36`.
* `document.fonts.check()` returns false for an Arabic-only face probed with Latin sample text —
  use `document.fonts.load(font, sampleText)` and inspect the resolved face count.

## 6. Composer (RC 9 `ui-composer`)

* RC 9's composer is a frame `<div>` (own 1px border, 4 px radius, background
  `status-background-warning-2` when editing) that contains the textarea plus a `surface-neutral`
  toolbar band. There are no semantic classes on the frame — it is a css-in-js Box.
* Selectors that work: `.rc-message-box > div:has(.rc-message-box__textarea)` (the frame),
  `.rc-message-box div:has(> [aria-label*="toolbox"])` (the toolbar, via its
  `Message_composer_toolbox_primary_actions` aria-label) and `… > :last-child` (the submit area).
* Edit mode has **no class either**. `theme.js` detects it by the only language-independent signal:
  a *visible* text button appears in the submit area ("Cancel"). The hint row text is a fallback.
  Detection sets `html[data-xt-editing="on"]`; the send glyph is then masked away and replaced by a
  checkmark via `::after` + `mask: url(data:image/svg+xml,…)`.
* RC gives the textarea `padding-block: 16px` — that plus a 4 px radius frame is what made the
  composer look like a 130 px banner. Overriding padding/min-height brings it to ~78 px.

## 7. Custom properties in a Firefox content script — cascade trap

Firefox injects `content_scripts.css` at **user origin**. Two consequences:

* Our plain declarations beat Rocket.Chat's author CSS (so `!important` is only needed where RC
  itself ships `!important`), but they **lose** to any author-level rule we add at runtime.
  A `<style>` element written by the content script lives in author origin — that is why dynamic
  tokens (font size, radius, avatar, sidebar width, accent) are written as **inline** custom
  properties on `<html>` instead: inline style is author origin with top priority and wins both ways.
* Density ("compact") therefore cannot subtract from the tokens in CSS (inline values would win):
  `apply()` in `theme.js` does the subtraction (font −1 px, avatar −4 px, sidebar −24 px).

## 8. Measuring in headless Chromium

Two traps that cost an hour each:

* Bubbles carry `transition: background-color 120ms`. In headless Chromium without a paint, the
  computed colour stays at the *old* value indefinitely. Always trigger a paint
  (`Page.captureScreenshot` / `Emulation.setDeviceMetricsOverride`) before reading
  `getComputedStyle(...).backgroundColor` after a theme switch.
* Theme/accent tokens are published through a dedicated `<style id="xt-dyn-vars">` sheet rather than
  `element.style.setProperty`. Both work in Firefox, but the stylesheet swap is immune to Chromium's
  stale-style quirks and is easier to inspect in DevTools.
* Changing `data-xt-theme` on `<html>` re-resolves every `var(--xt-*)` consumer instantly — verified
  with a probe element after removing the transition.

## 8b. Escape to home

While a room is open (`[data-qa-rc-room]`, composer, or `/direct|/channel|/group|/team|/live`),
Escape navigates to `/home` (navbar home link, else `FlowRouter`, else `location.assign`).
Dialogs, menus, and message-edit (`data-xt-editing`) keep the native Escape.

Source: `rocket-persian-chrome/content/features/escape-to-home.js`

## 8c. Footer clock

The always-on footer clock (`footer-clock.js`) appends `[data-rp-footer-segment]`
to `.rcx-sidebar-footer` (or its `__content` child when visible). The RC 9
wordmark is left untouched.

## 8d. Typing chip

Rocket.Chat's native "is typing" line (usually above the composer) is marked `data-rp-typing` and
clipped. A replacement chip `#rp-xt-typing-chip.rp-xt-typing` is inserted **after the last user
message** (or its `[data-index]` virtuoso wrapper), aligned like an incoming bubble — even when
that last row is `data-own="true"`. Detection walks the composer/room shell (skipping `.messages-box`)
on its own observer plus a 120ms poll so it does not wait for the bidi message scan. Ignore
`.rp-xt-typing` itself or the chip's own "is typing" text gets clipped.

Source: `rocket-persian-chrome/content/xt-theme/js/theme-runtime.js`

## 8e. Custom chat wallpaper

A photo wallpaper is stored in `chrome.storage.local.xtWallImage` (JPEG data URL, not inside `xt`).
The overlay `#rp-xt-chat-wall` is a canvas inside `.messages-box` (`z-index: -1`).

The extension popup cannot own `<input type="file">`: when the OS picker opens, Chrome destroys the
popup and the file is never saved. That is why a separate `wall-picker` window used to exist.
The picker now runs in the Rocket.Chat tab (`pickChatWallImage` / `__xtPickChatWallImage`) so the
page stays alive, with no extra Chrome window. Settings → انتخاب از دستگاه injects that click into
the active tab.

Source: `rocket-persian-chrome/content/features/chat-wall.js`,
`rocket-persian-chrome/popup/popup-theme-settings.js`

## 9. Rebuilding after a Rocket.Chat upgrade

1. `curl -s https://<your-host>/api/info` → check the version.
2. Re-run the DOM dumps in `docs/` style (`tools/` scripts assume `js()` helpers) and diff the class
   names above.
3. `./tools/verify-extension.sh` then visually check `fixture/index.html` in the new build.

## 10. Pinned message in the timeline

Rocket.Chat renders `t: message_pinned` as a system row, not a normal bubble. Measured against
current Fuselage `MessageSystem` plus `QuoteAttachment`:

```html
<div class="rcx-message-system" role="listitem" data-system-message-type="message_pinned">
  <div class="rcx-message-container--left"><figure class="rcx-avatar">…</figure></div>
  <div class="rcx-message-system__container">
    <div class="rcx-message-system__block">
      <span class="rcx-message-header__name-container">
        <span class="rcx-message-system__name">kian.mashayekhi</span>
      </span>
      <div class="rcx-message-system__body">Pinned a message:</div>
      <span class="rcx-message-system__time">14:14</span>
    </div>
    <div class="rcx-attachment__content">
      <blockquote class="rcx-attachment__details">
        <!-- author row, then .rcx-message-body -->
      </blockquote>
    </div>
  </div>
</div>
```

The quote is a **sibling** of `.rcx-message-system__block`, inside `__container`. Styling only the
block leaves the quote as a second bordered box. `theme.css` turns `__container` into one card and
flattens `.rcx-attachment__details` for `message_pinned` / `message_pinned_e2e`. Quote body uses
`--xt-text` (near-black on light themes); Fuselage `font-pure-white` is remapped on the pin row.
Long `http` links inside `.rcx-message-body` are clamped to two lines. `pinned-messages.js` still
marks `data-rp-pin-preview` (including when the UI string is not English) so the quoted author's
side (`data-own`) follows the original message.

Join / leave rows use the same `rcx-message-system` chip (without `data-rp-pin-event`). The username
often comes from Fuselage `font-pure-white` / a button, which is invisible on a light `--xt-chip`.
`theme.css` forces name/link/button color to `--xt-name` and body/time to `--xt-chip-text`.

Source: `rocket-persian-chrome/content/xt-theme/css/theme.css`, `rocket-persian-chrome/content/features/pinned-messages.js`
