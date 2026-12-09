# AniWorld Enhanced

<p align="center">
  <img src="docs/img/device-shot.png" alt="Device Shots">
</p>

A cross-browser (Firefox MV2 & Chrome MV3) extension that auto-skips openings (OP) and endings (ED) on [aniworld.to](https://aniworld.to) using the [AniSkip](https://api.aniskip.com) API, with seamless in-page next-episode autoplay, Zen Browser & Firefox fullscreen support, speed control, and more. Originally forked from [Ziegel8171/Aniworld-AP](https://github.com/Ziegel8171/Aniworld-AP).

> [!NOTE]
> **Works on mobile too** — AniWorld Enhanced runs in Firefox for Android just like on desktop. Install it from
> [addons.mozilla.org](https://addons.mozilla.org/en-US/firefox/addon/aniworld-enhanced/) on your phone: the overlay scales
> with the player, the settings popup is the same, and nothing needs to be configured differently.

<p align="center">
  <img src="docs/img/screenshot-popup.png" alt="The settings popup in the AniWorld theme, General tab" width="340">
</p>

<p align="center">
  <img src="docs/img/screenshot-voe.png" alt="The overlay on a VOE player with numbered markers for the opening and ending segments, the skip button, the speed control, the next-episode button and the info toggle" width="760">
</p>

<p align="center"><em>The numbers mark the overlay controls: 1 opening marker, 2 ending marker, 3 next-episode button, 4 skip button, 5 speed control, 6 info toggle.</em></p>

## Installation

### From Mozilla Add-ons

[![add to Firefox](https://img.shields.io/amo/v/aniworld-enhanced?label=add%20to%20Firefox&style=for-the-badge&logo=firefox)](https://addons.mozilla.org/en-US/firefox/addon/aniworld-enhanced/)

Install the signed build from addons.mozilla.org. Updates are delivered automatically.

### From a release ZIP (Firefox temporary / Chrome unpacked)

1. Download the matching `.zip` (`*-firefox.zip` or `*-chrome.zip`) from the [latest release](https://github.com/sioXD/AniWorld-Enhanced/releases/latest) and extract it.
2. **Firefox:** Open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → select `manifest.json`.
3. **Chrome / Chromium:** Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

Temporary add-ons in Firefox are removed when Firefox restarts. For a permanent Firefox install use the AMO build (or a self-built signed `.xpi`).

### Requirements

- **Firefox 142.0+** (Desktop, Zen Browser, or Android) or **Chrome / Chromium 121+**.
- The extension only activates inside the VOE player iframe on `aniworld.to` and needs network access to the AniSkip API.

## Highlights

Key features and improvements built on top of the original [AniWorld AP](https://github.com/Ziegel8171/Aniworld-AP) base:

### Added

- **Speed Control** - Adjust playback speed (0.25× to 5×) via -/+ buttons, click center to reset to 1×
- **Speed Control Settings** - Toggle speed buttons on/off (+ Remember speed across episodes)
- **Next Episode** - Switches to the next episode in place, starts playback automatically and stays in fullscreen (muted fallback until the first interaction); also triggerable manually with the next-episode button in the player
- **Ending Countdown** - When an ending starts, the Skip Ending box smoothly expands upward after a short delay with a 10-second countdown timer (including pause sync, instant jump, and cancel) that automatically switches to the next episode
- **Always Show Skip Button** - Skip 90s if no OP/ED is playing
- **Version** and the **update date** are now shown

### Changes

- **Redesigned Skip Button** - design matching the speed control, gradient moved to the type badge
- **Layout** - Controls rearranged: info toggle at top-right, skip/speed/panel at bottom
- **Info Toggle** - Info icon (top-right) replaces double-arrow, opens the AniSkip panel

## TODOs

- (maybe) Automatic sync with `MyAnimeList (MAL)` or `AniList (AL)`

## Development

### Requirements

- Firefox 142+ for testing
- [Node.js](https://nodejs.org/) + `npm install --global web-ext` (packaging only)

### Local development

1. Edit the files under `src/`.
2. Open `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on…** → `manifest.json`.
3. Reload the extension in `about:debugging` and refresh the aniworld.to page after every change.
4. Test on aniworld.to with various anime/episodes

### Packaging

```powershell
# Windows
pack.ps1
```

```bash
# Linux / macOS
./pack.sh
```

Both scripts stamp the current version and date into `src/popup.html` and build two browser-specific ZIPs into `web-ext-artifacts/`: `*-firefox.zip` (Manifest V2, zero-setup permissions on Firefox & Zen Browser) and `*-chrome.zip` (Manifest V3) via `web-ext build`. `web-ext` must be installed globally. The files that end up in the archives are defined in `.web-ext-config.mjs` (it also applies to `web-ext lint` and `web-ext sign`).

### Releasing (CI/CD)

Change the `version` field in `manifest.json` to the next version and push the change to `main`:

```bash
# Set "version": "1.7.2" in manifest.json first.
git add manifest.json
git commit -m "bump version to 1.7.2"
git push origin main
```

The release workflow compares the previous and current manifest versions. When the version changes, it automatically creates the matching `v<version>` tag and GitHub Release with the built extension ZIP. Manifest changes that do not change the version do not create a release. If `AMO_ENABLED` and the AMO secrets are configured, the signed extension is also published to AMO.
