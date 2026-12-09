# AniWorld Enhanced — Agent Guide

## Project

Cross-browser WebExtension (Firefox 142+ MV2 & Chrome/Chromium MV3) that auto-skips anime openings/endings on aniworld.to using the AniSkip API, with seamless in-page autoplay, fullscreen persistence, ending countdown, and speed controls. Originally forked from `Ziegel8171/Aniworld-AP`.

## Key facts

- **Zero toolchain.** Vanilla JS, no package.json, no npm, no bundler, no TypeScript, no tests.
- **Cross-browser (Firefox MV2 + Chrome MV3).** Single shared `src/` codebase using `browser.*` with a lightweight `chrome` namespace shim in `src/defaults.js` and runtime feature detection in `src/background.js` (`action` vs `browserAction`, `scripting` vs `tabs.executeScript`). Root `manifest.json` stays **Manifest V2** so Firefox & Zen Browser grant `<all_urls>` automatically with zero setup (on fresh install, `about:debugging`, and AMO updates); `pack.ps1`/`pack.sh` generate the Chrome **Manifest V3** package automatically from it (Chrome grants MV3 `host_permissions` automatically).
- **No dev server.** Load directly in Firefox (`about:debugging` → Load Temporary Add-on → `manifest.json`) or build the Chrome ZIP with `pack.ps1` and load unpacked in `chrome://extensions`.
- **Packaging:** `powershell -File pack.ps1` or `./pack.sh` (requires `npm install --global web-ext`). Produces two clean store ZIPs in `web-ext-artifacts/`: `aniworld_enhanced-<version>-firefox.zip` (Firefox MV2, 0 AMO warnings) and `aniworld_enhanced-<version>-chrome.zip` (Chrome MV3, clean CWS upload). Ignore rules for `lint`/`build`/`sign` live in `.web-ext-config.mjs` — never add `--ignore-files` flags back to the scripts.
- **Release:** Change the `version` field in `manifest.json` and push the commit to `main` → GitHub Actions in `.github/workflows/release.yml` detects the version change, creates the matching `v<version>` Git tag and Release with both Firefox MV2 & Chrome MV3 ZIPs. Optionally publishes the Firefox MV2 package to AMO if `AMO_ENABLED` variable and `AMO_JWT_ISSUER`/`AMO_JWT_SECRET` secrets are set. The popup footer shows the version from `runtime.getManifest()` and a build date that `pack.*` stamps into `<span id="releaseDate">` — never hardcode those two strings by hand. The Astro docs under `docs/` read `manifest.json`'s `version` automatically at build time (`docs/src/data/site.ts`), and `.github/workflows/docs.yml` redeploys them on `manifest.json` or `docs/**` pushes.
- **Entrypoints:** `src/defaults.js` (shared `DEFAULT_SETTINGS` + `browser` shim), `src/background.js` (MV2 persistent background in Firefox / MV3 service worker in Chrome), `src/aniworld.js` (aniworld.to content script), `src/content.js` (injected into VOE iframe), `src/popup.js` (settings popup).

## Architecture

- `background.js` proxies AniSkip/Jikan API calls, injects `content.js` + `styles.css` into VOE iframes via `webNavigation.onCompleted`.
- `aniworld.js` parses anime/episode/season from breadcrumbs/DOM, handles next-episode navigation and language selection.
- `content.js` runs inside the VOE player iframe, manages skip logic, progress bar markers and speed control.
- Cross-frame messaging via `postMessage` (`ANISKIP_NEXT_EPISODE`, `ANISKIP_MARK_SEEN`, `ANISKIP_AUTO_PLAY`, etc.).
- Settings stored in `browser.storage.local`; cached anime lookups stored same way.

## Conventions

- i18n: inline translation objects in `content.js` (en/de) and `popup.js` (en/de). `data-i18n` attributes on HTML elements. There is no `_locales/` and no `browser.i18n.getMessage()` — the add-on name and description are hardcoded in `manifest.json`, because the UI language follows the popup setting and `browser.i18n` cannot be switched at runtime.
- Theming: CSS custom properties. The injected overlay (`styles.css`) selects on `.theme-classic` / `.theme-aniworld`, which `content.js` sets as a class on `#aniskip-container`; the popup (`popup.html` inline `<style>`) selects on `body[data-theme="classic"]` / `body[data-theme="aniworld"]`, set by `applyTheme()` in `popup.js`.
- Always use `browser.storage.local.get()` with default values (not bare key access). The defaults live in `src/defaults.js` as `DEFAULT_SETTINGS` — never inline a literal that exists there.
- Adding a setting = one entry in `DEFAULT_SETTINGS`, one `.setting-row` in the matching tab panel of `popup.html` (id must match the key, no `checked`/`value` attributes), and two i18n entries in `popup.js`. `popup.js` collects controls from the DOM and derives load/save from the element type, so no list needs updating.
- The popup has three tabs (General / Styles / Advanced) built from `.tab` buttons + `.tab-panel` divs, with a sliding `.tab-indicator`. Inside a panel, rows are grouped in `.section` blocks with `.section-header` / `.section-title`. A row with `data-depends-on` must sit in the same panel as its parent control, otherwise the disabled state points at a switch the user cannot see.
- Popup height is capped at 600px by Firefox/Chrome: `.content` uses `max-height: 360px`, keep header + tabs + content + footer under that.
- Manual testing only: load in Firefox, navigate to aniworld.to, test with various anime/episodes.

## Gotchas

- `content.js` skips itself if `window.location.hostname` includes `aniworld.to` — it only runs inside the VOE iframe.
- `background.js` ignores top-level frames (`frameId === 0`) — it only injects into subframes whose parent is aniworld.to.
- No source maps, no debug builds. Edit → reload in `about:debugging` → test.
