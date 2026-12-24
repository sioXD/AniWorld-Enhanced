// VOE AniSkip Content Script
// Integrates AniSkip with VOE.sx's JWPlayer
// Enhanced with language selection, speed control and auto-play

(function () {
	"use strict";

	// Don't run on AniWorld main page - only in iframes
	if (window.location.hostname.includes("aniworld.to")) {
		return;
	}

	// Don't run if we're the top window (not in an iframe)
	// unless directly on a VOE domain
	if (window.self === window.top && !window.location.hostname.includes("voe")) {
		return;
	}

	// Guard against duplicate injection in the same window/frame
	if (window.__voeAniSkipInjected) {
		return;
	}
	window.__voeAniSkipInjected = true;

	let isUnloading = false;

	// While the frame navigates to the next episode by itself, the fresh player
	// would show its big "play" icon until playback starts. Hide it for that
	// window; the flag lives in sessionStorage so the new document sees it.
	const AUTO_NAV_KEY = "aniskipAutoNav";
	let autoNavStyle = null;
	let startedFromAutoNav = false;

	function hideAutoNavStyle() {
		autoNavStyle?.remove();
		autoNavStyle = null;
		try {
			sessionStorage.removeItem(AUTO_NAV_KEY);
		} catch (e) {}
	}

	try {
		const startedAt = Number(sessionStorage.getItem(AUTO_NAV_KEY));
		if (startedAt && Date.now() - startedAt < 20000) {
			startedFromAutoNav = true;
			autoNavStyle = document.createElement("style");
			autoNavStyle.textContent =
				".jw-display-icon-container, .jw-icon-display, .jw-display, .jw-preview, div.spin, img.icon { opacity: 0 !important; } html, body, * { cursor: none !important; } body { background: #000 !important; }";
			(document.head || document.documentElement).appendChild(autoNavStyle);
			setTimeout(hideAutoNavStyle, 12000);
		}
	} catch (e) {}

	// Self-navigation: the parent asks this frame to load the next episode itself.
	// A same-origin navigation initiated from inside the frame carries the user
	// activation over, so the next episode can start unmuted. Registered here,
	// before the player is initialized, so it works on a not-yet-ready frame.
	window.addEventListener("message", (event) => {
		if (
			event.data?.type === "ANISKIP_NAVIGATE_TO" &&
			typeof event.data.url === "string" &&
			(event.source === window.top || event.source === window.parent)
		) {
			try {
				const parsed = new URL(event.data.url, window.location.href);
				if (parsed.protocol === "https:" || parsed.protocol === "http:") {
					isUnloading = true;
					try {
						sessionStorage.setItem(AUTO_NAV_KEY, String(Date.now()));
					} catch (e) {}
					window.location.href = parsed.href;
				}
			} catch (e) {}
		}
	});

	// Check if this is a VOE player page (has JWPlayer)
	function isVOEPage() {
		if (
			document.querySelector(".jw-video") ||
			document.querySelector(".jw-wrapper") ||
			document.querySelector("#jw-loader")
		) {
			return true;
		}
		if (typeof window.jwplayer === "function") {
			return true;
		}
		if (document.querySelector("video")) {
			return true;
		}
		return false;
	}

	// Wait for VOE player to be ready
	function waitForVOE(callback, maxAttempts = 20) {
		let attempts = 0;
		const check = () => {
			attempts++;
			if (isVOEPage()) {
				callback();
				return;
			}
			if (attempts < maxAttempts) {
				setTimeout(check, startedFromAutoNav ? 150 : 500);
			}
		};
		check();
	}

	// Main extension code
	function runExtension() {
		console.log("VOE AniSkip: Content script running on", window.location.href);

		const SKIP_PEEK_DURATION_MS = 6000;
		const ENDING_COUNTDOWN_DELAY_MS = 2000;
		const ENDING_COUNTDOWN_DURATION_MS = 10000;

		let state = {
			player: null,
			skipTimes: [],
			currentMalId: null,
			currentEpisode: null,
			currentSeason: null,
			currentVideoId: null,
			animeInfo: null,
			settings: { ...DEFAULT_SETTINGS },
			settingsLoaded: false,
			topFullscreen: false,
			ui: {
				container: null,
				skipButton: null,
				panel: null,
				nextEpisodeButton: null,
				speedControl: null,
				syncWithPlayerControls: null,
			},
			nextEpisodeAvailable: false,
			skippedSegments: new Set(),
			activeSegmentId: null,
			skipPeekActive: false,
			skipPeekTimer: null,
			skipButtonHovered: false,
			endingCountdown: {
				segmentId: null,
				pending: false,
				active: false,
				delayRemainingMs: 0,
				remainingMs: ENDING_COUNTDOWN_DURATION_MS,
				lastFrameTime: 0,
				lastDisplayedSec: null,
				rafId: null,
				dismissedSegments: new Set(),
			},
			pendingSkipConfirm: null,
			skipConfirmTimeout: null,
			skipConfirmCleanupTimer: null,
			skipWidthTimer: null,
			initialized: false,
		};

		// Translations object for content script
		const translations = {
			en: {
				typeOpening: "Opening",
				typeEnding: "Ending",
				typeMixedOpening: "Mixed Opening",
				typeMixedEnding: "Mixed Ending",
				typeRecap: "Recap",
				skipButtonText: "Skip",
				nextEpisodeButton: "Next episode",
				endingCountdownLabel: "Next episode in",
				endingCountdownGo: "Play next episode now",
				panelInitializing: "Initializing...",
				panelAnime: "Anime:",
				panelSeason: "Season:",
				panelEpisode: "Episode:",
				panelMalId: "MAL ID:",
				panelChange: "Change",
				panelSkipSegments: "Skip Segments:",
				panelSearchPlaceholder: "Search anime...",
				panelSearchButton: "Search",
				panelSubmitSkipTime: "Submit Skip Time:",
				panelType: "Type:",
				panelStart: "Start:",
				panelEnd: "End:",
				panelSet: "Set",
				panelSubmit: "Submit",
				panelRefresh: "Refresh",
				panelCancel: "Cancel",
				toggleBtnTitle: "AniWorld Enhanced Settings",
				tabSettings: "Settings",
				tabAniSkip: "AniSkip",
				sectionAutoSkip: "Auto-Skip",
				sectionPlayback: "Playback",
				qsAutoSkipOp: "Auto-Skip Intro",
				qsAutoSkipEd: "Auto-Skip Outro",
				qsAutoSkipRecap: "Auto-Skip Recap",
				qsNextEpisode: "Next Episode (Autoplay)",
				qsEndingCountdown: "Outro Countdown (10s)",
				summarySkipsSingle: "1 Skip",
				summarySkipsPlural: "$1 Skips",
				summaryNoSkips: "No skips",
				summaryLoading: "Loading...",
				summaryUnknown: "Unknown episode",
				summaryOpenAniSkip: "Open AniSkip details",
				summaryMovieLabel: "Movie $1",
				voteUpvote: "Upvote",
				voteDownvote: "Downvote",
				skipConfirmSave: "Save as $1 with AniSkip?",
				skipConfirmSaving: "Saving...",
				skipConfirmSaved: "Saved!",
				skipConfirmFailed: "Save failed",
				skipConfirmYes: "Save segment",
				skipConfirmNo: "Dismiss",
				skipConfirmYesLabel: "Save",
				skipConfirmNoLabel: "Dismiss",
				statusWaitingForPlayer: "Waiting for video player...",
				statusPlayerFound: "Player found, parsing anime info...",
				statusUsingCached: "Using cached anime info",
				statusSearching: "Searching for anime: $1",
				statusNotFound: 'Anime not found. Click "Change" to search manually.',
				statusCouldNotParse: "Could not parse anime info from title",
				statusFetching: "Fetching skip times...",
				statusNoSkipTimes: "No skip times found for this episode",
				statusFoundSegments: "Found $1 skip segment(s)",
				statusMissingInfo: "Missing anime info",
				statusSubmitting: "Submitting skip time...",
				statusSubmitSuccess: "Skip time submitted successfully!",
				statusSubmitFailed: "Submit failed: $1",
				statusCannotSubmit: "Cannot submit: missing anime info",
				statusInvalidTime: "Invalid time format",
				statusStartBeforeEnd: "Start time must be before end time",
				statusFailedToFetch: "Failed to fetch skip times",
				statusSubmitError: "Failed to submit skip time",
				statusFailedToFind: "Failed to find video player: $1",
				searchLoading: "Searching...",
				searchNoResults: "No results found",
				searchFailed: "Search failed",
				autoplayMutedHint: "Autoplay started muted — click or press any key for sound",
				autoplayBlockedHint: "Autoplay was blocked — press play to start",
			},
			de: {
				typeOpening: "Intro",
				typeEnding: "Outro",
				typeMixedOpening: "Gemischtes Intro",
				typeMixedEnding: "Gemischtes Outro",
				typeRecap: "Zusammenfassung",
				skipButtonText: "Skip",
				nextEpisodeButton: "Nächste Folge",
				endingCountdownLabel: "Nächste Folge in",
				endingCountdownGo: "Jetzt zur nächsten Folge",
				panelInitializing: "Initialisierung...",
				panelAnime: "Anime:",
				panelSeason: "Staffel:",
				panelEpisode: "Episode:",
				panelMalId: "MAL ID:",
				panelChange: "Ändern",
				panelSkipSegments: "Skip-Segmente:",
				panelSearchPlaceholder: "Anime suchen...",
				panelSearchButton: "Suchen",
				panelSubmitSkipTime: "Skip-Zeit einreichen:",
				panelType: "Typ:",
				panelStart: "Start:",
				panelEnd: "Ende:",
				panelSet: "Setzen",
				panelSubmit: "Einreichen",
				panelRefresh: "Aktualisieren",
				panelCancel: "Abbrechen",
				toggleBtnTitle: "AniWorld Enhanced Einstellungen",
				tabSettings: "Einstellungen",
				tabAniSkip: "AniSkip",
				sectionAutoSkip: "Auto-Skip",
				sectionPlayback: "Wiedergabe",
				qsAutoSkipOp: "Intro überspringen",
				qsAutoSkipEd: "Outro überspringen",
				qsAutoSkipRecap: "Recap überspringen",
				qsNextEpisode: "Nächste Folge (Autoplay)",
				qsEndingCountdown: "Outro-Countdown (10s)",
				summarySkipsSingle: "1 Skip",
				summarySkipsPlural: "$1 Skips",
				summaryNoSkips: "Keine Skips",
				summaryLoading: "Lädt...",
				summaryUnknown: "Unbekannte Folge",
				summaryOpenAniSkip: "AniSkip-Details öffnen",
				summaryMovieLabel: "Film $1",
				voteUpvote: "Positiv bewerten",
				voteDownvote: "Negativ bewerten",
				skipConfirmSave: "$1 bei AniSkip speichern?",
				skipConfirmSaving: "Speichern...",
				skipConfirmSaved: "Gespeichert!",
				skipConfirmFailed: "Speichern fehlgeschlagen",
				skipConfirmYes: "Segment speichern",
				skipConfirmNo: "Verwerfen",
				skipConfirmYesLabel: "Speichern",
				skipConfirmNoLabel: "Verwerfen",
				statusWaitingForPlayer: "Warte auf Video-Player...",
				statusPlayerFound: "Player gefunden, analysiere Anime-Info...",
				statusUsingCached: "Verwende zwischengespeicherte Anime-Info",
				statusSearching: "Suche nach Anime: $1",
				statusNotFound: 'Anime nicht gefunden. Klicke "Ändern" um manuell zu suchen.',
				statusCouldNotParse: "Konnte Anime-Info nicht aus Titel ermitteln",
				statusFetching: "Lade Skip-Zeiten...",
				statusNoSkipTimes: "Keine Skip-Zeiten für diese Episode gefunden",
				statusFoundSegments: "$1 Skip-Segment(e) gefunden",
				statusMissingInfo: "Fehlende Anime-Info",
				statusSubmitting: "Reiche Skip-Zeit ein...",
				statusSubmitSuccess: "Skip-Zeit erfolgreich eingereicht!",
				statusSubmitFailed: "Einreichen fehlgeschlagen: $1",
				statusCannotSubmit: "Kann nicht einreichen: Fehlende Anime-Info",
				statusInvalidTime: "Ungültiges Zeitformat",
				statusStartBeforeEnd: "Startzeit muss vor Endzeit liegen",
				statusFailedToFetch: "Skip-Zeiten konnten nicht abgerufen werden",
				statusSubmitError: "Einreichen der Skip-Zeit fehlgeschlagen",
				statusFailedToFind: "Video-Player nicht gefunden: $1",
				searchLoading: "Suche...",
				searchNoResults: "Keine Ergebnisse gefunden",
				searchFailed: "Suche fehlgeschlagen",
				autoplayMutedHint: "Autoplay stumm gestartet — klicken oder Taste drücken für Ton",
				autoplayBlockedHint: "Autoplay wurde blockiert — Play drücken zum Starten",
			},
		};

		// Get current language from settings
		function getCurrentLanguage() {
			return state.settings?.language || DEFAULT_SETTINGS.language;
		}

		// i18n helper function - uses stored language setting
		function getMessage(key, fallback) {
			const t = translations[getCurrentLanguage()] || translations.en;
			return t[key] || translations.en[key] || fallback || key;
		}

		// Translate the injected UI. `data-i18n` sets the text, `data-i18n-title`
		// and `data-i18n-placeholder` cover attributes. The English text in the
		// markup doubles as the fallback, so a missing key never blanks an element.
		function applyPanelTranslations(root) {
			if (!root) return;
			root.querySelectorAll("[data-i18n]").forEach((el) => {
				el.textContent = getMessage(el.dataset.i18n, el.textContent);
			});
			root.querySelectorAll("[data-i18n-title]").forEach((el) => {
				el.title = getMessage(el.dataset.i18nTitle, el.title);
			});
			root.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
				el.placeholder = getMessage(el.dataset.i18nPlaceholder, el.placeholder);
			});
		}

		// Get SKIP_TYPE_LABELS dynamically based on current language
		function getSkipTypeLabels() {
			return {
				op: getMessage("typeOpening"),
				ed: getMessage("typeEnding"),
				"mixed-op": getMessage("typeMixedOpening"),
				"mixed-ed": getMessage("typeMixedEnding"),
				recap: getMessage("typeRecap"),
			};
		}

		const SKIP_TYPE_LABELS = {
			op: "Opening",
			ed: "Ending",
			"mixed-op": "Mixed Opening",
			"mixed-ed": "Mixed Ending",
			recap: "Recap",
		};

		function isInIframe() {
			try {
				return window.self !== window.top;
			} catch (e) {
				return true;
			}
		}

		async function getAniWorldInfo() {
			try {
				const result = await browser.storage.local.get("aniWorldInfo");
				if (result.aniWorldInfo && Date.now() - result.aniWorldInfo.timestamp < 5 * 60 * 1000) {
					return result.aniWorldInfo;
				}
			} catch (e) {
				console.log("VOE AniSkip: Could not get AniWorld info", e);
			}
			return null;
		}

		function parseAnimeInfo() {
			const title = document.title || "";
			const ogTitle = document.querySelector('meta[name="og:title"]')?.content || "";
			let sourceTitle = (ogTitle || title)
				.replace(/^Watch\s+/i, "")
				.replace(/\s*-\s*VOE.*$/i, "")
				.trim();

			const sXeXPattern = /^(.+?)[\._\s]+S(\d+)E(\d+)/i;
			let match = sourceTitle.match(sXeXPattern);

			if (match) {
				let animeName = match[1].replace(/\./g, " ").replace(/_/g, " ").replace(/\s+/g, " ").trim();
				return { animeName, season: parseInt(match[2], 10), episode: parseInt(match[3], 10) };
			}

			const patterns = [
				/^(.+?)[\s\-_]+(?:Episode|Ep\.?|E)?[\s\-_]*(\d{1,3})(?:[\s\-_]|$)/i,
				/^(.+?)\s+(\d{1,3})(?:\s|$)/i,
			];

			for (const pattern of patterns) {
				match = sourceTitle.match(pattern);
				if (match) {
					let animeName = match[1]
						.replace(/\./g, " ")
						.replace(/_/g, " ")
						.replace(/\s+/g, " ")
						.replace(
							/\s*(German|English|Japanese|Subbed|Dubbed|Sub|Dub|1080p|720p|480p|AAC|WebRip|x264|x265|HEVC|BluRay|BDRip|WEB-DL|WEBRip|HDRip|\.mp4|\.mkv).*$/gi,
							"",
						)
						.trim();
					const episode = parseInt(match[2], 10);
					if (animeName && episode) return { animeName, season: 1, episode };
				}
			}
			return null;
		}

		function generateVideoId(animeInfo) {
			if (!animeInfo) return null;
			return `${animeInfo.animeName.toLowerCase().replace(/\s+/g, "_")}_s${animeInfo.season || 1}_e${animeInfo.episode}`;
		}

		// MAL lookups are cached per season: many series have a separate MAL entry
		// per season, so a name-only key would let season 2 overwrite season 1.
		function getMalCacheKey(animeInfo) {
			const name = (animeInfo?.animeName || "").trim().toLowerCase();
			return `${name}::s${animeInfo?.season || 1}`;
		}

		function waitForPlayer(timeout = 2000) {
			return new Promise((resolve, reject) => {
				const startTime = Date.now();
				const nativeFallbackDelay = startedFromAutoNav ? 150 : 350;
				const check = () => {
					try {
						if (typeof window.jwplayer === "function") {
							const player = window.jwplayer();
							if (player && typeof player.getState === "function" && player.getState()) {
								resolve(player);
								return;
							}
						}
						const videoEl = document.querySelector("video");
						if (videoEl && typeof window.jwplayer === "function") {
							const player = window.jwplayer();
							if (player && player.getContainer) {
								resolve(player);
								return;
							}
						}
						// In Firefox's isolated content-script world, page-defined window.jwplayer
						// is never exposed; once <video> is mounted inside JWPlayer, wrap it quickly
						// instead of burning the full 2s timeout.
						if (videoEl && Date.now() - startTime >= nativeFallbackDelay) {
							resolve(createVideoWrapper(videoEl));
							return;
						}
					} catch (e) {}

					if (Date.now() - startTime > timeout) {
						const videoEl = document.querySelector("video");
						if (videoEl) {
							resolve(createVideoWrapper(videoEl));
							return;
						}
						reject(new Error("Player not found"));
						return;
					}
					setTimeout(check, startedFromAutoNav ? 80 : 200);
				};
				check();
			});
		}

		function createVideoWrapper(videoEl) {
			return {
				_video: videoEl,
				_listeners: {},
				getState() {
					return videoEl.paused ? "paused" : videoEl.ended ? "complete" : "playing";
				},
				getDuration() {
					return videoEl.duration || 0;
				},
				getPosition() {
					return videoEl.currentTime || 0;
				},
				seek(time) {
					videoEl.currentTime = time;
				},
				play() {
					return videoEl.play();
				},
				pause() {
					videoEl.pause();
				},
				on(event, callback) {
					const eventMap = {
						time: "timeupdate",
						seek: "seeked",
						seeked: "seeked",
						meta: "loadedmetadata",
						complete: "ended",
					};
					videoEl.addEventListener(eventMap[event] || event, callback);
				},
				getContainer() {
					return videoEl.parentElement;
				},
				isNativeWrapper: true,
			};
		}

		// Speed Control
		function changeSpeed(delta) {
			const video = document.querySelector("video");
			if (!video) return;
			let newSpeed = video.playbackRate + delta;
			newSpeed = Math.round(newSpeed / 0.25) * 0.25;
			newSpeed = Math.max(0.25, Math.min(5.0, newSpeed));
			video.playbackRate = newSpeed;
			updateSpeedDisplay();
			savePersistentSpeed(newSpeed);
		}

		function resetSpeed() {
			const video = document.querySelector("video");
			if (!video) return;
			video.playbackRate = 1.0;
			updateSpeedDisplay();
			savePersistentSpeed(1.0);
		}

		function updateSpeedDisplay() {
			const video = document.querySelector("video");
			const display = document.querySelector("#aniskip-speed-display");
			if (!display) return;
			const speed = video ? video.playbackRate : 1.0;
			const formatted = Number.isInteger(speed) ? speed.toFixed(1) : (Math.round(speed * 100) / 100).toString();
			display.textContent = formatted + "x";
		}

		async function loadPersistentSpeed() {
			if (!state.settings.persistentSpeed) return;
			try {
				const result = await browser.storage.local.get("preferredSpeed");
				if (result.preferredSpeed) {
					const video = document.querySelector("video");
					if (video) {
						video.playbackRate = result.preferredSpeed;
						updateSpeedDisplay();
					}
				}
			} catch (e) {}
		}

		async function savePersistentSpeed(speed) {
			if (!state.settings.persistentSpeed) return;
			try {
				await browser.storage.local.set({ preferredSpeed: speed });
			} catch (e) {}
		}

		function updateSpeedControlTheme(theme) {
			const control = state.ui.speedControl;
			if (!control) return;
			control.classList.remove("theme-classic", "theme-aniworld");
			control.classList.add(`theme-${theme || DEFAULT_SETTINGS.uiTheme}`);
		}

		const COMPACT_CONTROLBAR_MAX_WIDTH = 600;

		function isCompactPlayerWidth() {
			return window.innerWidth <= COMPACT_CONTROLBAR_MAX_WIDTH;
		}

		// Mount the speed control inside JWPlayer's control bar between volume and
		// time on wide viewports so it inherits control bar auto-hide and never
		// overlaps Firefox's native Picture-in-Picture toggle. On narrow/portrait
		// mobile viewports, keep it floating top-right next to the info toggle so
		// the seekbar in the bottom control bar stays wide and usable.
		function mountSpeedControl() {
			const control = state.ui.speedControl;
			if (!control) return;

			if (!state.settings.showSpeedControl || isCompactPlayerWidth()) {
				if (state.ui.container && control.parentNode !== state.ui.container) {
					state.ui.container.appendChild(control);
				}
				return;
			}

			const controlbar = document.querySelector(".jw-controlbar");
			if (!controlbar) return;

			// Clean up any duplicate speed controls in the control bar
			controlbar.querySelectorAll(".aniskip-speed-control").forEach((el) => {
				if (el !== control) el.remove();
			});

			const timeAnchor = controlbar.querySelector(".jw-text-elapsed, .jw-text-countdown, .jw-text-duration");
			if (timeAnchor && timeAnchor.parentNode) {
				const parent = timeAnchor.parentNode;
				if (control.parentNode !== parent || control.nextElementSibling !== timeAnchor) {
					parent.insertBefore(control, timeAnchor);
				}
				return;
			}

			const volumeAnchor =
				controlbar.querySelector(".jw-horizontal-volume-container") ||
				controlbar.querySelector(".jw-icon-volume");
			if (volumeAnchor && volumeAnchor.parentNode) {
				const parent = volumeAnchor.parentNode;
				if (control.parentNode !== parent || volumeAnchor.nextElementSibling !== control) {
					parent.insertBefore(control, volumeAnchor.nextSibling);
				}
			}
		}

		function updateNextEpisodeButtonLabel() {
			const button = state.ui.nextEpisodeButton;
			if (!button) return;

			const label = getMessage("nextEpisodeButton");
			button.setAttribute("aria-label", label);

			const tooltip = button.querySelector(".jw-text");
			if (tooltip) tooltip.textContent = label;
		}

		// The next episode button is a native JWPlayer control: it is mounted into
		// the control bar directly left of the settings icon, so it inherits the
		// player styling (hover, fullscreen, tooltips) and shrinks the timeline.
		function mountNextEpisodeButton() {
			const button = state.ui.nextEpisodeButton;
			if (!button) return;

			// Only touch the player's control bar while the feature is enabled.
			if (state.settings.showNextEpisodeButton === false) {
				if (state.ui.container && button.parentNode !== state.ui.container) {
					state.ui.container.appendChild(button);
				}
				return;
			}

			const settingsButton = document.querySelector(
				'.jw-settings-submenu-button.jw-icon-settings, .jw-icon-settings[aria-label="Settings"]',
			);
			if (!settingsButton || !settingsButton.parentNode) return;

			const parent = settingsButton.parentNode;
			// Clean up any extra/duplicate next-episode buttons in the control bar
			parent.querySelectorAll(".aniskip-next-episode-btn").forEach((el) => {
				if (el !== button) el.remove();
			});

			if (button.parentNode !== parent || button.nextElementSibling !== settingsButton) {
				parent.insertBefore(button, settingsButton);
			}
		}

		function shouldShowNextEpisodeButton() {
			const button = state.ui.nextEpisodeButton;
			const mounted = button && button.closest(".jw-controlbar");
			return !!mounted && state.nextEpisodeAvailable && state.settings.showNextEpisodeButton !== false;
		}

		function setNextEpisodeAvailability(available) {
			state.nextEpisodeAvailable = available === true;

			const button = state.ui.nextEpisodeButton;
			if (button) {
				const visible = shouldShowNextEpisodeButton();
				button.classList.toggle("aniskip-hidden", !visible);
				button.setAttribute("aria-hidden", String(!visible));
				updateNextEpisodeButtonLabel();
			}

			if (state.ui.syncWithPlayerControls) {
				state.ui.syncWithPlayerControls();
			}

			if (!state.nextEpisodeAvailable) {
				stopEndingCountdown(false);
			} else if (state.initialized && state.player) {
				checkSkipSegments();
			}
		}

		// Cursor auto-hiding on inactivity in the video frame
		let mouseInactiveTimer = null;
		function ensureCursorStyles() {
			if (document.getElementById("aniskip-cursor-style")) return;
			const style = document.createElement("style");
			style.id = "aniskip-cursor-style";
			style.textContent = `
				html.aniskip-cursor-hidden,
				html.aniskip-cursor-hidden *,
				html.aniskip-cursor-hidden body,
				html.aniskip-cursor-hidden .jwplayer,
				html.aniskip-cursor-hidden .jwplayer * {
					cursor: none !important;
				}
			`;
			(document.head || document.documentElement).appendChild(style);
		}

		function hideCursor() {
			if (state.ui.panel && !state.ui.panel.classList.contains("aniskip-hidden")) {
				return;
			}
			if (!isPlaybackActive()) {
				return;
			}
			ensureCursorStyles();
			document.documentElement.classList.add("aniskip-cursor-hidden");
			document.documentElement.style.cursor = "none";
			if (document.body) document.body.style.cursor = "none";
		}

		function showCursor() {
			document.documentElement.classList.remove("aniskip-cursor-hidden");
			document.documentElement.style.cursor = "";
			if (document.body) document.body.style.cursor = "";
		}

		function scheduleCursorHide() {
			clearTimeout(mouseInactiveTimer);
			mouseInactiveTimer = setTimeout(hideCursor, 2000);
		}

		function resetCursorActivity() {
			showCursor();
			scheduleCursorHide();
		}

		// Create UI
		function createUI() {
			const existing = document.getElementById("aniskip-container");
			if (existing) existing.remove();

			// The next episode button and speed control live inside the player control
			// bar and are not removed with the container, so clean them up explicitly.
			document
				.querySelectorAll("#aniskip-next-episode-btn, .aniskip-next-episode-btn, #aniskip-speed-control, .aniskip-speed-control")
				.forEach((el) => {
					el.remove();
				});

			const container = document.createElement("div");
			container.id = "aniskip-container";

			// Apply theme class based on settings
			const theme = state.settings?.uiTheme || DEFAULT_SETTINGS.uiTheme;
			container.className = `theme-${theme}${state.topFullscreen ? " aniskip-fullscreen" : ""}`;

			container.innerHTML = `
      <div id="aniskip-skip-button" class="aniskip-button aniskip-hidden">
        <div id="aniskip-ending-countdown" class="aniskip-ending-countdown" aria-live="polite">
          <div class="aniskip-ending-countdown-inner">
            <div class="aniskip-ending-countdown-content">
              <div class="aniskip-ending-countdown-top">
                <div class="aniskip-ending-countdown-info" id="aniskip-ending-countdown-go" role="button" tabindex="0" title="Play next episode now" data-i18n-title="endingCountdownGo">
                  <span class="aniskip-ending-countdown-dot" aria-hidden="true"></span>
                  <span class="aniskip-ending-countdown-label" data-i18n="endingCountdownLabel">Next episode in</span>
                  <span class="aniskip-ending-countdown-sec" id="aniskip-ending-countdown-sec">10s</span>
                </div>
                <button id="aniskip-ending-countdown-cancel" class="aniskip-ending-countdown-cancel" type="button" title="Cancel" data-i18n-title="panelCancel" aria-label="Cancel">×</button>
              </div>
              <div class="aniskip-ending-countdown-bar" aria-hidden="true">
                <div class="aniskip-ending-countdown-bar-fill" id="aniskip-ending-countdown-bar-fill"></div>
              </div>
            </div>
          </div>
        </div>
        <div id="aniskip-skip-confirm" class="aniskip-skip-confirm" aria-live="polite">
          <div class="aniskip-skip-confirm-inner">
            <div class="aniskip-skip-confirm-content">
              <div class="aniskip-skip-confirm-header">
                <span class="aniskip-skip-confirm-text"></span>
              </div>
              <div class="aniskip-skip-confirm-actions">
                <button id="aniskip-confirm-yes" class="aniskip-confirm-btn" type="button" title="Save segment" data-i18n-title="skipConfirmYes"><span aria-hidden="true">&#10003;</span><span data-i18n="skipConfirmYesLabel">Save</span></button>
                <button id="aniskip-confirm-no" class="aniskip-confirm-btn" type="button" title="Dismiss" data-i18n-title="skipConfirmNo"><span aria-hidden="true">&#10007;</span><span data-i18n="skipConfirmNoLabel">Dismiss</span></button>
              </div>
              <div class="aniskip-skip-confirm-bar" aria-hidden="true">
                <span class="aniskip-skip-confirm-bar-fill"></span>
              </div>
            </div>
          </div>
        </div>
        <div class="aniskip-skip-main">
          <span class="aniskip-skip-text" data-i18n="skipButtonText">Skip</span>
          <span class="aniskip-skip-type"></span>
        </div>
      </div>
      <div id="aniskip-panel" class="aniskip-hidden" data-active-tab="settings">
        <div class="aniskip-panel-header">
          <div class="aniskip-header-brand">
            <span class="aniskip-logo-badge" aria-hidden="true">AE</span>
            <span class="aniskip-brand"><span class="aniskip-brand-ani">Ani</span><span class="aniskip-brand-world">World</span><span class="aniskip-brand-enhanced">Enhanced</span></span>
          </div>
          <button id="aniskip-close-panel" class="aniskip-icon-btn" type="button" aria-label="Close">×</button>
        </div>
        <div class="aniskip-tabs" role="tablist">
          <div class="aniskip-tab-indicator" aria-hidden="true"></div>
          <button class="aniskip-tab is-active" type="button" role="tab" aria-selected="true" data-tab="settings">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.2" fill="currentColor"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.2" fill="currentColor"/></svg>
            <span data-i18n="tabSettings">Settings</span>
          </button>
          <button class="aniskip-tab" type="button" role="tab" aria-selected="false" data-tab="aniskip">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
            <span data-i18n="tabAniSkip">AniSkip</span>
            <span id="aniskip-tab-badge" class="aniskip-tab-badge aniskip-hidden">0</span>
          </button>
        </div>
        <div class="aniskip-panel-content">
          <div class="aniskip-tab-panel is-active" data-tab-panel="settings">
            <button id="aniskip-summary-card" class="aniskip-summary-card" type="button" title="Open AniSkip details" data-i18n-title="summaryOpenAniSkip">
              <div class="aniskip-summary-main">
                <div id="aniskip-summary-title" class="aniskip-summary-title">-</div>
                <div class="aniskip-summary-sub">
                  <span id="aniskip-summary-meta" class="aniskip-summary-meta">-</span>
                  <span id="aniskip-summary-badge" class="aniskip-summary-badge" data-state="loading">Loading...</span>
                </div>
              </div>
              <svg class="aniskip-summary-chevron" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
            </button>
            <div class="aniskip-section">
              <div class="aniskip-section-header" data-i18n="sectionAutoSkip">Auto-Skip</div>
              <label class="aniskip-setting-row">
                <span class="aniskip-setting-label" data-i18n="qsAutoSkipOp">Auto-Skip Intro</span>
                <span class="aniskip-switch">
                  <input type="checkbox" data-setting="autoSkipOp">
                  <span class="aniskip-switch-slider"></span>
                </span>
              </label>
              <label class="aniskip-setting-row">
                <span class="aniskip-setting-label" data-i18n="qsAutoSkipEd">Auto-Skip Outro</span>
                <span class="aniskip-switch">
                  <input type="checkbox" data-setting="autoSkipEd">
                  <span class="aniskip-switch-slider"></span>
                </span>
              </label>
              <label class="aniskip-setting-row">
                <span class="aniskip-setting-label" data-i18n="qsAutoSkipRecap">Auto-Skip Recap</span>
                <span class="aniskip-switch">
                  <input type="checkbox" data-setting="autoSkipRecap">
                  <span class="aniskip-switch-slider"></span>
                </span>
              </label>
            </div>
            <div class="aniskip-section">
              <div class="aniskip-section-header" data-i18n="sectionPlayback">Playback</div>
              <label class="aniskip-setting-row">
                <span class="aniskip-setting-label" data-i18n="qsNextEpisode">Next Episode (Autoplay)</span>
                <span class="aniskip-switch">
                  <input type="checkbox" data-setting="nextEpisode">
                  <span class="aniskip-switch-slider"></span>
                </span>
              </label>
              <label class="aniskip-setting-row" data-depends-on="nextEpisode">
                <span class="aniskip-setting-label" data-i18n="qsEndingCountdown">Outro Countdown (10s)</span>
                <span class="aniskip-switch">
                  <input type="checkbox" data-setting="endingCountdown">
                  <span class="aniskip-switch-slider"></span>
                </span>
              </label>
            </div>
          </div>
          <div class="aniskip-tab-panel" data-tab-panel="aniskip">
            <div id="aniskip-status">Initializing...</div>
            <div id="aniskip-anime-info" class="aniskip-section aniskip-hidden">
              <div class="aniskip-info-row"><span class="aniskip-label" data-i18n="panelAnime">Anime:</span><span id="aniskip-anime-name">-</span></div>
              <div class="aniskip-info-row"><span class="aniskip-label" data-i18n="panelSeason">Season:</span><span id="aniskip-season-num">-</span></div>
              <div class="aniskip-info-row"><span class="aniskip-label" data-i18n="panelEpisode">Episode:</span><span id="aniskip-episode-num">-</span></div>
              <div class="aniskip-info-row"><span class="aniskip-label" data-i18n="panelMalId">MAL ID:</span><span id="aniskip-mal-id">-</span><button id="aniskip-change-anime" class="aniskip-small-btn" type="button" data-i18n="panelChange">Change</button></div>
            </div>
            <div id="aniskip-segments" class="aniskip-hidden">
              <div class="aniskip-label" data-i18n="panelSkipSegments">Skip Segments:</div>
              <div id="aniskip-segments-list"></div>
            </div>
            <div id="aniskip-search-panel" class="aniskip-hidden">
              <input type="text" id="aniskip-search-input" placeholder="Search anime..." data-i18n-placeholder="panelSearchPlaceholder">
              <button id="aniskip-search-btn" class="aniskip-btn" type="button" data-i18n="panelSearchButton">Search</button>
              <div id="aniskip-search-results"></div>
            </div>
            <div id="aniskip-submit-panel" class="aniskip-hidden">
              <div class="aniskip-label" data-i18n="panelSubmitSkipTime">Submit Skip Time:</div>
              <div class="aniskip-form-row"><label data-i18n="panelType">Type:</label><select id="aniskip-submit-type"><option value="op" data-i18n="typeOpening">Opening</option><option value="ed" data-i18n="typeEnding">Ending</option><option value="recap" data-i18n="typeRecap">Recap</option></select></div>
              <div class="aniskip-form-row"><label data-i18n="panelStart">Start:</label><input type="text" id="aniskip-submit-start" placeholder="0:00"><button id="aniskip-set-start" class="aniskip-small-btn" type="button" data-i18n="panelSet">Set</button></div>
              <div class="aniskip-form-row"><label data-i18n="panelEnd">End:</label><input type="text" id="aniskip-submit-end" placeholder="1:30"><button id="aniskip-set-end" class="aniskip-small-btn" type="button" data-i18n="panelSet">Set</button></div>
              <button id="aniskip-submit-btn" class="aniskip-btn" type="button" data-i18n="panelSubmit">Submit</button>
            </div>
          </div>
        </div>
        <div class="aniskip-panel-footer aniskip-hidden">
          <button id="aniskip-toggle-submit" class="aniskip-footer-btn" type="button"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg> <span data-i18n="panelSubmit">Submit</span></button>
          <button id="aniskip-refresh" class="aniskip-footer-btn" type="button"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path></svg> <span data-i18n="panelRefresh">Refresh</span></button>
        </div>
      </div>
      <div id="aniskip-next-episode-btn" class="jw-icon jw-icon-inline jw-button-color jw-reset aniskip-next-episode-btn aniskip-hidden" role="button" tabindex="0" aria-label="Next episode" aria-hidden="true">
        <svg class="jw-svg-icon aniskip-next-episode-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" focusable="false" aria-hidden="true"><path d="M40 45 L160 120 L40 195 Z"></path><rect x="176" y="45" width="28" height="150"></rect></svg>
        <div class="jw-reset-text jw-tooltip aniskip-next-episode-tooltip" dir="auto"><div class="jw-text">Next episode</div></div>
      </div>
      <button id="aniskip-toggle-btn" class="aniskip-toggle-btn" type="button" title="AniWorld Enhanced Settings" data-i18n-title="toggleBtnTitle" aria-label="AniWorld Enhanced Settings">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="7" x2="20" y2="7"/><circle cx="9" cy="7" r="2.2" fill="currentColor"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="15" cy="17" r="2.2" fill="currentColor"/></svg>
      </button>
      <div id="aniskip-speed-control" class="jw-reset aniskip-speed-control aniskip-hidden">
        <button id="aniskip-speed-minus" class="aniskip-speed-btn" type="button" aria-label="Decrease speed"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="12" x2="20" y2="12"/></svg></button>
        <button id="aniskip-speed-display" class="aniskip-speed-display" type="button" aria-label="Reset speed">1.0x</button>
        <button id="aniskip-speed-plus" class="aniskip-speed-btn" type="button" aria-label="Increase speed"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="4" x2="12" y2="20"/><line x1="4" y1="12" x2="20" y2="12"/></svg></button>
      </div>
      <div id="aniskip-autoplay-hint" class="aniskip-autoplay-hint aniskip-hidden" role="status"></div>
    `;

			applyPanelTranslations(container);
			// The status line is owned by updateStatus(), so it is translated here
			// instead of via data-i18n - otherwise a settings change would wipe it.
			container.querySelector("#aniskip-status").textContent = getMessage("panelInitializing");

			// Try to append to JWPlayer container first (for fullscreen support), fallback to body
			const jwContainer = document.querySelector(".jw-wrapper") || document.querySelector(".jwplayer");
			if (jwContainer) {
				jwContainer.appendChild(container);
			} else {
				document.body.appendChild(container);
			}

			state.ui.container = container;
			state.ui.skipButton = container.querySelector("#aniskip-skip-button");
			state.ui.panel = container.querySelector("#aniskip-panel");
			state.ui.nextEpisodeButton = container.querySelector("#aniskip-next-episode-btn");
			state.ui.speedControl = container.querySelector("#aniskip-speed-control");
			updateSpeedControlTheme(theme);
			updateNextEpisodeButtonLabel();
			mountNextEpisodeButton();
			mountSpeedControl();

			// Watch for fullscreen changes and move UI accordingly
			function handleFullscreenChange() {
				const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
				if (fullscreenElement) {
					// Move UI into fullscreen element
					if (!fullscreenElement.contains(container)) {
						fullscreenElement.appendChild(container);
					}
				} else {
					// Move UI back to JWPlayer container or body
					const jwContainer = document.querySelector(".jw-wrapper") || document.querySelector(".jwplayer");
					if (jwContainer && !jwContainer.contains(container)) {
						jwContainer.appendChild(container);
					} else if (!document.body.contains(container)) {
						document.body.appendChild(container);
					}
				}
				updateFullscreenButtonState();
				syncWithPlayerControls();
			}

			document.addEventListener("fullscreenchange", handleFullscreenChange);
			document.addEventListener("webkitfullscreenchange", handleFullscreenChange);

			function isControlbarHidden(controlbar, playerContainer) {
				if (controlbar) {
					for (
						let el = controlbar;
						el && el !== playerContainer && el !== document.body;
						el = el.parentElement
					) {
						const style = window.getComputedStyle(el);
						const opacity = parseFloat(style.opacity);
						if (
							style.display === "none" ||
							style.visibility === "hidden" ||
							(Number.isFinite(opacity) && opacity < 0.05)
						) {
							return true;
						}
					}
					return false;
				}
				return Boolean(
					playerContainer &&
						playerContainer.classList.contains("jw-flag-user-inactive") &&
						!playerContainer.classList.contains("jw-state-paused") &&
						!playerContainer.classList.contains("jw-state-idle") &&
						!playerContainer.classList.contains("jw-state-complete"),
				);
			}

			function syncWithPlayerControls() {
				const toggleBtn = container.querySelector("#aniskip-toggle-btn");
				const skipBtn = state.ui.skipButton;
				const speedControl = state.ui.speedControl;
				const nextEpisodeBtn = state.ui.nextEpisodeButton;
				const playerContainer = document.querySelector(".jw-wrapper, .jwplayer");
				const controlbar = document.querySelector(".jw-controlbar");
				const shouldHide = isControlbarHidden(controlbar, playerContainer);

				if (controlbar) {
					const rect = controlbar.getBoundingClientRect();
					if (rect.height > 0 && rect.top >= 0 && rect.top < window.innerHeight) {
						const clearance = Math.max(Math.ceil(rect.height), Math.ceil(window.innerHeight - rect.top));
						if (clearance <= window.innerHeight * 0.4) {
							container.style.setProperty("--aniskip-controlbar-height", `${clearance}px`);
						}
					}
				}

				mountNextEpisodeButton();
				mountSpeedControl();
				setupFullscreenButton();
				updateFullscreenButtonState();

				if (skipBtn) {
					skipBtn.classList.toggle("aniskip-skip-docked", Boolean(shouldHide));
				}

				if (nextEpisodeBtn) {
					const showNext = shouldShowNextEpisodeButton();
					nextEpisodeBtn.classList.toggle("aniskip-hidden", !showNext);
					nextEpisodeBtn.setAttribute("aria-hidden", String(!showNext));
				}

				const speedMounted = Boolean(speedControl && speedControl.closest(".jw-controlbar"));
				if (speedControl && speedMounted) {
					speedControl.classList.remove("aniskip-controls-hidden");
				}

				if (!state.ui.panel.classList.contains("aniskip-hidden")) {
					toggleBtn.classList.remove("aniskip-controls-hidden");
					skipBtn.classList.remove("aniskip-controls-hidden");
					if (speedControl && !speedMounted) speedControl.classList.remove("aniskip-controls-hidden");
					return;
				}

				if (shouldHide) {
					const keepSkipVisible =
						state.skipPeekActive ||
						state.endingCountdown.pending ||
						state.endingCountdown.active ||
						skipBtn.classList.contains("aniskip-confirm-mode");
					toggleBtn.classList.add("aniskip-controls-hidden");
					skipBtn.classList.toggle("aniskip-controls-hidden", !keepSkipVisible);
					if (speedControl && !speedMounted) speedControl.classList.add("aniskip-controls-hidden");
					hideCursor();
				} else {
					toggleBtn.classList.remove("aniskip-controls-hidden");
					skipBtn.classList.remove("aniskip-controls-hidden");
					if (speedControl && !speedMounted) speedControl.classList.remove("aniskip-controls-hidden");
				}
			}

			state.ui.syncWithPlayerControls = syncWithPlayerControls;
			syncWithPlayerControls();
			setInterval(syncWithPlayerControls, 200);
			window.addEventListener("resize", syncWithPlayerControls);

			let lastPointerX = null;
			let lastPointerY = null;
			function handlePointerMove(e) {
				const hasCoords = typeof e.clientX === "number" && typeof e.clientY === "number";
				const moved =
					(e.movementX && e.movementX !== 0) ||
					(e.movementY && e.movementY !== 0) ||
					(hasCoords && lastPointerX !== null && (e.clientX !== lastPointerX || e.clientY !== lastPointerY));
				if (hasCoords) {
					lastPointerX = e.clientX;
					lastPointerY = e.clientY;
				}
				if (!moved) return;
				syncWithPlayerControls();
				resetCursorActivity();
			}

			window.addEventListener("mousemove", handlePointerMove, true);
			window.addEventListener("mousedown", resetCursorActivity, true);
			window.addEventListener("pointermove", handlePointerMove, true);
			window.addEventListener("pointerdown", resetCursorActivity, true);

			if (startedFromAutoNav) {
				hideCursor();
			} else {
				scheduleCursorHide();
			}

			const toggleBtnEl = container.querySelector("#aniskip-toggle-btn");
			const panelFooterEl = container.querySelector(".aniskip-panel-footer");

			function setPanelTab(tabName) {
				const targetTab = tabName === "aniskip" ? "aniskip" : "settings";
				state.ui.panel.dataset.activeTab = targetTab;
				state.ui.panel.querySelectorAll(".aniskip-tab").forEach((btn) => {
					const isActive = btn.dataset.tab === targetTab;
					btn.classList.toggle("is-active", isActive);
					btn.setAttribute("aria-selected", String(isActive));
				});
				state.ui.panel.querySelectorAll(".aniskip-tab-panel").forEach((panel) => {
					panel.classList.toggle("is-active", panel.dataset.tabPanel === targetTab);
				});
				if (panelFooterEl) {
					panelFooterEl.classList.toggle("aniskip-hidden", targetTab !== "aniskip");
				}
			}

			function setPanelOpen(open) {
				state.ui.panel.classList.toggle("aniskip-hidden", !open);
				toggleBtnEl.classList.toggle("aniskip-toggle-open", open);
				toggleBtnEl.setAttribute("aria-expanded", String(open));
				if (open) {
					syncQuickSettingsUI();
					updatePanelSummary();
					showCursor();
				} else {
					scheduleCursorHide();
				}
				state.ui.syncWithPlayerControls?.();
			}

			state.ui.setPanelTab = setPanelTab;
			state.ui.setPanelOpen = setPanelOpen;

			toggleBtnEl.addEventListener("click", (e) => {
				e.stopPropagation();
				setPanelOpen(state.ui.panel.classList.contains("aniskip-hidden"));
			});
			state.ui.nextEpisodeButton.addEventListener("click", (event) => {
				event.stopPropagation();
				requestNextEpisode(true);
			});
			container.querySelector("#aniskip-close-panel").addEventListener("click", (e) => {
				e.stopPropagation();
				setPanelOpen(false);
			});
			state.ui.panel.addEventListener("click", (e) => {
				e.stopPropagation();
			});
			state.ui.panel.querySelectorAll(".aniskip-tab").forEach((btn) => {
				btn.addEventListener("click", () => setPanelTab(btn.dataset.tab));
			});
			container.querySelector("#aniskip-summary-card").addEventListener("click", () => {
				setPanelTab("aniskip");
			});
			state.ui.panel.querySelectorAll("input[data-setting]").forEach((input) => {
				input.addEventListener("change", () => {
					const key = input.dataset.setting;
					if (!key) return;
					const nextSettings = { ...state.settings, [key]: input.checked };
					applySettingsUpdate(nextSettings);
					browser.runtime
						.sendMessage({ action: "saveSettings", settings: nextSettings, broadcast: true })
						.catch((err) => console.warn("VOE AniSkip: Failed to save quick setting", err));
				});
			});

			document.addEventListener(
				"pointerdown",
				(e) => {
					if (state.ui.panel.classList.contains("aniskip-hidden")) return;
					if (state.ui.panel.contains(e.target) || toggleBtnEl.contains(e.target)) return;
					setPanelOpen(false);
				},
				true,
			);

			syncQuickSettingsUI();
			updatePanelSummary("loading");
			state.skipButtonHovered = false;
			const skipButtonEl = container.querySelector("#aniskip-skip-button");
			skipButtonEl.addEventListener("click", skipCurrent);
			skipButtonEl.addEventListener("mouseenter", () => {
				state.skipButtonHovered = true;
			});
			skipButtonEl.addEventListener("mouseleave", () => {
				state.skipButtonHovered = false;
				if (state.skipPeekActive && !state.skipPeekTimer) {
					state.skipPeekActive = false;
					state.ui.syncWithPlayerControls?.();
				}
			});
			container.querySelector("#aniskip-ending-countdown").addEventListener("click", (e) => {
				e.stopPropagation();
			});
			const endingCountdownGo = container.querySelector("#aniskip-ending-countdown-go");
			endingCountdownGo.addEventListener("click", (e) => {
				e.stopPropagation();
				triggerEndingNextEpisode();
			});
			endingCountdownGo.addEventListener("keydown", (e) => {
				if (e.key === "Enter" || e.key === " ") {
					e.preventDefault();
					e.stopPropagation();
					triggerEndingNextEpisode();
				}
			});
			container.querySelector("#aniskip-ending-countdown-cancel").addEventListener("click", (e) => {
				e.stopPropagation();
				cancelEndingCountdown();
			});
			container.querySelector("#aniskip-skip-confirm").addEventListener("click", (e) => {
				e.stopPropagation();
			});
			container.querySelector("#aniskip-confirm-yes").addEventListener("click", (e) => {
				e.stopPropagation();
				handleSkipConfirm(true);
			});
			container.querySelector("#aniskip-confirm-no").addEventListener("click", (e) => {
				e.stopPropagation();
				handleSkipConfirm(false);
			});
			container
				.querySelector("#aniskip-change-anime")
				.addEventListener("click", () =>
					document.querySelector("#aniskip-search-panel").classList.toggle("aniskip-hidden"),
				);
			container.querySelector("#aniskip-search-btn").addEventListener("click", searchAnime);
			container.querySelector("#aniskip-search-input").addEventListener("keypress", (e) => {
				if (e.key === "Enter") searchAnime();
			});

			// Prevent keyboard events on input fields from being hijacked by the video
			// player (JWPlayer uses space to play/pause and number keys 1-9 to seek).
			// A window capture-phase listener runs before the player's document-level
			// handlers and stops propagation for keys typed into our inputs, while the
			// default text insertion (no preventDefault) still works.
			const isInsideContainer = (e) => e.target && container.contains(e.target);
			const isNextEpisodeButton = (e) =>
				e.target &&
				state.ui.nextEpisodeButton &&
				(e.target === state.ui.nextEpisodeButton || state.ui.nextEpisodeButton.contains(e.target));
			const isSpeedControl = (e) =>
				e.target &&
				state.ui.speedControl &&
				(e.target === state.ui.speedControl || state.ui.speedControl.contains(e.target));

			window.addEventListener(
				"keydown",
				(e) => {
					if (isNextEpisodeButton(e)) {
						if (e.key === "Enter" || e.key === " ") {
							e.preventDefault();
							requestNextEpisode(true);
						}
						e.stopPropagation();
						return;
					}
					if (isSpeedControl(e)) {
						e.stopPropagation();
						return;
					}
					if (e.key === "Escape" && state.ui.panel && !state.ui.panel.classList.contains("aniskip-hidden")) {
						e.preventDefault();
						e.stopImmediatePropagation();
						state.ui.setPanelOpen?.(false);
						return;
					}
					if (!isInsideContainer(e)) {
						if (e.key === "Escape" && state.topFullscreen) {
							requestFullscreen();
							return;
						}
						if (!e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && (e.key === "f" || e.key === "F")) {
							const tag = e.target?.tagName;
							if (tag !== "INPUT" && tag !== "TEXTAREA" && !e.target?.isContentEditable) {
								e.preventDefault();
								e.stopImmediatePropagation();
								requestFullscreen();
							}
						}
						return;
					}
					if (e.key === "Enter" && e.target.id === "aniskip-search-input") searchAnime();
					e.stopPropagation();
				},
				true,
			);
			window.addEventListener(
				"keypress",
				(e) => {
					if (isInsideContainer(e) || isNextEpisodeButton(e) || isSpeedControl(e)) e.stopPropagation();
				},
				true,
			);
			window.addEventListener(
				"keyup",
				(e) => {
					if (isInsideContainer(e) || isNextEpisodeButton(e) || isSpeedControl(e)) e.stopPropagation();
				},
				true,
			);
			container.querySelector("#aniskip-toggle-submit").addEventListener("click", () => {
				const submitPanel = document.querySelector("#aniskip-submit-panel");
				const toggleBtn = container.querySelector("#aniskip-toggle-submit");
				const isHidden = submitPanel.classList.contains("aniskip-hidden");
				submitPanel.classList.toggle("aniskip-hidden");

				// Update button text and style
				const cancelText = getMessage("panelCancel");
				const submitText = getMessage("panelSubmit");
				if (isHidden) {
					toggleBtn.textContent = "";
					toggleBtn.insertAdjacentHTML(
						"beforeend",
						'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>',
					);
					toggleBtn.appendChild(document.createTextNode(" " + cancelText));
					toggleBtn.classList.add("aniskip-toggle-active");
					setTimeout(() => {
						submitPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
					}, 50);
				} else {
					toggleBtn.textContent = "";
					toggleBtn.insertAdjacentHTML(
						"beforeend",
						'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>',
					);
					toggleBtn.appendChild(document.createTextNode(" " + submitText));
					toggleBtn.classList.remove("aniskip-toggle-active");
				}
			});
			container.querySelector("#aniskip-set-start").addEventListener("click", () => setTimeFromPlayer("start"));
			container.querySelector("#aniskip-set-end").addEventListener("click", () => setTimeFromPlayer("end"));
			container.querySelector("#aniskip-submit-btn").addEventListener("click", submitSkipTime);
			container.querySelector("#aniskip-refresh").addEventListener("click", refreshSkipTimes);
			const speedControlEl = state.ui.speedControl;
			speedControlEl.addEventListener("click", (e) => e.stopPropagation());
			speedControlEl.querySelector("#aniskip-speed-minus").addEventListener("click", (e) => {
				e.stopPropagation();
				changeSpeed(-0.25);
			});
			speedControlEl.querySelector("#aniskip-speed-plus").addEventListener("click", (e) => {
				e.stopPropagation();
				changeSpeed(0.25);
			});
			speedControlEl.querySelector("#aniskip-speed-display").addEventListener("click", (e) => {
				e.stopPropagation();
				resetSpeed();
			});

			if (state.settings.showSpeedControl) {
				speedControlEl.classList.remove("aniskip-hidden");
			}

			if (autoplay.activeHintKind) {
				showAutoplayHint(autoplay.activeHintKind);
			}

			return container;
		}

		let panelSummaryState = "loading";

		function syncQuickSettingsUI() {
			const panel = state.ui.panel;
			if (!panel) return;
			panel.querySelectorAll("input[data-setting]").forEach((input) => {
				const key = input.dataset.setting;
				if (!key) return;
				const val = state.settings?.[key];
				input.checked = Boolean(val !== undefined ? val : DEFAULT_SETTINGS[key]);
			});
			panel.querySelectorAll(".aniskip-setting-row[data-depends-on]").forEach((row) => {
				const depKey = row.dataset.dependsOn;
				const depVal = state.settings?.[depKey];
				const enabled = Boolean(depVal !== undefined ? depVal : DEFAULT_SETTINGS[depKey]);
				const input = row.querySelector("input");
				if (input) input.disabled = !enabled;
				row.classList.toggle("is-disabled", !enabled);
			});
		}

		function updatePanelSummary(nextState) {
			if (nextState) panelSummaryState = nextState;
			const panel = state.ui.panel;
			if (!panel) return;

			const titleEl = panel.querySelector("#aniskip-summary-title");
			const metaEl = panel.querySelector("#aniskip-summary-meta");
			const badgeEl = panel.querySelector("#aniskip-summary-badge");
			const tabBadgeEl = panel.querySelector("#aniskip-tab-badge");

			const nameElText = panel.querySelector("#aniskip-anime-name")?.textContent?.trim();
			const title =
				(nameElText && nameElText !== "-" ? nameElText : null) ||
				state.animeInfo?.animeName ||
				getMessage("summaryUnknown");
			if (titleEl) titleEl.textContent = title;

			if (metaEl) {
				const ep = state.currentEpisode ?? state.animeInfo?.episode;
				const rawSeason = state.animeInfo?.season;
				if (ep !== null && ep !== undefined) {
					if (rawSeason === 0) {
						metaEl.textContent = getMessage("summaryMovieLabel").replace("$1", String(ep));
					} else {
						const s = String(rawSeason ?? state.currentSeason ?? 1).padStart(2, "0");
						const e = String(ep).padStart(2, "0");
						metaEl.textContent = `S${s} · E${e}`;
					}
					metaEl.classList.remove("aniskip-hidden");
				} else {
					metaEl.textContent = "";
					metaEl.classList.add("aniskip-hidden");
				}
			}

			const count = state.skipTimes?.length || 0;
			if (badgeEl) {
				if (count > 0) {
					badgeEl.textContent =
						count === 1
							? getMessage("summarySkipsSingle")
							: getMessage("summarySkipsPlural").replace("$1", String(count));
					badgeEl.dataset.state = "found";
				} else if (panelSummaryState === "loading") {
					badgeEl.textContent = getMessage("summaryLoading");
					badgeEl.dataset.state = "loading";
				} else {
					badgeEl.textContent = getMessage("summaryNoSkips");
					badgeEl.dataset.state = "none";
				}
			}

			if (tabBadgeEl) {
				if (count > 0) {
					tabBadgeEl.textContent = String(count);
					tabBadgeEl.classList.remove("aniskip-hidden");
				} else {
					tabBadgeEl.classList.add("aniskip-hidden");
				}
			}
		}

		function updateStatus(message, isError = false) {
			const statusEl = document.querySelector("#aniskip-status");
			if (statusEl) {
				statusEl.textContent = message;
				statusEl.className = isError ? "aniskip-error" : "";
			}
			console.log("VOE AniSkip:", message);
		}

		async function searchAnime() {
			const input = document.querySelector("#aniskip-search-input");
			const query = input.value.trim();
			if (!query) return;

			const resultsEl = document.querySelector("#aniskip-search-results");
			resultsEl.textContent = "";
			const loadingDiv = document.createElement("div");
			loadingDiv.className = "aniskip-loading";
			loadingDiv.textContent = getMessage("searchLoading");
			resultsEl.appendChild(loadingDiv);

			try {
				const results = await browser.runtime.sendMessage({ action: "searchAnime", query });
				if (!results || results.length === 0) {
					resultsEl.textContent = "";
					const noResultsDiv = document.createElement("div");
					noResultsDiv.className = "aniskip-no-results";
					noResultsDiv.textContent = getMessage("searchNoResults");
					resultsEl.appendChild(noResultsDiv);
					return;
				}

				resultsEl.textContent = "";
				const fragment = document.createDocumentFragment();
				results.slice(0, 5).forEach((anime) => {
					const resultDiv = document.createElement("div");
					resultDiv.className = "aniskip-search-result";
					resultDiv.dataset.malId = String(anime.mal_id);
					resultDiv.dataset.title = anime.title;

					const img = document.createElement("img");
					img.src = anime.images?.jpg?.small_image_url || "";
					img.alt = "";
					resultDiv.appendChild(img);

					const infoDiv = document.createElement("div");
					infoDiv.className = "aniskip-result-info";

					const titleDiv = document.createElement("div");
					titleDiv.className = "aniskip-result-title";
					titleDiv.textContent = anime.title;
					infoDiv.appendChild(titleDiv);

					const metaDiv = document.createElement("div");
					metaDiv.className = "aniskip-result-meta";
					metaDiv.textContent = (anime.type || "") + " • " + (anime.episodes || "?") + " eps";
					infoDiv.appendChild(metaDiv);

					resultDiv.appendChild(infoDiv);
					fragment.appendChild(resultDiv);
				});
				resultsEl.appendChild(fragment);

				resultsEl.querySelectorAll(".aniskip-search-result").forEach((el) => {
					el.addEventListener("click", () => selectAnime(parseInt(el.dataset.malId), el.dataset.title));
				});
			} catch (error) {
				resultsEl.textContent = "";
				const errorDiv = document.createElement("div");
				errorDiv.className = "aniskip-error";
				errorDiv.textContent = getMessage("searchFailed");
				resultsEl.appendChild(errorDiv);
			}
		}

		function escapeHtml(text) {
			const div = document.createElement("div");
			div.textContent = text;
			return div.innerHTML;
		}

		async function selectAnime(malId, title) {
			state.currentMalId = malId;
			document.querySelector("#aniskip-anime-name").textContent = title;
			document.querySelector("#aniskip-mal-id").textContent = malId;
			document.querySelector("#aniskip-search-panel").classList.add("aniskip-hidden");
			document.querySelector("#aniskip-anime-info").classList.remove("aniskip-hidden");
			updatePanelSummary("loading");

			// Write with the same info object the lookup used, so the cache key
			// round-trips (and carries the season from the AniWorld page).
			const animeInfo = state.animeInfo || parseAnimeInfo();
			if (animeInfo) {
				await browser.runtime.sendMessage({
					action: "setAnimeCache",
					cache: { [getMalCacheKey(animeInfo)]: { malId, title } },
				});
			}
			await fetchSkipTimes();
		}

		async function fetchSkipTimes() {
			if (!state.currentMalId || !state.currentEpisode) {
				updateStatus(getMessage("statusMissingInfo"));
				updatePanelSummary("none");
				return;
			}

			updateStatus(getMessage("statusFetching"));
			updatePanelSummary("loading");

			try {
				const response = await browser.runtime.sendMessage({
					action: "getSkipTimes",
					malId: state.currentMalId,
					episodeNumber: state.currentEpisode,
					episodeLength: state.player?.getDuration() || 0,
				});

				if (response.error) {
					updateStatus(`Error: ${response.error}`, true);
					updatePanelSummary("none");
					return;
				}

				if (!response.found || !response.results || response.results.length === 0) {
					updateStatus(getMessage("statusNoSkipTimes"));
					state.skipTimes = [];
					renderSegments();
					updatePanelSummary("none");
				} else {
					state.skipTimes = response.results;
					updateStatus(getMessage("statusFoundSegments").replace("$1", state.skipTimes.length));
					renderSegments();
					addProgressBarMarkers();
					updatePanelSummary("found");
				}
			} catch (error) {
				updateStatus(getMessage("statusFailedToFetch"), true);
				updatePanelSummary("none");
			}
		}

		function renderSegments() {
			const segmentsEl = document.querySelector("#aniskip-segments");
			const listEl = document.querySelector("#aniskip-segments-list");

			if (state.skipTimes.length === 0) {
				segmentsEl.classList.add("aniskip-hidden");
				return;
			}

			segmentsEl.classList.remove("aniskip-hidden");
			const upvoteTitle = getMessage("voteUpvote");
			const downvoteTitle = getMessage("voteDownvote");
			const skipTypeLabels = getSkipTypeLabels();
			listEl.textContent = "";
			const fragment = document.createDocumentFragment();
			state.skipTimes.forEach((segment) => {
				const label = skipTypeLabels[segment.skipType] || segment.skipType;

				const segmentDiv = document.createElement("div");
				segmentDiv.className = "aniskip-segment";
				segmentDiv.dataset.skipId = segment.skipId;

				const typeSpan = document.createElement("span");
				typeSpan.className = "aniskip-segment-type";
				typeSpan.textContent = label;
				segmentDiv.appendChild(typeSpan);

				const timeSpan = document.createElement("span");
				timeSpan.className = "aniskip-segment-time";
				timeSpan.textContent = formatTime(segment.interval.startTime) + " - " + formatTime(segment.interval.endTime);
				segmentDiv.appendChild(timeSpan);

				const voteDiv = document.createElement("div");
				voteDiv.className = "aniskip-vote-btns";

				const upBtn = document.createElement("button");
				upBtn.className = "aniskip-vote-btn aniskip-upvote";
				upBtn.dataset.vote = "upvote";
				upBtn.title = upvoteTitle;
				upBtn.textContent = "👍";
				voteDiv.appendChild(upBtn);

				const downBtn = document.createElement("button");
				downBtn.className = "aniskip-vote-btn aniskip-downvote";
				downBtn.dataset.vote = "downvote";
				downBtn.title = downvoteTitle;
				downBtn.textContent = "👎";
				voteDiv.appendChild(downBtn);

				segmentDiv.appendChild(voteDiv);
				fragment.appendChild(segmentDiv);
			});
			listEl.appendChild(fragment);

			listEl.querySelectorAll(".aniskip-vote-btn").forEach((btn) => {
				btn.addEventListener("click", async (e) => {
					const segment = e.target.closest(".aniskip-segment");
					try {
						await browser.runtime.sendMessage({
							action: "voteSkipTime",
							skipId: segment.dataset.skipId,
							voteType: e.target.dataset.vote,
						});
						e.target.classList.add("aniskip-voted");
					} catch (error) {}
				});
			});
		}

		// Helper function to convert hex color to rgba
		function hexToRgba(hex, opacity) {
			const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
			if (result) {
				const r = parseInt(result[1], 16);
				const g = parseInt(result[2], 16);
				const b = parseInt(result[3], 16);
				return `rgba(${r}, ${g}, ${b}, ${opacity})`;
			}
			return `rgba(255, 0, 251, ${opacity})`; // Default fallback
		}

		// Add CUSTOMIZABLE markers to progress bar
		function addProgressBarMarkers() {
			document.querySelectorAll(".aniskip-marker").forEach((el) => el.remove());
			if (!state.player || state.skipTimes.length === 0) return;

			const duration = state.player.getDuration();
			if (!duration) return;

			const progressBar =
				document.querySelector(".jw-slider-time .jw-slider-container") ||
				document.querySelector(".jw-slider-time") ||
				document.querySelector(".jw-progress");
			if (!progressBar) {
				console.log("VOE AniSkip: Progress bar not found");
				return;
			}

			// Ensure relative positioning
			const computedStyle = window.getComputedStyle(progressBar);
			if (computedStyle.position === "static") {
				progressBar.style.position = "relative";
			}

			// Get colors from settings
			const opacity = state.settings.markerOpacity || DEFAULT_SETTINGS.markerOpacity;
			const colorOp = hexToRgba(state.settings.markerColorOp || DEFAULT_SETTINGS.markerColorOp, opacity);
			const colorEd = hexToRgba(state.settings.markerColorEd || DEFAULT_SETTINGS.markerColorEd, opacity);
			const colorRecap = hexToRgba(state.settings.markerColorRecap || DEFAULT_SETTINGS.markerColorRecap, opacity);

			state.skipTimes.forEach((segment) => {
				const startPercent = (segment.interval.startTime / duration) * 100;
				const width = ((segment.interval.endTime - segment.interval.startTime) / duration) * 100;

				// Determine color based on skip type
				let bgColor;
				if (segment.skipType === "op" || segment.skipType === "mixed-op") {
					bgColor = colorOp;
				} else if (segment.skipType === "ed" || segment.skipType === "mixed-ed") {
					bgColor = colorEd;
				} else if (segment.skipType === "recap") {
					bgColor = colorRecap;
				} else {
					bgColor = colorOp; // Default
				}

				const marker = document.createElement("div");
				marker.className = `aniskip-marker aniskip-marker-${segment.skipType}`;
				marker.style.cssText = `
        position: absolute;
        left: ${startPercent}%;
        width: ${width}%;
        top: 30%;
        height: 40%;
        pointer-events: none;
        z-index: 100;
        border-radius: 2px;
        background-color: ${bgColor};
      `;
				const skipTypeLabels = getSkipTypeLabels();
				marker.title = `${skipTypeLabels[segment.skipType] || segment.skipType}: ${formatTime(segment.interval.startTime)} - ${formatTime(segment.interval.endTime)}`;
				progressBar.appendChild(marker);
			});
		}

		// Seek to a target position without interrupting playback.
		// Pausing before the seek caused a visible freeze after every skip, because
		// playback only resumed once 'seeked' fired (or after the 2s fallback).
		// Instead we seek while the player keeps its play state and only force play
		// as a recovery measure if the player actually dropped out of playback.
		function seekPlayer(time) {
			if (!state.player) return;

			let wasPlaying = false;
			try {
				const playerState = state.player.getState ? state.player.getState() : null;
				wasPlaying = playerState === "playing" || playerState === "buffering";
			} catch (e) {}

			const shouldPlay = wasPlaying;

			let target = time;
			try {
				const duration = state.player.getDuration();
				if (duration && target > duration) target = duration;
				if (target < 0) target = 0;
			} catch (e) {}

			let playbackConfirmed = false;

			const isPlaying = () => {
				try {
					const playerState = state.player && state.player.getState ? state.player.getState() : null;
					return playerState === "playing" || playerState === "buffering";
				} catch (e) {
					return false;
				}
			};

			const ensurePlayback = () => {
				if (!shouldPlay || playbackConfirmed) return;
				if (isPlaying()) {
					playbackConfirmed = true;
					return;
				}

				try {
					const result = state.player && state.player.play ? state.player.play() : null;
					if (result && typeof result.then === "function") {
						result
							.then(() => {
								playbackConfirmed = true;
							})
							.catch(() => {
								console.log("VOE AniSkip: Could not resume playback after skip");
							});
					} else {
						playbackConfirmed = true;
					}
				} catch (e) {
					console.log("VOE AniSkip: Could not resume playback after skip");
				}
			};

			try {
				state.player.seek(target);
			} catch (e) {
				console.log("VOE AniSkip: Seek failed", e);
			}

			if (!shouldPlay) return;

			// If the seek still dropped the player out of playback, resume it.
			// The short delay lets JWPlayer enter its buffering state first, so we do
			// not fight a seek that is already on its way.
			setTimeout(ensurePlayback, 250);
			setTimeout(ensurePlayback, 2000);

			try {
				if (state.player.on) state.player.on("seeked", ensurePlayback);
			} catch (e) {}

			// Watchdog: recover from a player that got stuck buffering after the seek.
			setTimeout(() => {
				try {
					if (!state.player) return;
					const playerState = state.player.getState ? state.player.getState() : null;
					if (playerState === "buffering" || playerState === "loading") {
						console.log("VOE AniSkip: Player stuck buffering after skip, forcing play");
						playbackConfirmed = false;
						ensurePlayback();
					}
				} catch (e) {}
			}, 5000);
		}

		function clearSkipPeek() {
			clearTimeout(state.skipPeekTimer);
			state.skipPeekTimer = null;
			if (state.skipPeekActive) {
				state.skipPeekActive = false;
				state.ui.syncWithPlayerControls?.();
			}
		}

		// Briefly reveal only the skip button when entering a segment, even while
		// player controls are hidden due to mouse inactivity.
		function triggerSkipPeek() {
			const skipButton = state.ui.skipButton;
			if (skipButton) {
				// Force layout while .aniskip-controls-hidden is still applied so a
				// freshly unhidden button fades in smoothly instead of popping in.
				void skipButton.offsetWidth;
			}
			state.skipPeekActive = true;
			clearTimeout(state.skipPeekTimer);
			state.skipPeekTimer = setTimeout(() => {
				state.skipPeekTimer = null;
				if (state.skipButtonHovered) return;
				state.skipPeekActive = false;
				state.ui.syncWithPlayerControls?.();
			}, SKIP_PEEK_DURATION_MS);
			state.ui.syncWithPlayerControls?.();
		}

		function isEndingSegment(segment) {
			return Boolean(segment && (segment.skipType === "ed" || segment.skipType === "mixed-ed"));
		}

		function canRunEndingCountdown(segment) {
			if (!isEndingSegment(segment)) return false;
			if (state.settings.nextEpisode === false) return false;
			if (state.settings.endingCountdown === false) return false;
			if (state.settings.autoSkipEd) return false;
			if (!state.nextEpisodeAvailable) return false;
			if (state.skippedSegments.has(segment.skipId)) return false;
			if (state.endingCountdown.dismissedSegments.has(segment.skipId)) return false;
			return true;
		}

		function updateEndingCountdownDisplay(sec, progress) {
			const skipButton = state.ui.skipButton;
			if (!skipButton) return;
			const secEl = skipButton.querySelector("#aniskip-ending-countdown-sec");
			const barFill = skipButton.querySelector("#aniskip-ending-countdown-bar-fill");
			if (barFill) {
				barFill.style.transform = `scaleX(${Math.max(0, Math.min(1, progress))})`;
			}
			if (secEl && state.endingCountdown.lastDisplayedSec !== sec) {
				const shouldTick = state.endingCountdown.lastDisplayedSec !== null;
				state.endingCountdown.lastDisplayedSec = sec;
				secEl.textContent = `${sec}s`;
				if (shouldTick) {
					secEl.classList.remove("aniskip-tick");
					void secEl.offsetWidth;
					secEl.classList.add("aniskip-tick");
				}
			}
		}

		function measureCollapsedSkipWidth(skipButton) {
			const compact = isCompactPlayerWidth();
			const minW = compact ? 108 : 128;
			const mainEl = skipButton?.querySelector(".aniskip-skip-main");
			if (!mainEl) return minW;
			const textEl = mainEl.querySelector(".aniskip-skip-text");
			const typeEl = mainEl.querySelector(".aniskip-skip-type");
			const textW = textEl ? textEl.getBoundingClientRect().width : 0;
			const typeW = typeEl ? typeEl.getBoundingClientRect().width : 0;
			// horizontal padding + gap + 2px border
			const chromeW = compact ? 28 : 38;
			return Math.max(minW, Math.ceil(textW + typeW + chromeW));
		}

		function stopEndingCountdown(dismiss = false) {
			const cd = state.endingCountdown;
			if (dismiss && cd.segmentId !== null) {
				cd.dismissedSegments.add(cd.segmentId);
			}
			if (cd.rafId !== null) {
				cancelAnimationFrame(cd.rafId);
				cd.rafId = null;
			}
			const wasActive = cd.active;
			const wasVisible = cd.pending || cd.active;
			cd.segmentId = null;
			cd.pending = false;
			cd.active = false;
			cd.delayRemainingMs = 0;
			cd.remainingMs = ENDING_COUNTDOWN_DURATION_MS;
			cd.lastFrameTime = 0;
			cd.lastDisplayedSec = null;

			const skipButton = state.ui.skipButton;
			if (skipButton) {
				const fromWidth = wasActive ? skipButton.getBoundingClientRect().width : 0;
				const targetWidth = measureCollapsedSkipWidth(skipButton);
				if (wasActive && fromWidth > 0 && !skipButton.classList.contains("aniskip-confirm-mode")) {
					clearTimeout(state.skipWidthTimer);
					skipButton.style.width = `${Math.ceil(fromWidth)}px`;
					void skipButton.offsetWidth;
					skipButton.classList.remove("aniskip-countdown-active", "aniskip-countdown-paused");
					skipButton.style.width = `${Math.ceil(targetWidth)}px`;
					state.skipWidthTimer = setTimeout(() => {
						state.skipWidthTimer = null;
						skipButton.style.width = "";
					}, 480);
				} else {
					skipButton.classList.remove("aniskip-countdown-active", "aniskip-countdown-paused");
				}
			}
			if (wasVisible) {
				state.ui.syncWithPlayerControls?.();
			}
		}

		function cancelEndingCountdown() {
			stopEndingCountdown(true);
		}

		function triggerEndingNextEpisode() {
			const segmentId = state.endingCountdown.segmentId;
			if (segmentId !== null) {
				state.skippedSegments.add(segmentId);
			}
			stopEndingCountdown(false);
			clearSkipPeek();
			markCurrentEpisodeAsSeen();
			requestNextEpisode(true);
		}

		function tickEndingCountdown(now) {
			const cd = state.endingCountdown;
			if (isUnloading || (!cd.pending && !cd.active)) {
				cd.rafId = null;
				return;
			}

			const dt = cd.lastFrameTime > 0 ? Math.min(Math.max(0, now - cd.lastFrameTime), 250) : 0;
			cd.lastFrameTime = now;

			const playing = isPlaybackActive();
			const skipButton = state.ui.skipButton;
			if (skipButton) {
				skipButton.classList.toggle("aniskip-countdown-paused", cd.active && !playing);
			}

			if (playing) {
				if (cd.pending) {
					cd.delayRemainingMs -= dt;
					if (cd.delayRemainingMs <= 0) {
						cd.pending = false;
						cd.active = true;
						cd.remainingMs = ENDING_COUNTDOWN_DURATION_MS;
						cd.lastDisplayedSec = null;
						updateEndingCountdownDisplay(Math.ceil(ENDING_COUNTDOWN_DURATION_MS / 1000), 1);
						if (skipButton) {
							const fromWidth = skipButton.getBoundingClientRect().width;
							if (skipButton.classList.contains("aniskip-confirm-mode")) {
								state.pendingSkipConfirm = null;
								clearTimeout(state.skipConfirmTimeout);
								clearTimeout(state.skipConfirmCleanupTimer);
								skipButton.classList.remove("aniskip-confirm-mode");
							}
							const countdownContent = skipButton.querySelector(".aniskip-ending-countdown-content");
							const targetWidth = Math.max(fromWidth, (countdownContent ? countdownContent.scrollWidth : 0) + 2);
							clearTimeout(state.skipWidthTimer);
							skipButton.style.width = `${Math.ceil(fromWidth)}px`;
							void skipButton.offsetWidth;
							skipButton.classList.add("aniskip-countdown-active");
							skipButton.style.width = `${Math.ceil(targetWidth)}px`;
							state.skipWidthTimer = setTimeout(() => {
								state.skipWidthTimer = null;
								skipButton.style.width = "";
							}, 480);
						}
						state.ui.syncWithPlayerControls?.();
					}
				} else if (cd.active) {
					cd.remainingMs = Math.max(0, cd.remainingMs - dt);
					const sec = Math.max(0, Math.ceil(cd.remainingMs / 1000));
					updateEndingCountdownDisplay(sec, cd.remainingMs / ENDING_COUNTDOWN_DURATION_MS);
					if (cd.remainingMs <= 0) {
						triggerEndingNextEpisode();
						return;
					}
				}
			}

			cd.rafId = requestAnimationFrame(tickEndingCountdown);
		}

		function startEndingCountdown(segmentId) {
			const cd = state.endingCountdown;
			if ((cd.pending || cd.active) && cd.segmentId === segmentId) return;
			stopEndingCountdown(false);
			cd.segmentId = segmentId;
			cd.pending = true;
			cd.active = false;
			cd.delayRemainingMs = ENDING_COUNTDOWN_DELAY_MS;
			cd.remainingMs = ENDING_COUNTDOWN_DURATION_MS;
			cd.lastFrameTime = performance.now();
			cd.lastDisplayedSec = null;
			state.ui.syncWithPlayerControls?.();
			cd.rafId = requestAnimationFrame(tickEndingCountdown);
		}

		function checkSkipSegments() {
			if (!state.player) return;

			const currentTime = state.player.getPosition();
			const confirmOpen = Boolean(
				state.ui.skipButton && state.ui.skipButton.classList.contains("aniskip-confirm-mode"),
			);

			if (state.skipTimes && state.skipTimes.length > 0) {
				for (const segment of state.skipTimes) {
					const { startTime, endTime } = segment.interval;
					const segmentId = segment.skipId;

					if (currentTime >= startTime && currentTime < endTime - 1) {
						const shouldAutoSkip =
							((segment.skipType === "op" || segment.skipType === "mixed-op") && state.settings.autoSkipOp) ||
							((segment.skipType === "ed" || segment.skipType === "mixed-ed") && state.settings.autoSkipEd) ||
							(segment.skipType === "recap" && state.settings.autoSkipRecap);

						if (shouldAutoSkip && !state.skippedSegments.has(segmentId)) {
							state.skippedSegments.add(segmentId);
							state.activeSegmentId = null;
							clearSkipPeek();
							stopEndingCountdown(false);
							if (confirmOpen) {
								state.pendingSkipConfirm = null;
								hideSkipConfirm();
							}

							// Skip to end of segment
							seekPlayer(endTime + state.settings.skipOffset);

							// If it's an ending, mark episode as seen
							if (segment.skipType === "ed" || segment.skipType === "mixed-ed") {
								console.log("VOE AniSkip: Auto-skipped ending, marking as seen");
								markCurrentEpisodeAsSeen();
							}

							if (!confirmOpen) {
								state.ui.skipButton.classList.add("aniskip-hidden");
							}
							return;
						}

						if (state.settings.showButtons && !state.skippedSegments.has(segmentId)) {
							const enteredSegment = state.activeSegmentId !== segmentId;
							state.activeSegmentId = segmentId;
							showSkipButton(segment);
							if (enteredSegment) {
								triggerSkipPeek();
							}
							if (canRunEndingCountdown(segment)) {
								startEndingCountdown(segmentId);
							} else {
								stopEndingCountdown(false);
							}
							return;
						}
					}
				}
			}

			if (state.activeSegmentId !== null) {
				state.activeSegmentId = null;
				clearSkipPeek();
			}
			stopEndingCountdown(false);

			if (state.settings.showButtons && state.settings.alwaysShowButton) {
				const skipButton = state.ui.skipButton;
				if (skipButton) {
					const skipAmount = getManualSkipDuration();
					const typeEl = skipButton.querySelector(".aniskip-skip-type");
					const expectedText = skipAmount + "s";
					if (typeEl.textContent !== expectedText) {
						typeEl.textContent = "";
						typeEl.textContent = String(skipAmount);
						const unitSpan = document.createElement("span");
						unitSpan.className = "aniskip-skip-unit";
						unitSpan.textContent = "s";
						typeEl.appendChild(unitSpan);
					}
					const duration = state.player.getDuration() || Infinity;
					skipButton.dataset.endTime = Math.min(currentTime + skipAmount, duration);
					skipButton.dataset.skipId = "skip-90";
					skipButton.dataset.skipType = "manual-90";
					skipButton.classList.remove("aniskip-hidden");
				}
			} else if (state.ui.skipButton && !confirmOpen) {
				state.ui.skipButton.classList.add("aniskip-hidden");
			}
		}

		function getManualSkipDuration() {
			const value = Number(state.settings.manualSkipDuration);
			return Number.isFinite(value) && value > 0 ? value : DEFAULT_SETTINGS.manualSkipDuration;
		}

		function showSkipButton(segment) {
			const skipButton = state.ui.skipButton;
			skipButton.querySelector(".aniskip-skip-type").textContent =
				SKIP_TYPE_LABELS[segment.skipType] || segment.skipType;
			skipButton.dataset.endTime = segment.interval.endTime;
			skipButton.dataset.skipId = segment.skipId;
			skipButton.dataset.skipType = segment.skipType;
			skipButton.classList.remove("aniskip-hidden");
		}

		function skipCurrent() {
			const skipButton = state.ui.skipButton;

			const skipStart = state.player ? state.player.getPosition() : 0;
			const endTime = parseFloat(skipButton.dataset.endTime);
			const skipId = skipButton.dataset.skipId;
			const skipType = skipButton.dataset.skipType;
			const isManual = skipType === "manual-90";

			let targetTime = endTime;
			if (isManual && state.player) {
				const currentTime = state.player.getPosition();
				const duration = state.player.getDuration() || Infinity;
				targetTime = Math.min(currentTime + getManualSkipDuration(), duration);
			} else if (Number.isFinite(endTime)) {
				targetTime = endTime + (state.settings.skipOffset ?? DEFAULT_SETTINGS.skipOffset);
			}

			if (targetTime && state.player) {
				state.skippedSegments.add(skipId);
				state.activeSegmentId = null;
				clearSkipPeek();
				stopEndingCountdown(false);

				// Skip to end of segment (or manual skip target)
				seekPlayer(targetTime);

				// If it's an ending, mark episode as seen
				if (skipType === "ed" || skipType === "mixed-ed") {
					markCurrentEpisodeAsSeen();
				}

				// Only ask to save for manual skips; segments from AniSkip already exist
				if (isManual) {
					showSkipConfirm(skipStart, targetTime);
				} else if (skipButton.classList.contains("aniskip-confirm-mode")) {
					state.pendingSkipConfirm = null;
					hideSkipConfirm();
				}
				console.log("VOE AniSkip: Skipped to", targetTime);
			}
		}

		function showSkipConfirm(startTime, endTime) {
			const skipButton = state.ui.skipButton;
			if (!skipButton || !state.player) return;

			const duration = state.player.getDuration() || 0;
			const isOpening = duration > 0 ? startTime <= duration / 2 : true;
			const typeLabel = isOpening ? getMessage("typeOpening") : getMessage("typeEnding");

			state.pendingSkipConfirm = { startTime, endTime, type: isOpening ? "op" : "ed" };

			clearTimeout(state.skipConfirmCleanupTimer);
			state.skipConfirmCleanupTimer = null;

			const wasExpanded = skipButton.classList.contains("aniskip-confirm-mode");
			const fromWidth = skipButton.getBoundingClientRect().width;
			const confirm = skipButton.querySelector(".aniskip-skip-confirm");
			const confirmContent = skipButton.querySelector(".aniskip-skip-confirm-content");
			const textEl = skipButton.querySelector(".aniskip-skip-confirm-text");
			textEl.textContent = getMessage("skipConfirmSave").replace("$1", typeLabel);
			textEl.classList.remove("aniskip-confirm-success", "aniskip-confirm-error", "aniskip-hidden");
			confirm.classList.remove("aniskip-confirm-feedback");
			setSkipConfirmActionsVisible(true);
			setSkipConfirmBarVisible(true);

			stopEndingCountdown(false);
			skipButton.classList.remove("aniskip-hidden");

			const targetWidth = Math.max(fromWidth || 128, (confirmContent ? confirmContent.scrollWidth : 204) + 2);
			if (!wasExpanded && fromWidth > 0) {
				clearTimeout(state.skipWidthTimer);
				skipButton.style.width = `${Math.ceil(fromWidth)}px`;
				void skipButton.offsetWidth;
				skipButton.classList.add("aniskip-confirm-mode");
				skipButton.style.width = `${Math.ceil(targetWidth)}px`;
				state.skipWidthTimer = setTimeout(() => {
					state.skipWidthTimer = null;
					skipButton.style.width = "";
				}, 480);
			} else {
				skipButton.classList.add("aniskip-confirm-mode");
			}

			state.ui.syncWithPlayerControls?.();
			startSkipConfirmCountdown();
		}

		function setSkipConfirmBarVisible(visible) {
			const skipButton = state.ui.skipButton;
			if (!skipButton) return;
			const bar = skipButton.querySelector(".aniskip-skip-confirm-bar");
			if (bar) bar.classList.toggle("aniskip-hidden", !visible);
		}

		function setSkipConfirmActionsVisible(visible) {
			const skipButton = state.ui.skipButton;
			if (!skipButton) return;
			const actions = skipButton.querySelector(".aniskip-skip-confirm-actions");
			if (actions) actions.classList.toggle("aniskip-hidden", !visible);
		}

		function startSkipConfirmCountdown() {
			const skipButton = state.ui.skipButton;
			const bar = skipButton && skipButton.querySelector(".aniskip-skip-confirm-bar-fill");
			if (bar) {
				bar.style.transition = "none";
				bar.style.transform = "scaleX(1)";
				void bar.offsetWidth;
				bar.style.transition = "transform 15s linear";
				bar.style.transform = "scaleX(0)";
			}
			clearTimeout(state.skipConfirmTimeout);
			state.skipConfirmTimeout = setTimeout(() => {
				hideSkipConfirm();
			}, 15000);
		}

		function showSkipFeedback(text, type = "neutral") {
			const skipButton = state.ui.skipButton;
			if (!skipButton) return;

			clearTimeout(state.skipConfirmCleanupTimer);
			state.skipConfirmCleanupTimer = null;

			const confirm = skipButton.querySelector(".aniskip-skip-confirm");
			const textEl = skipButton.querySelector(".aniskip-skip-confirm-text");

			textEl.textContent = text;
			textEl.classList.toggle("aniskip-confirm-success", type === "success");
			textEl.classList.toggle("aniskip-confirm-error", type === "error");
			textEl.classList.remove("aniskip-hidden");
			confirm.classList.add("aniskip-confirm-feedback");
			setSkipConfirmActionsVisible(false);
			setSkipConfirmBarVisible(false);
			skipButton.classList.add("aniskip-confirm-mode");
			skipButton.classList.remove("aniskip-hidden");

			clearTimeout(state.skipConfirmTimeout);
			state.skipConfirmTimeout = setTimeout(() => {
				hideSkipConfirm();
			}, 1800);
		}

		function resetSkipButton() {
			const skipButton = state.ui.skipButton;
			if (!skipButton) return;
			clearTimeout(state.skipConfirmTimeout);
			clearTimeout(state.skipConfirmCleanupTimer);
			state.skipConfirmCleanupTimer = null;
			clearTimeout(state.skipWidthTimer);
			state.skipWidthTimer = null;
			skipButton.style.width = "";
			const bar = skipButton.querySelector(".aniskip-skip-confirm-bar-fill");
			if (bar) {
				bar.style.transition = "none";
				bar.style.transform = "scaleX(1)";
			}
			const confirm = skipButton.querySelector(".aniskip-skip-confirm");
			const textEl = skipButton.querySelector(".aniskip-skip-confirm-text");
			setSkipConfirmActionsVisible(true);
			setSkipConfirmBarVisible(true);
			confirm.classList.remove("aniskip-confirm-feedback");
			textEl.classList.remove("aniskip-confirm-success", "aniskip-confirm-error");
			skipButton.classList.remove("aniskip-confirm-mode");
		}

		function hideSkipConfirm() {
			const skipButton = state.ui.skipButton;
			if (!skipButton) return;

			clearTimeout(state.skipConfirmTimeout);
			clearTimeout(state.skipConfirmCleanupTimer);
			state.skipConfirmCleanupTimer = null;

			const wasExpanded = skipButton.classList.contains("aniskip-confirm-mode");
			if (!wasExpanded) {
				resetSkipButton();
				return;
			}

			// Smoothly collapse back to the Skip pill (synchronized height + width)
			const fromWidth = skipButton.getBoundingClientRect().width;
			const targetWidth = measureCollapsedSkipWidth(skipButton);

			clearTimeout(state.skipWidthTimer);
			skipButton.style.width = `${Math.ceil(fromWidth)}px`;
			void skipButton.offsetWidth;
			skipButton.classList.remove("aniskip-confirm-mode");
			skipButton.style.width = `${Math.ceil(targetWidth)}px`;

			state.skipConfirmCleanupTimer = setTimeout(() => {
				state.skipConfirmCleanupTimer = null;
				state.skipWidthTimer = null;
				skipButton.style.width = "";
				const bar = skipButton.querySelector(".aniskip-skip-confirm-bar-fill");
				if (bar) {
					bar.style.transition = "none";
					bar.style.transform = "scaleX(1)";
				}
				const confirm = skipButton.querySelector(".aniskip-skip-confirm");
				const textEl = skipButton.querySelector(".aniskip-skip-confirm-text");
				setSkipConfirmActionsVisible(true);
				setSkipConfirmBarVisible(true);
				confirm.classList.remove("aniskip-confirm-feedback");
				textEl.classList.remove("aniskip-confirm-success", "aniskip-confirm-error");
				checkSkipSegments();
				state.ui.syncWithPlayerControls?.();
			}, 400);
		}

		function handleSkipConfirm(approved) {
			const skipButton = state.ui.skipButton;
			if (!skipButton) return;

			const pending = state.pendingSkipConfirm;
			state.pendingSkipConfirm = null;

			if (!approved || !pending) {
				hideSkipConfirm();
				return;
			}

			showSkipFeedback(getMessage("skipConfirmSaving"));
			submitManualSkip(pending.startTime, pending.endTime, pending.type).then((ok) => {
				showSkipFeedback(
					ok ? getMessage("skipConfirmSaved") : getMessage("skipConfirmFailed"),
					ok ? "success" : "error",
				);
			});
		}

		async function submitManualSkip(startTime, endTime, type) {
			if (!state.currentMalId || !state.currentEpisode || !state.player) {
				updateStatus(getMessage("statusCannotSubmit"), true);
				return false;
			}

			updateStatus(getMessage("statusSubmitting"));

			try {
				const response = await browser.runtime.sendMessage({
					action: "createSkipTime",
					malId: state.currentMalId,
					episodeNumber: state.currentEpisode,
					data: {
						skipType: type,
						startTime: Math.round(startTime * 1000) / 1000,
						endTime: Math.round(endTime * 1000) / 1000,
						episodeLength: Math.round(state.player.getDuration() * 1000) / 1000,
					},
				});

				if (response.error) {
					updateStatus(getMessage("statusSubmitFailed").replace("$1", response.error), true);
					return false;
				}

				updateStatus(getMessage("statusSubmitSuccess"));
				await fetchSkipTimes();
				return true;
			} catch (error) {
				updateStatus(getMessage("statusSubmitError"), true);
				return false;
			}
		}

		// Track if we've already marked as seen to prevent duplicates
		let markedAsSeen = false;
		let prefetchRequested = false;

		// Mark the current episode as seen (send message to parent AniWorld page)
		function markCurrentEpisodeAsSeen() {
			if (markedAsSeen) return;
			markedAsSeen = true;

			if (window.self !== window.top) {
				window.parent.postMessage({ type: "ANISKIP_MARK_SEEN" }, "*");
				console.log("VOE AniSkip: Sent mark as seen request to parent");
			}
		}

		function requestNextEpisode(force = false) {
			if (window.self !== window.top) {
				window.parent.postMessage({ type: "ANISKIP_NEXT_EPISODE", force }, "*");
			}
		}

		function requestNextEpisodeStatus() {
			if (window.self !== window.top) {
				window.parent.postMessage({ type: "ANISKIP_REQUEST_NEXT_EPISODE_STATUS" }, "*");
			}
		}

		function requestFullscreen() {
			if (window.self !== window.top) {
				window.parent.postMessage({ type: "ANISKIP_REQUEST_FULLSCREEN" }, "*");
			}
		}

		function updateFullscreenButtonState() {
			const buttons = document.querySelectorAll(".jw-icon-fullscreen");
			if (!buttons.length) return;
			const isFullscreen = Boolean(
				state.topFullscreen || document.fullscreenElement || document.webkitFullscreenElement,
			);
			buttons.forEach((btn) => {
				btn.classList.toggle("jw-off", isFullscreen);
			});
		}

		// Route both desktop and mobile fullscreen toggles to the parent AniWorld
		// document so fullscreen is anchored on `.player-wrap` and survives in-page
		// episode switches with unmuted autoplay (and hides Zen Browser chrome).
		// On touchscreens, preventDefault() on touchstart/touchend suppresses the
		// synthetic click event, so trigger directly on a clean touchend tap and
		// debounce follow-up clicks.
		let fullscreenRoutingInstalled = false;
		let lastFullscreenToggleTs = 0;
		let fullscreenTouchStart = null;
		function triggerFullscreenToggle() {
			const now = Date.now();
			if (now - lastFullscreenToggleTs < 500) return;
			lastFullscreenToggleTs = now;
			requestFullscreen();
		}
		function setupFullscreenButton() {
			if (fullscreenRoutingInstalled) return;
			fullscreenRoutingInstalled = true;
			const selector =
				'.jw-icon-fullscreen, .jw-tooltip-fullscreen, [aria-label="Fullscreen" i], [aria-label="Vollbild" i]';

			["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "click", "dblclick"].forEach(
				(type) => {
					window.addEventListener(
						type,
						(event) => {
							if (!event.target?.closest?.(selector)) return;

							if (type === "touchstart") {
								const t = event.changedTouches?.[0] || event.touches?.[0];
								fullscreenTouchStart = t ? { x: t.clientX, y: t.clientY } : null;
							}

							event.preventDefault();
							event.stopImmediatePropagation();

							if (type === "touchend") {
								const t = event.changedTouches?.[0];
								const moved =
									fullscreenTouchStart && t
										? Math.hypot(t.clientX - fullscreenTouchStart.x, t.clientY - fullscreenTouchStart.y)
										: 0;
								fullscreenTouchStart = null;
								if (moved < 24) {
									triggerFullscreenToggle();
								}
							} else if (type === "click") {
								triggerFullscreenToggle();
							}
						},
						true,
					);
				},
			);
			updateFullscreenButtonState();
		}

		// ============================================================
		// Autoplay controller
		// ============================================================
		const autoplay = {
			activeId: null,
			running: false,
			started: false,
			mutedByAutoplay: false,
			mutedBlocked: false,
			playButtonClicked: false,
			unmuteArmed: false,
			activeHintKind: null,
		};

		const AUTOPLAY_BUDGET_MS = 10 * 1000;
		const AUTOPLAY_RETRY_MS = 200;
		const AUTOPLAY_PLAY_TIMEOUT_MS = 150;

		let settingsLoadPromise = null;
		async function ensureSettingsLoaded() {
			if (state.settingsLoaded) return;
			if (!settingsLoadPromise) {
				settingsLoadPromise = (async () => {
					try {
						const loaded = await browser.runtime.sendMessage({ action: "getSettings" });
						if (loaded) state.settings = loaded;
						state.settingsLoaded = true;
						console.log("VOE AniSkip: Settings loaded", state.settings);
					} catch (error) {
						console.error("VOE AniSkip: Failed to load settings:", error);
					} finally {
						settingsLoadPromise = null;
					}
				})();
			}
			await settingsLoadPromise;
		}

		function delay(ms) {
			return new Promise((resolve) => setTimeout(resolve, ms));
		}

		function getVideoEl() {
			return state.player?._video || document.querySelector("video") || null;
		}

		function isPlaybackActive() {
			try {
				const playerState = state.player?.getState?.();
				if (playerState === "playing" || playerState === "buffering") return true;
			} catch (e) {}
			const video = getVideoEl();
			return !!video && !video.paused && !video.ended;
		}

		function isMuted() {
			const video = getVideoEl();
			if (video) return video.muted;
			try {
				return state.player?.getMute?.() === true;
			} catch {
				return false;
			}
		}

		function setPlayerMuted(muted) {
			const video = getVideoEl();
			try {
				if (state.player?.setMute) state.player.setMute(muted);
			} catch (e) {}
			if (video) video.muted = muted;
		}

		function clickPlayButtonOnce() {
			if (autoplay.playButtonClicked) return false;
			autoplay.playButtonClicked = true;

			const selectors = [
				"div.jw-icon-display",
				".jw-display-icon-display .jw-icon-display",
				".jw-icon-playback",
				"div.spin",
				'img.icon[src*="voe"]',
				"img.icon",
			];
			for (const selector of selectors) {
				const element = document.querySelector(selector);
				if (element) {
					element.click();
					return true;
				}
			}
			return false;
		}

		function resetAutoplayState(id) {
			if (autoplay.activeId === id) return;
			autoplay.activeId = id;
			autoplay.started = false;
			autoplay.mutedByAutoplay = false;
			autoplay.mutedBlocked = false;
			autoplay.playButtonClicked = false;
		}

		// Attempt play() once; VOE's play() either rejects fast or never resolves
		// until a play-button click, so race it against a short timeout.
		async function playOrFix() {
			if (!state.player) throw new Error("player-not-ready");

			let playPromise;
			try {
				playPromise = state.player.play();
			} catch (error) {
				playPromise = Promise.reject(error);
			}

			let timedOut = false;
			const timeoutPromise = new Promise((_, reject) => {
				setTimeout(() => {
					timedOut = true;
					reject(new Error("play-timeout"));
				}, AUTOPLAY_PLAY_TIMEOUT_MS);
			});

			try {
				await Promise.race([Promise.resolve(playPromise), timeoutPromise]);
			} catch (error) {
				if (timedOut) {
					clickPlayButtonOnce();
					throw error;
				}
				if (error?.name === "NotAllowedError") {
					if (autoplay.mutedByAutoplay) {
						autoplay.mutedBlocked = true;
						throw error;
					}
					setPlayerMuted(true);
					autoplay.mutedByAutoplay = true;
					showAutoplayHint("muted");
					throw error;
				}
				throw error;
			}

			// Some players resolve play() without actually starting.
			if (!isPlaybackActive()) {
				await delay(200);
				if (!isPlaybackActive()) {
					clickPlayButtonOnce();
					throw new Error("playback-did-not-start");
				}
			}
		}

		async function runAutoplay(id, force) {
			if (isUnloading || autoplay.running) return;
			resetAutoplayState(id);
			if (autoplay.started) return;

			await ensureSettingsLoaded();
			if (isUnloading) return;

			if (!force && state.settings?.nextEpisode === false) {
				sendAutoplayAck(id, false, false);
				return;
			}

			autoplay.running = true;
			autoplay.activeId = id;
			const deadline = Date.now() + AUTOPLAY_BUDGET_MS;

			try {
				while (!state.player && Date.now() < deadline && !isUnloading) {
					await delay(200);
				}

				while (Date.now() < deadline && !autoplay.started && !isUnloading) {
					if (isPlaybackActive()) {
						onAutoplayStarted(id);
						return;
					}
					if (autoplay.mutedBlocked) break;

					try {
						await playOrFix();
					} catch (error) {
						// the loop decides whether to retry
					}
					await delay(AUTOPLAY_RETRY_MS);
				}

				if (isUnloading) return;

				if (isPlaybackActive()) {
					onAutoplayStarted(id);
					return;
				}

				sendAutoplayAck(id, false, autoplay.mutedByAutoplay);
				showAutoplayHint("blocked");
			} finally {
				autoplay.running = false;
			}
		}

		function onAutoplayStarted(id) {
			if (autoplay.started || isUnloading) return;
			autoplay.started = true;
			sendAutoplayAck(id, true, autoplay.mutedByAutoplay);

			if (autoplay.mutedByAutoplay) {
				showAutoplayHint("muted");
				armUnmute();
			}
		}

		function sendAutoplayAck(id, started, muted) {
			hideAutoNavStyle();
			if (isUnloading) return;
			try {
				window.top.postMessage({ type: "ANISKIP_AUTOPLAY_ACK", id, started, muted }, "*");
			} catch (e) {}
		}

		function performUnmute() {
			if (autoplay.mutedByAutoplay && isMuted()) {
				setPlayerMuted(false);
				autoplay.mutedByAutoplay = false;
				hideAutoplayHint();
			}
		}

		function armUnmute() {
			if (autoplay.unmuteArmed) return;
			autoplay.unmuteArmed = true;

			const unmute = async () => {
				document.removeEventListener("pointerup", unmute, true);
				document.removeEventListener("keydown", unmute, true);
				await delay(100);
				performUnmute();
				autoplay.unmuteArmed = false;
			};

			document.addEventListener("pointerup", unmute, true);
			document.addEventListener("keydown", unmute, true);
			document.getElementById("aniskip-autoplay-hint")?.addEventListener("click", unmute, { once: true });
		}

		function showAutoplayHint(kind) {
			autoplay.activeHintKind = kind;
			const hint = document.getElementById("aniskip-autoplay-hint");
			if (!hint) return;

			hint.textContent = kind === "muted" ? getMessage("autoplayMutedHint") : getMessage("autoplayBlockedHint");
			hint.classList.toggle("aniskip-autoplay-hint--error", kind === "blocked");
			hint.classList.remove("aniskip-hidden");

			if (kind === "blocked") {
				setTimeout(() => {
					if (autoplay.activeHintKind === "blocked") hideAutoplayHint();
				}, 10000);
			}
		}

		function hideAutoplayHint() {
			autoplay.activeHintKind = null;
			const hint = document.getElementById("aniskip-autoplay-hint");
			if (hint) hint.classList.add("aniskip-hidden");
		}

		window.addEventListener("message", (event) => {
			if (event.data?.type === "ANISKIP_AUTO_PLAY") {
				runAutoplay(String(event.data.id || ""), event.data.force === true);
			}
			if (event.data?.type === "ANISKIP_UNMUTE") {
				performUnmute();
			}
			if (event.data?.type === "ANISKIP_NEXT_EPISODE_AVAILABLE") {
				setNextEpisodeAvailability(event.data.available);
			}
			if (event.data?.type === "ANISKIP_FULLSCREEN_STATE") {
				state.topFullscreen = event.data.fullscreen === true;
				const container = document.getElementById("aniskip-container");
				if (container) {
					container.classList.toggle("aniskip-fullscreen", state.topFullscreen);
				}
				if (state.topFullscreen) {
					scheduleCursorHide();
				} else {
					showCursor();
				}
				updateFullscreenButtonState();
				state.ui.syncWithPlayerControls?.();
			}
			if (event.data?.type === "ANISKIP_FALLBACK_FULLSCREEN") {
				const target = document.querySelector(".jwplayer, .jw-wrapper") || document.documentElement;
				const request = target.requestFullscreen || target.webkitRequestFullscreen;
				if (request) {
					request.call(target).catch(() => {});
				}
			}
		});

		function setTimeFromPlayer(field) {
			if (!state.player) return;
			const inputId = field === "start" ? "#aniskip-submit-start" : "#aniskip-submit-end";
			document.querySelector(inputId).value = formatTime(state.player.getPosition());
		}

		async function submitSkipTime() {
			if (!state.currentMalId || !state.currentEpisode || !state.player) {
				updateStatus(getMessage("statusCannotSubmit"), true);
				return;
			}

			const type = document.querySelector("#aniskip-submit-type").value;
			const startTime = parseTime(document.querySelector("#aniskip-submit-start").value);
			const endTime = parseTime(document.querySelector("#aniskip-submit-end").value);

			if (startTime === null || endTime === null) {
				updateStatus(getMessage("statusInvalidTime"), true);
				return;
			}
			if (startTime >= endTime) {
				updateStatus(getMessage("statusStartBeforeEnd"), true);
				return;
			}

			updateStatus(getMessage("statusSubmitting"));

			try {
				const response = await browser.runtime.sendMessage({
					action: "createSkipTime",
					malId: state.currentMalId,
					episodeNumber: state.currentEpisode,
					data: {
						skipType: type,
						startTime: Math.round(startTime * 1000) / 1000,
						endTime: Math.round(endTime * 1000) / 1000,
						episodeLength: Math.round(state.player.getDuration() * 1000) / 1000,
					},
				});

				if (response.error) updateStatus(getMessage("statusSubmitFailed").replace("$1", response.error), true);
				else {
					updateStatus(getMessage("statusSubmitSuccess"));
					document.querySelector("#aniskip-submit-panel").classList.add("aniskip-hidden");
					await fetchSkipTimes();
				}
			} catch (error) {
				updateStatus(getMessage("statusSubmitError"), true);
			}
		}

		async function refreshSkipTimes() {
			state.skippedSegments.clear();
			state.activeSegmentId = null;
			clearSkipPeek();
			await fetchSkipTimes();
		}

		function formatTime(seconds) {
			const hrs = Math.floor(seconds / 3600);
			const mins = Math.floor((seconds % 3600) / 60);
			const secs = Math.floor(seconds % 60);
			return hrs > 0
				? `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
				: `${mins}:${secs.toString().padStart(2, "0")}`;
		}

		function parseTime(timeStr) {
			if (!timeStr) return null;
			const parts = timeStr.split(":").map((p) => parseFloat(p.trim()));
			if (parts.some(isNaN)) return null;
			if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
			if (parts.length === 2) return parts[0] * 60 + parts[1];
			if (parts.length === 1) return parts[0];
			return null;
		}

		// Initialize
		async function init() {
			if (state.initialized || isUnloading) return;
			state.initialized = true;

			console.log("VOE AniSkip: Initializing...");

			await ensureSettingsLoaded();
			if (isUnloading) return;

			createUI();
			requestNextEpisodeStatus();
			setTimeout(requestNextEpisodeStatus, 1000);
			updateStatus(getMessage("statusWaitingForPlayer"));

			try {
				state.player = await waitForPlayer();
				if (isUnloading) return;
				console.log("VOE AniSkip: Player ready");
				updateStatus(getMessage("statusPlayerFound"));

				// Tell the parent the (possibly fresh) player document is ready so it
				// can (re)deliver a pending autoplay intent.
				try {
					window.top.postMessage({ type: "ANISKIP_PLAYER_READY" }, "*");
				} catch (e) {}

				// Hide the "press play" hint once unmuted playback starts, and hide the
				// "muted" hint once the player is actually unmuted.
				const handlePlayForHint = () => {
					if (!autoplay.mutedByAutoplay || !isMuted()) {
						hideAutoplayHint();
					}
				};
				const handleMuteChange = () => {
					if (autoplay.mutedByAutoplay && !isMuted()) {
						autoplay.mutedByAutoplay = false;
						hideAutoplayHint();
					}
				};
				try {
					state.player.on("play", () => {
						handlePlayForHint();
						scheduleCursorHide();
					});
					state.player.on("pause", showCursor);
					state.player.on("mute", handleMuteChange);
				} catch (e) {}
				getVideoEl()?.addEventListener("play", () => {
					handlePlayForHint();
					scheduleCursorHide();
				});
				getVideoEl()?.addEventListener("pause", showCursor);
				getVideoEl()?.addEventListener("volumechange", handleMuteChange);

				// Route the player's fullscreen button to the parent so fullscreen is
				// anchored in the top document and survives a player src swap.
				setupFullscreenButton();

				let animeInfo = null;
				if (isInIframe()) animeInfo = await getAniWorldInfo();
				if (!animeInfo) animeInfo = parseAnimeInfo();

				if (animeInfo) {
					console.log("VOE AniSkip: Parsed anime info:", animeInfo);
					state.animeInfo = animeInfo;
					state.currentEpisode = animeInfo.episode;
					state.currentSeason = animeInfo.season || 1;
					state.currentVideoId = generateVideoId(animeInfo);

					document.querySelector("#aniskip-episode-num").textContent = animeInfo.episode;
					document.querySelector("#aniskip-season-num").textContent = animeInfo.season || 1;
					document.querySelector("#aniskip-anime-info").classList.remove("aniskip-hidden");

					const cache = await browser.runtime.sendMessage({ action: "getAnimeCache" });
					// Legacy entries (name only) are only trusted for season 1 — for
					// later seasons they may belong to a different MAL entry.
					const cached =
						cache[getMalCacheKey(animeInfo)] ||
						(state.currentSeason === 1 ? cache[animeInfo.animeName.toLowerCase()] : null);

					if (cached) {
						console.log(
							"VOE AniSkip: Cache hit for",
							getMalCacheKey(animeInfo),
							"->",
							cached.malId,
						);
						state.currentMalId = cached.malId;
						document.querySelector("#aniskip-anime-name").textContent = cached.title;
						document.querySelector("#aniskip-mal-id").textContent = cached.malId;
						updateStatus(getMessage("statusUsingCached"));
						await fetchSkipTimes();
					} else {
						console.log("VOE AniSkip: Cache miss for", getMalCacheKey(animeInfo));
						document.querySelector("#aniskip-anime-name").textContent = animeInfo.animeName;
						document.querySelector("#aniskip-search-input").value = animeInfo.animeName;
						updateStatus(getMessage("statusSearching").replace("$1", animeInfo.animeName));

						let searchQuery = animeInfo.animeName;
						if (animeInfo.season && animeInfo.season > 1) searchQuery += " season " + animeInfo.season;

						console.log("VOE AniSkip: MAL search query:", searchQuery);
						const results = await browser.runtime.sendMessage({ action: "searchAnime", query: searchQuery });
						console.log("VOE AniSkip: MAL search results:", results && results.length, "hits");
						if (results && results.length > 0) {
							console.log("VOE AniSkip: Selecting first result:", results[0].mal_id, "-", results[0].title);
							await selectAnime(results[0].mal_id, results[0].title);
						} else {
							console.log("VOE AniSkip: No MAL search results, falling back to manual search");
							updateStatus(getMessage("statusNotFound"));
							document.querySelector("#aniskip-search-panel").classList.remove("aniskip-hidden");
							updatePanelSummary("none");
						}
					}
				} else {
					updateStatus(getMessage("statusCouldNotParse"));
					document.querySelector("#aniskip-search-panel").classList.remove("aniskip-hidden");
					updatePanelSummary("none");
				}

				state.player.on("time", checkSkipSegments);

				// Check if we're near the end of the video to trigger next episode early
				state.player.on("time", () => {
					const duration = state.player.getDuration();
					const position = state.player.getPosition();
					const timeRemaining = duration - position;

					// Ask the parent to warm up the next episode ~2 min before the end.
					if (!prefetchRequested && duration > 0 && timeRemaining < 120) {
						prefetchRequested = true;
						try {
							window.top.postMessage({ type: "ANISKIP_PREFETCH_NEXT" }, "*");
						} catch (e) {}
					}

					// If less than 1 second remaining and we haven't already triggered, go to next episode
					if (duration > 0 && timeRemaining > 0 && timeRemaining < 1 && !markedAsSeen) {
						console.log("VOE AniSkip: Near end of video, skipping to next episode");
						markCurrentEpisodeAsSeen();
					}
				});

				state.player.on("complete", () => {
					console.log("VOE AniSkip: Video ended");
					markCurrentEpisodeAsSeen();
				});

				const video = document.querySelector("video");
				if (video) {
					video.addEventListener("ended", () => {
						console.log("VOE AniSkip: Video ended (native)");
						markCurrentEpisodeAsSeen();
					});
				}

				state.player.on("meta", () => setTimeout(addProgressBarMarkers, 500));
				setTimeout(addProgressBarMarkers, 2000);

				// Restore persisted speed and play state
				loadPersistentSpeed();
			} catch (error) {
				console.error("VOE AniSkip: Failed to initialize:", error);
				updateStatus(getMessage("statusFailedToFind").replace("$1", error.message), true);
			}
		}

		function applySettingsUpdate(newSettings) {
			if (!newSettings) return;
			state.settings = { ...state.settings, ...newSettings };
			console.log("VOE AniSkip: Settings updated", state.settings);
			updateNextEpisodeButtonLabel();
			syncQuickSettingsUI();
			if (state.ui.syncWithPlayerControls) state.ui.syncWithPlayerControls();

			// Update theme class and labels on container
			const container = document.getElementById("aniskip-container");
			if (container) {
				if (state.settings.uiTheme) {
					container.className = `theme-${state.settings.uiTheme}${state.topFullscreen ? " aniskip-fullscreen" : ""}`;
				}
				applyPanelTranslations(container);
				updatePanelSummary();
			}

			if (state.settings.uiTheme) {
				updateSpeedControlTheme(state.settings.uiTheme);
			}

			// Update speed control visibility and control bar mount
			const speedControl = state.ui.speedControl || document.getElementById("aniskip-speed-control");
			if (speedControl) {
				mountSpeedControl();
				if (state.settings.showSpeedControl) {
					speedControl.classList.remove("aniskip-hidden");
				} else {
					speedControl.classList.add("aniskip-hidden");
				}
			}

			// Update skip button visibility
			const skipButton = document.getElementById("aniskip-skip-button");
			if (skipButton) {
				if (
					!state.settings.showButtons ||
					state.settings.nextEpisode === false ||
					state.settings.endingCountdown === false ||
					state.settings.autoSkipEd
				) {
					stopEndingCountdown(false);
				}
				if (!state.settings.showButtons) {
					state.activeSegmentId = null;
					clearSkipPeek();
					skipButton.classList.add("aniskip-hidden");
				} else if (!state.settings.alwaysShowButton && skipButton.dataset.skipType === "manual-90") {
					skipButton.classList.add("aniskip-hidden");
				} else {
					checkSkipSegments();
				}
			}
		}

		browser.runtime.onMessage.addListener((message) => {
			if (message.action === "settingsUpdated") {
				applySettingsUpdate(message.settings);
			}
		});

		window.addEventListener("message", (event) => {
			if (event.data?.type === "ANISKIP_ANIME_INFO") {
				browser.storage.local.set({ aniWorldInfo: { ...event.data.data, timestamp: Date.now() } });
			}
		});

		if (document.readyState === "loading") {
			document.addEventListener("DOMContentLoaded", () => setTimeout(init, startedFromAutoNav ? 0 : 300));
		} else {
			setTimeout(init, startedFromAutoNav ? 0 : 500);
		}
	} // End of runExtension

	waitForVOE(runExtension);
})();
