# انتشار خودکار افزونه

**Scope:** ساخت ZIP کروم، فایرفاکس و سافاری و آپلود آن‌ها به GitHub Releases با هر پوش روی `main`.

با پوش روی `main` (یا اجرای دستی workflow از تب Actions)، GitHub Actions اسکریپت پک را اجرا می‌کند و فایل‌های ZIP را روی انتشار `v{version}` می‌گذارد. نسخه از `rocket-persian-chrome/manifest.json` خوانده می‌شود.

اگر همان تگ از قبل وجود داشته باشد (مثلاً چند پوش بدون bump نسخه)، فایل‌های release با `--clobber` جایگزین می‌شوند و تگ `v{version}` به commit جدید `main` منتقل می‌شود.

## جریان

1. `scripts/sync-browser-extensions.sh` — کپی سورس مشترک از کروم به فایرفاکس/سافاری (به‌جز `manifest.json` و `README.md`) و هم‌تراز کردن `version` در مانیفست‌ها.
2. `tools/pack.sh` — سه ZIP در `dist/` (در git نیست).
3. `tools/publish-release.sh` — `gh release create` یا `gh release upload` + به‌روزرسانی تگ. متن release کل `docs/changelog/CHANGELOG.md` است (هر نسخه و تغییرش) به‌علاوهٔ راهنمای ZIP. همان فایل هم با نام `CHANGELOG.md` بین assetها آپلود می‌شود.
4. `.github/workflows/release.yml` — trigger روی `push` به `main` و `workflow_dispatch`.

## خروجی در Releases

متن هر release کل `docs/changelog/CHANGELOG.md` است تا تغییر هر نسخه در همان صفحه دیده شود. با هر پوش روی `main`، release `v{version}` این متن و ZIPها را دوباره می‌نویسد. نسخهٔ جدید یک release تازه می‌سازد.

- `rocket-persian-chrome.zip`
- `rocket-persian-firefox.zip`
- `rocket-persian-safari.zip`
- همان نام‌ها با پسوند نسخه، مثلاً `rocket-persian-chrome-2.0.29.zip`
- `CHANGELOG.md`

## پیش‌نیاز روی GitHub

- **Actions** برای مخزن روشن باشد.
- Workflow روی شاخهٔ `main` باشد (همان شاخه‌ای که push می‌کنید).
- برای هر انتشار جدید با شمارهٔ جدید، قبل از push فیلد `version` را در سه manifest (یا فقط کروم + sync) بالا ببرید؛ برای پوش‌های میانی همان نسخه فقط ZIPها عوض می‌شوند.

## تست محلی

```bash
bash tools/pack.sh
ls -lh dist/rocket-persian-*.zip
```

آپلود release فقط در CI (نیاز به `GH_TOKEN` و `GITHUB_SHA`).

## Source

- `tools/pack.sh`
- `tools/publish-release.sh`
- `scripts/sync-browser-extensions.sh`
- `.github/workflows/release.yml`
- `rocket-persian-chrome/manifest.json` (منبع نسخه)

## Related

- [README.md](../../README.md)