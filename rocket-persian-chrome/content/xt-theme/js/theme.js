/* ============================================================================
   Rocket theme for Rocket.Chat
   Runtime: reads settings, paints <html data-xt-*> attributes + CSS variables.
   Works both as an extension content script and injected straight into a page
   (falls back to localStorage when browser.storage is unavailable).
   ========================================================================= */
(() => {
  'use strict';

  const THEMES = ['telegram-day', 'sand', 'pearl', 'telegram-night', 'midnight', 'ocean'];
  const WALLS = ['none', 'dots', 'gradient', 'bubbles'];

  const DEFAULTS = {
    enabled: true,
    theme: 'telegram-night',
    accent: '',            // '' = theme default
    bubbles: true,
    wall: 'none',
    wallImage: '',
    density: 'cozy',
    fontSize: 13.5,
    radius: 12,
    avatar: 32,
    sidebarWidth: 272,
    clean: true,           // hide "Powered by Rocket.Chat" + clutter
    fab: false,            // floating quick theme switcher (opt-in)
    roundAvatars: true,
    __ver: 2,              // settings schema version (bump when a default must be re-applied)
  };

  const hasExt = typeof browser !== 'undefined' && browser.storage && browser.storage.local;
  const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local;
  const LS_KEY = 'xt-settings';

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  const WALL_IMAGE_VARS = ['--xt-wall-image', '--xt-wall-size', '--xt-wall-repeat', '--xt-wall-pos'];

  const isWallImageDataUrl = (value) =>
    typeof value === 'string' && /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(value.trim());

  /* ----------------------------- colour maths ---------------------------- */
  const hex2rgb = (hex) => {
    const h = hex.replace('#', '').trim();
    const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const n = parseInt(full.slice(0, 6), 16);
    if (Number.isNaN(n)) return { r: 51, g: 144, b: 236 };
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  };
  const rgb2hex = ({ r, g, b }) =>
    '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => {
    const x = hex2rgb(a);
    const y = hex2rgb(b);
    return rgb2hex({ r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t });
  };
  const luminance = (hex) => {
    const { r, g, b } = hex2rgb(hex);
    const f = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const isDarkTheme = (theme) => ['telegram-night', 'midnight', 'ocean'].includes(theme);

  /* --------------------------- settings storage -------------------------- */
  const readSync = () => {
    try {
      const raw = window.localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  };

  /** Calls back with the RAW stored settings object (may be empty). */
  const load = (cb) => {
    const wrap = (r) => cb((r && r.xt) || {});
    if (hasExt) {
      browser.storage.local.get(['xt']).then(wrap, () => cb(readSync()));
    } else if (hasChrome) {
      chrome.storage.local.get(['xt'], wrap);
    } else {
      cb(readSync());
    }
  };

  /* ------------------------------- painting ------------------------------ */
  const root = () => document.documentElement;

  const apply = (s) => {
    const html = root();
    if (!html) return;

    if (!s.enabled) {
      html.removeAttribute('data-xt-theme');
      html.removeAttribute('data-xt-bubbles');
      html.removeAttribute('data-xt-wall');
      html.removeAttribute('data-xt-wall-custom');
      html.removeAttribute('data-xt-density');
      WALL_IMAGE_VARS.forEach((k) => html.style.removeProperty(k));
      html.removeAttribute('data-xt-clean');
      html.removeAttribute('data-xt-avatars');
      return;
    }

    html.setAttribute('data-xt-theme', THEMES.includes(s.theme) ? s.theme : DEFAULTS.theme);
    html.setAttribute('data-xt-bubbles', s.bubbles ? 'on' : 'off');
    html.setAttribute('data-xt-wall', WALLS.includes(s.wall) ? s.wall : 'none');
    html.setAttribute('data-xt-density', s.density === 'compact' ? 'compact' : 'cozy');
    html.setAttribute('data-xt-clean', s.clean ? 'on' : 'off');
    html.setAttribute('data-xt-avatars', s.roundAvatars !== false ? 'round' : 'square');

    // Dynamic tokens are written as INLINE custom properties on <html>.
    // Why inline and not a page <style> element: Firefox injects content-script CSS at
    // *user* origin, so any author-level rule we add inside the page loses the cascade.
    // Inline style is author-origin with the highest priority and always wins.
    const compact = s.density === 'compact';
    const vars = {
      '--xt-font-size': `${clamp((Number(s.fontSize) || 13.5) - (compact ? 1 : 0), 11, 40)}px`,
      '--xt-radius': `${clamp(Number(s.radius) || 12, 4, 22)}px`,
      '--xt-avatar': `${clamp((Number(s.avatar) || 32) - (compact ? 4 : 0), 20, 44)}px`,
      '--xt-sidebar-w': `${clamp((Number(s.sidebarWidth) || 272) - (compact ? 24 : 0), 200, 420)}px`,
      '--sidebar-width': `${clamp((Number(s.sidebarWidth) || 272) - (compact ? 24 : 0), 200, 420)}px`,
    };

    const wallImage = isWallImageDataUrl(s.wallImage) ? s.wallImage.trim() : '';
    if (wallImage) {
      html.setAttribute('data-xt-wall-custom', 'on');
      vars['--xt-wall-image'] = `url("${wallImage.replace(/"/g, '%22')}")`;
      vars['--xt-wall-size'] = 'cover';
      vars['--xt-wall-repeat'] = 'no-repeat';
      vars['--xt-wall-pos'] = 'center center';
    } else {
      html.removeAttribute('data-xt-wall-custom');
    }

    if (s.accent && /^#?[0-9a-f]{3,8}$/i.test(String(s.accent).trim())) {
      const accent = s.accent.startsWith('#') ? s.accent : `#${s.accent}`;
      const dark = isDarkTheme(s.theme);
      vars['--xt-accent'] = accent;
      vars['--xt-accent-ink'] = luminance(accent) > 0.62 ? '#0b1116' : '#ffffff';
      vars['--xt-name'] = dark ? mix(accent, '#ffffff', 0.34) : mix(accent, '#000000', 0.12);
      // outgoing bubble: tinted with the accent, keeps text readable
      vars['--xt-bubble-own'] = dark ? mix(accent, '#0b1116', 0.46) : mix(accent, '#ffffff', 0.84);
      vars['--xt-time-own'] = dark ? mix(accent, '#ffffff', 0.55) : mix(accent, '#000000', 0.22);
    }

    const ACCENT_VARS = ['--xt-accent', '--xt-accent-ink', '--xt-name', '--xt-bubble-own', '--xt-time-own'];
    Object.entries(vars).forEach(([k, v]) => html.style.setProperty(k, v));
    ACCENT_VARS.forEach((k) => {
      if (!(k in vars)) html.style.removeProperty(k);
    });
    WALL_IMAGE_VARS.forEach((k) => {
      if (!(k in vars)) html.style.removeProperty(k);
    });
  };

  /* --------------------------- floating switcher ------------------------- */
  const FAB_ID = 'xt-fab';
  const sunIcon =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a1 1 0 0 1 1 1v1.5a1 1 0 1 1-2 0V5a1 1 0 0 1 1-1Zm0 12.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9ZM4 12a1 1 0 0 1 1-1h1.5a1 1 0 1 1 0 2H5a1 1 0 0 1-1-1Zm13.5 0a1 1 0 0 1 1-1H20a1 1 0 1 1 0 2h-1.5a1 1 0 0 1-1-1ZM6.3 6.3a1 1 0 0 1 1.4 0l1 1a1 1 0 1 1-1.4 1.5l-1-1a1 1 0 0 1 0-1.5Zm9 9a1 1 0 0 1 1.4 0l1 1a1 1 0 1 1-1.4 1.4l-1-1a1 1 0 0 1 0-1.4Zm2.5-9a1 1 0 0 1 0 1.4l-1 1A1 1 0 0 1 15.3 7.3l1-1a1 1 0 0 1 1.5 0Zm-9 9a1 1 0 0 1 0 1.4l-1 1a1 1 0 0 1-1.4-1.4l1-1a1 1 0 0 1 1.4 0ZM12 18a1 1 0 0 1 1 1V20a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1Z"/></svg>';

  const mountFab = (on, settings) => {
    const html = root();
    if (!html) return;
    let el = document.getElementById(FAB_ID);
    if (!on) {
      if (el) el.remove();
      return;
    }
    if (el) return;
    el = document.createElement('button');
    el.id = FAB_ID;
    el.type = 'button';
    el.title = 'تم راکت — کلیک برای تعویض، Shift برای روشن/تیره';
    el.innerHTML = sunIcon;
    el.addEventListener('click', (ev) => {
      const cur = readSync();
      const idx = THEMES.indexOf(cur.theme);
      const next = ev.shiftKey
        ? isDarkTheme(cur.theme)
          ? 'telegram-day'
          : 'telegram-night'
        : THEMES[(idx + 1) % THEMES.length];
      const merged = { ...cur, theme: next, enabled: true };
      save(merged);
      apply(merged);
    });
    html.appendChild(el);
  };

  const save = (s) => {
    try {
      window.localStorage.setItem(LS_KEY, JSON.stringify(s));
    } catch (e) {
      /* ignore */
    }
    if (hasExt) browser.storage.local.set({ xt: s });
    else if (hasChrome) chrome.storage.local.set({ xt: s });
  };

  /* --------------------------------- boot -------------------------------- */
  const paint = (s) => {
    apply(s);
    mountFab(s.enabled && s.fab, s);
  };

  let current = { ...DEFAULTS };

  const start = () => {
    load((raw) => {
      let s = { ...DEFAULTS, ...raw };
      let dirty = false;
      // first run: follow the OS colour scheme instead of guessing
      if (!s.__seen) {
        const wantsLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
        s = { ...s, theme: wantsLight ? 'telegram-day' : 'telegram-night', __seen: true };
        dirty = true;
      }
      // v1 shipped larger sizing defaults; re-seed the size sliders once so existing
      // installs pick up the denser look (everything else is kept).
      // NOTE: compare against the RAW object — DEFAULTS already carries __ver: 2.
      if (raw.__ver !== 2) {
        s = {
          ...s,
          fontSize: DEFAULTS.fontSize,
          radius: DEFAULTS.radius,
          avatar: DEFAULTS.avatar,
          sidebarWidth: DEFAULTS.sidebarWidth,
          __ver: 2,
        };
        dirty = true;
      }
      if (dirty) save(s);
      current = s;
      paint(s);
    });

    // live updates from the popup
    if (hasExt) {
      browser.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.xt) {
          current = { ...DEFAULTS, ...(changes.xt.newValue || {}) };
          paint(current);
        }
      });
    } else if (hasChrome) {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === 'local' && changes.xt) {
          current = { ...DEFAULTS, ...(changes.xt.newValue || {}) };
          paint(current);
        }
      });
    }
    window.addEventListener('storage', (e) => {
      if (e.key === LS_KEY) {
        current = readSync();
        paint(current);
      }
    });

    // the app re-renders <html> children; make sure our button survives
    const mo = new MutationObserver(() => {
      if (current.enabled && current.fab && !document.getElementById(FAB_ID)) {
        mountFab(true, current);
      }
    });
    if (document.documentElement instanceof Node) {
      mo.observe(document.documentElement, { childList: true, subtree: false });
    }

    bidi.start();
  };

  /* --------------------------- composer state ----------------------------- */
  /* RC 9 has no semantic class for "editing a message": the composer frame just
     changes its background token and the submit area gains a text button
     ("Cancel"). Detect that (language-independently, plus the hint text as a
     fallback) and tag <html> so CSS can style the edit affordances. */
  const composerProbe = () => {
    const box = document.querySelector('.rc-message-box');
    const html = document.documentElement;
    if (!box) {
      html.removeAttribute('data-xt-editing');
      return;
    }
    const submit = box.querySelector('div:has(> [aria-label*="toolbox"]) > :last-child');
    const isVisible = (el) => !el.hidden && el.offsetParent !== null && el.getClientRects().length > 0;
    const textButtons = submit
      ? [...submit.querySelectorAll('button')].filter((b) => isVisible(b) && (b.textContent || '').trim().length > 1)
      : [];
    let hint = box.previousElementSibling;
    if (hint && hint.querySelector('.rc-message-box')) hint = null;
    const hintText = hint ? hint.textContent || '' : '';
    const editing = textButtons.length > 0 || /editing|ویرایش/i.test(hintText);
    if (editing) html.setAttribute('data-xt-editing', 'on');
    else html.removeAttribute('data-xt-editing');
    if (hint && /editing|ویرایش/i.test(hintText) && hint.textContent.length < 120 && !hint.hasAttribute('data-xt-hint')) {
      hint.setAttribute('data-xt-hint', '');
    }
  };

  /* ---------------------------- bidi (RTL) -------------------------------- */
  /* Rocket.Chat marks the message body with dir="auto", so the browser already
     resolves per-message direction. What it does NOT do is mirror the bubble
     furniture (timestamp, name, beak corner) — we tag each row with
     data-xt-dir so CSS can flip it. Also lets the composer and sender names
     follow whatever is being typed/shown. */
  const bidi = {
    raf: 0,
    run() {
      this.raf = 0;
      const rows = document.querySelectorAll('.rcx-message');
      for (const row of rows) {
        const body = row.querySelector('.rcx-message-body');
        if (!body) continue;
        const dir = getComputedStyle(body).direction === 'rtl' ? 'rtl' : 'ltr';
        if (row.getAttribute('data-xt-dir') !== dir) row.setAttribute('data-xt-dir', dir);
      }
      const auto = (sel) => {
        document.querySelectorAll(sel).forEach((el) => {
          if (!el.hasAttribute('dir')) el.setAttribute('dir', 'auto');
        });
      };
      auto('textarea.rc-message-box__textarea');
      auto('.rcx-sidebar-item__title a');
      composerProbe();
    },
    schedule() {
      if (!this.raf) this.raf = requestAnimationFrame(() => this.run());
    },
    start() {
      this.run();
      const mo = new MutationObserver(() => this.schedule());
      const attach = () => {
        const messages = document.querySelector('.messages-box');
        const body = document.body;
        const root = messages instanceof Node ? messages : body;
        if (root instanceof Node) mo.observe(root, { childList: true, subtree: true, characterData: true });
        // the composer lives next to the message list, so watch the body too
        if (body instanceof Node) {
          mo.observe(body, { childList: true, subtree: false, attributes: true, attributeFilter: ['class'] });
        }
        this.schedule();
      };
      if (document.body instanceof Node) attach();
      else document.addEventListener('DOMContentLoaded', attach, { once: true });
      // typing in the composer can flip direction mid-sentence
      document.addEventListener('input', (e) => {
        if (e.target && e.target.closest && e.target.closest('.rc-message-box')) this.schedule();
      }, true);
      window.addEventListener('hashchange', () => this.schedule());
    },
  };


  // expose for debugging / manual use in the console
  window.__xtTheme = { apply, save, load, themes: THEMES, defaults: DEFAULTS };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
    // paint as early as possible to avoid a flash of the stock theme
    apply({ ...DEFAULTS, ...readSync() });
  } else {
    start();
  }
})();
