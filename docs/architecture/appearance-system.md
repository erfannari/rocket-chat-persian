# Appearance system — design style × color theme

## Scope

How the Rocket Persian Chrome extension composes **visual language** (design style) with **color palette** (existing six XT themes) without duplicating theme definitions.

## Before (theme-only)

| Piece | Role | Source |
| --- | --- | --- |
| `chrome.storage.local.xt` | Settings blob (theme id, bubbles, wall, sizes, …) | `popup/popup-theme-settings.js` |
| `theme-runtime.js` | Sets `data-xt-*` on `<html>`, inline `--xt-*` overrides | `content/xt-theme/js/theme-runtime.js` |
| `theme.css` | Six palettes + Rocket.Chat shell/bubble styling via `--xt-*` | `content/xt-theme/css/theme.css` |
| `xt-theme.js` | Fetches/injects CSS, boots runtime | `content/features/xt-theme.js` |

Color themes are selected by `xt.theme` (`telegram-day`, `sand`, `pearl`, `telegram-night`, `midnight`, `ocean`).

## After (two-axis)

| Axis | Storage field | DOM hook | Styles |
| --- | --- | --- | --- |
| Design style | `xt.designStyle` (`classic` \| `liquid-glass`; legacy `glassmorphism` → `liquid-glass`) | `data-xt-design-style` | `design-liquid-glass.css` + `liquid-glass-runtime.js` (SVG + press feedback) |
| Color theme | `xt.theme` (unchanged) | `data-xt-theme` | `theme.css` palettes (unchanged) |

Registry: `shared/design-styles.js` (`normalizeDesignStyle`, `DESIGN_STYLES` for popup).

Pipeline: popup `saveXt` → storage → `XT_SETTINGS_UPDATED` / `storage.onChanged` → `applyXtThemePatch` → inject fonts + `theme.css` + `design-glassmorphism.css` → `__xtTheme.syncPaint` → `apply()` sets attributes.

## Migration

- Missing or invalid `designStyle` → `classic` via `normalizeDesignStyle()` (no overwrite of `theme`).
- Existing users keep their six theme ids; glass is opt-in.

## Adding another design style

1. Add id to `DESIGN_STYLE_IDS` and metadata in `shared/design-styles.js`.
2. Add `content/xt-theme/css/design-<id>.css` scoped with `html[data-xt-design-style="<id>"]`, consuming `--xt-*` tokens only.
3. Register `STYLE_IDS`, inject URL in `xt-theme.js` alongside existing design sheets.
4. Add popup preview card in `buildDesignStyleCards()`.

No new color themes required.

## Sources

- `rocket-persian-chrome/shared/design-styles.js`
- `rocket-persian-chrome/content/xt-theme/js/theme-runtime.js`
- `rocket-persian-chrome/content/xt-theme/css/design-glassmorphism.css`
- `rocket-persian-chrome/content/features/xt-theme.js`
- `rocket-persian-chrome/popup/popup-theme-settings.js`

## Related

- [Rocket.Chat DOM notes](../modules/rocket-chat-dom-notes.md)
- [Changelog](../changelog/CHANGELOG.md)