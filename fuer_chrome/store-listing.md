# Chrome Web Store — AniWorld Enhanced

Alle Texte, URLs und Begründungen zum direkten Kopieren ins Chrome Web Store Developer Dashboard.

---

## URLs

| Feld im Chrome Web Store | URL |
| --- | --- |
| **Offizielle URL (Official URL / Website)** | `https://sioxd.github.io/AniWorld-Enhanced/` |
| **URL der Startseite (Homepage URL)** | `https://github.com/sioXD/AniWorld-Enhanced` |
| **Support-URL** | `https://github.com/sioXD/AniWorld-Enhanced/issues` |

> **Kategorie-Empfehlung:** `Unterhaltung` (*Entertainment*) oder `Tools`  
> **Sprachen:** Deutsch & Englisch  
> **Upload-Paket:** `web-ext-artifacts/aniworld_enhanced-<version>-chrome.zip` (erstellt über `powershell -File pack.ps1`)

---

## Kurzbeschreibung (Summary — max. 132 Zeichen)

### Deutsch (123 Zeichen)
```text
Überspringt Intros, Outros & Recaps auf aniworld.to per AniSkip — mit 10s-Outro-Countdown, Autoplay, Vollbild & Speed-Regler.
```

### English (128 Zeichen)
```text
Auto-skip anime openings, endings & recaps on aniworld.to via AniSkip — with 10s ending countdown, autoplay, fullscreen & speed.
```

---

## Ausführliche Beschreibung (Description)

### Deutsch
```text
AniWorld Enhanced verbessert den Videoplayer auf aniworld.to mit komfortablen Wiedergabe- und Skip-Funktionen — direkt integriert, ohne Account und ohne Tracking.

✨ FUNKTIONEN

• Intelligentes Überspringen (AniSkip-Integration)
  Erkennt automatisch Anime, Staffel und Episode und markiert Openings (OP), Endings (ED), Mixed-Segmente und Recaps direkt auf der Zeitleiste des VOE-Players. Überspringe Segmente per Klick oder vollautomatisch.

• 10-Sekunden-Outro-Countdown
  Sobald ein Ending startet, klappt die Skip-Box sanft nach oben aus und zählt 10 Sekunden bis zur nächsten Folge herunter — inklusive Pause-Synchronisation, Direkt-Wechsel per Klick und Abbrechen-Button (×).

• Nahtloser Episodenwechsel & Autoplay im Vollbild
  Wechselt am Folgenende oder über den Nächste-Folge-Button in der Player-Leiste direkt ohne Seiten-Reload zur nächsten Episode (inkl. automatischem Staffelübergang unter Überspringen von Film-/Special-Staffeln) und hält dabei den Vollbildmodus aktiv.

• Geschwindigkeitsregler direkt im Player
  Steuere das Wiedergabetempo von 0,25× bis 5,0× in 0,25×-Schritten direkt in der Player-Leiste, setze es per Klick auf 1,0× zurück und merke dir dein Tempo automatisch über Episoden hinweg.

• Manueller Skip & Community-Zeiten einreichen
  Falls für eine Episode noch keine AniSkip-Zeiten vorliegen, springe per manuellem Skip-Button (standardmäßig 85 s, frei konfigurierbar von 5–180 s) vor und reiche die Zeit direkt mit einem Klick bei AniSkip ein.

• Sprachspeicher & Gesehen-Status
  Merkt sich deine bevorzugte Audio-/Untertitelspur auf aniworld.to und synchronisiert den Gesehen-Status im eingeloggten Zustand.

• Vollständig anpassbar (Deutsch & Englisch)
  Zwei abgestimmte Themes (AniWorld & Classic), eigene Farben und Deckkraft für Zeitleisten-Markierungen, getrennter OP/ED-Skip-Versatz (−10 s bis +10 s) und manuelle Skip-Dauer.

🔒 DATENSCHUTZ
Alle Einstellungen und der Anime-Cache bleiben ausschließlich lokal in deinem Browser. Kein Tracking, keine Analytics, kein Benutzerkonto.

ℹ️ HINWEIS
Open-Source-Projekt (MIT-Lizenz). Nicht verbunden mit aniworld.to, VOE oder AniSkip. Skip-Zeiten stammen aus der AniSkip-Community-Datenbank.
```

### English
```text
AniWorld Enhanced upgrades the video player experience on aniworld.to with smart skip controls, seamless autoplay, and playback tools — built directly into the player with zero tracking and no account required.

✨ FEATURES

• Smart Opening, Ending & Recap Skipping (AniSkip)
  Automatically detects the current anime, season, and episode, highlights OP, ED, mixed segments, and recaps on the VOE timeline, and lets you skip manually or automatically.

• 10-Second Ending Countdown
  Shortly after an ending starts, the Skip Ending box smoothly expands upward with a 10-second countdown to the next episode — pauses automatically when you pause the video, jump immediately on click, or cancel anytime with ×.

• Seamless In-Page Next Episode & Persistent Fullscreen
  Advances to the next episode (and seamlessly across seasons while skipping movie/special seasons) without reloading the page, keeping fullscreen active and starting playback automatically.

• Built-In Playback Speed Control
  Adjust speed from 0.25× to 5.0× in 0.25× steps right inside the player control bar, click the readout to reset to 1.0×, and remember your speed across episodes.

• Configurable Manual Skip & Community Submissions
  When no AniSkip timestamps exist yet, use the customizable manual skip button (default 85s, configurable from 5s to 180s) and submit new timestamps to the AniSkip community in one click.

• Language Memory & Watched Sync
  Remembers your preferred audio/subtitle track on aniworld.to and syncs watched status automatically when signed in.

• Fully Customizable (English & German)
  Two curated themes (AniWorld & Classic), custom progress-bar marker colors and opacity, separate OP/ED skip offset (−10s to +10s), and manual skip duration.

🔒 PRIVACY
All settings, speed preferences, language choices, and anime lookup caches are stored locally in your browser. Zero telemetry, zero ads, no external tracking.

ℹ️ DISCLAIMER
Open-source (MIT License). Not affiliated with aniworld.to, VOE, or AniSkip. Timestamps are provided by the AniSkip community database.
```

---

## Chrome Web Store — Privacy & Permission Begründungen (für das Review-Formular)

### Single Purpose Description (Einzelzweck)
```text
Enhances video playback on aniworld.to by adding AniSkip intro/outro/recap skipping, a next-episode countdown with seamless autoplay, playback speed controls, and persistent language/fullscreen preferences inside the embedded VOE player.
```

### Permission Justifications

- **`storage`:** Stores user preferences (auto-skip toggles, themes, marker colors, skip offset, manual skip duration), preferred audio/subtitle language, playback speed, and a local anime MAL-ID cache strictly inside `chrome.storage.local` and temporary window fullscreen state in `chrome.storage.session`.
- **`activeTab`:** Pushes updated settings from the extension popup live to the currently active tab without requiring a page reload.
- **`webNavigation`:** Detects when the embedded VOE player iframe inside an `aniworld.to` tab commits or finishes loading (including during in-page episode switches) so the player overlay can be injected reliably.
- **`scripting`:** Injects the player overlay script (`src/content.js`), shared defaults (`src/defaults.js`), and styles (`src/styles.css`) exclusively into the VOE player subframe of `aniworld.to` tabs.
- **`host_permissions` (`<all_urls>`, `https://api.aniskip.com/*`):**
  - `https://api.aniskip.com/*` is used to fetch community skip timestamps, vote on timestamps, and submit new segments when the user explicitly confirms.
  - `<all_urls>` is required because the VOE video hoster embedded inside `aniworld.to` rotates its mirror domains frequently; the background service worker strictly checks that the parent tab belongs to `aniworld.to` before injecting into the player subframe or resolving the hoster redirect URL. It never injects into unrelated websites.
- **Remote Code:** **No** — all JavaScript executes locally from the packaged extension bundle.

### Datenschutz-Fragebogen (Data Usage)
- **Werden Nutzerdaten erhoben?** Nein (keine personenbezogenen Daten, kein Browserverlauf, keine Analytics). Lediglich bei aktivem Einreichen eigener Skip-Zeiten wird eine zufällig lokal generierte UUID (`userId`) an `api.aniskip.com` gesendet, um Missbrauch/Spam im Community-Dienst zu verhindern.
- **Datenverkauf / Werbung / Bonität:** Alle 3 Zertifizierungen mit **Ja (Bestätigen)** abhaken.

---

## Enthaltene Grafiken in `fuer_chrome/` (alle 24-Bit-PNG ohne Alpha)

| Datei | Auflösung | CWS-Slot |
| --- | --- | --- |
| `screenshot-1-player-overlay.png` | `1280 × 800` | Screenshot 1 — VOE Player Overlay & Timeline Markers |
| `screenshot-2-ending-countdown.png` | `1280 × 800` | Screenshot 2 — 10s Outro-Countdown & Seamless Autoplay |
| `screenshot-3-aniskip-save.png` | `1280 × 800` | Screenshot 3 — Manual Skip, AniSkip Save Card & Info Panel |
| `screenshot-4-popup-themes.png` | `1280 × 800` | Screenshot 4 — Settings Popup (AniWorld & Classic Themes) |
| `screenshot-5-customization.png` | `1280 × 800` | Screenshot 5 — Colors, Skip Offsets & Privacy |
| `promo-small-440x280.png` | `440 × 280` | Kleine Werbekachel (Small Promo Tile) |
| `promo-marquee-1400x560.png` | `1400 × 560` | Große Werbekachel (Marquee Promo Tile) |
