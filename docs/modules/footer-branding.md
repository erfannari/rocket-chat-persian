# فوتر سایدبار

**Scope:** ساعت همیشه-روشن فوتر سایدبار (تاریخ و ساعت جلالی + پیام خوش‌آمد).

## رفتار

وقتی اسکریپت محتوا روی یک صفحه Rocket.Chat فعال است:

1. ساعت جلالی و پیام خوش‌آمد در `.rcx-sidebar-footer` سوار می‌شود (نه داخل `__content`، چون حالت clean تم راکت آن را مخفی می‌کند).
2. بدون تنظیم جداگانه روشن می‌ماند و در `teardownContent()` برداشته می‌شود.
3. با تم راکت: خوش‌آمد `--xt-name`، ساعت `--xt-muted`، خط جداکننده `--xt-border` (دیگر inherit خاکستری Fuselage در تم روشن نیست).

ناظرهای DOM فقط وقتی به یک `Node` واقعی وصل می‌شوند؛ نبودن `document.body` / `document.head` دیگر بوت را با خطای `MutationObserver.observe` قطع نمی‌کند.

## Source

- `rocket-persian-chrome/content/features/footer-clock.js`
- `rocket-persian-chrome/content/styles/footer-clock.css`
- `rocket-persian-chrome/content/feature-manager.js`
- `rocket-persian-chrome/manifest.json` (`web_accessible_resources` → `content/styles/footer-clock.css`)

## Related

- [یادداشت‌های DOM Rocket.Chat](rocket-chat-dom-notes.md)
- [انتشار خودکار](../workflows/release.md)