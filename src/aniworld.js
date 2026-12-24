// AniWorld Content Script
// Extracts anime info from AniWorld page and communicates with VOE iframe
// Enhanced with persistent language memory

(function () {
	"use strict";

	console.log("VOE AniSkip: AniWorld script loaded");

	// ============================================================
	// Persistent Language Memory
	// ============================================================
	async function saveSelectedLanguage(langKey) {
		try {
			await browser.storage.local.set({ preferredLanguage: langKey });
			console.log("VOE AniSkip: Saved preferred language:", langKey);
		} catch (e) {
			console.error("VOE AniSkip: Error saving language:", e);
		}
	}

	async function loadPreferredLanguage() {
		try {
			const result = await browser.storage.local.get("preferredLanguage");
			return result.preferredLanguage || null;
		} catch (e) {
			return null;
		}
	}

	// Legacy numeric data-lang-key -> new data-track-key mapping so existing
	// users keep their stored language preference across the site redesign.
	const LEGACY_LANG_ID_TO_TRACK = {
		1: "de",
		2: "ja+en",
		3: "ja+de",
	};

	function resolveTrackKey(preferredLang, root = document) {
		if (!preferredLang) return null;
		const key = String(preferredLang).trim();
		if (!key) return null;

		const langBtns = [...root.querySelectorAll("#episode-links .hb-lang-item[data-track-key]")];
		const availableTracks = langBtns.map((btn) => btn.dataset.trackKey).filter(Boolean);
		if (availableTracks.includes(key)) return key;

		const byLangId = [...root.querySelectorAll("#episode-links .link-box[data-language-id]")].find(
			(btn) => btn.dataset.languageId === key,
		);
		if (byLangId?.dataset.trackKey && availableTracks.includes(byLangId.dataset.trackKey)) {
			return byLangId.dataset.trackKey;
		}

		const mapped = LEGACY_LANG_ID_TO_TRACK[key];
		if (mapped && availableTracks.includes(mapped)) return mapped;

		return null;
	}

	function findProviderButton(root, trackKey, requireVoe = false) {
		const allBoxes = [...root.querySelectorAll("#episode-links .link-box[data-play-url]")];
		const boxes = trackKey ? allBoxes.filter((btn) => btn.dataset.trackKey === trackKey) : allBoxes;
		const voeBtn = boxes.find((btn) => /voe/i.test(btn.dataset.providerName || btn.textContent || ""));
		if (voeBtn) return voeBtn;
		return requireVoe ? null : boxes[0] || null;
	}

	function updateHostPickerDisplay(activeBox) {
		if (!activeBox) return;
		const activeTrack = activeBox.dataset.trackKey;

		document.querySelectorAll("#episode-links .hb-lang-item[data-track-key]").forEach((btn) => {
			const isActive = btn.dataset.trackKey === activeTrack;
			btn.classList.toggle("active", isActive);
			btn.setAttribute("aria-pressed", isActive ? "true" : "false");
		});

		document.querySelectorAll("#episode-links .hb-host-li[data-track-key]").forEach((li) => {
			li.hidden = li.dataset.trackKey !== activeTrack;
		});

		document.querySelectorAll("#episode-links .link-box").forEach((btn) => {
			btn.classList.toggle("active", btn === activeBox);
		});

		const hostValue = document.getElementById("hb-host-value");
		if (hostValue && activeBox.dataset.providerName) {
			hostValue.textContent = activeBox.dataset.providerName;
		}

		const metaSuffix = document.getElementById("player-meta-suffix");
		if (metaSuffix) {
			const label = [activeBox.dataset.languageLabel, activeBox.dataset.providerName].filter(Boolean).join(" ");
			if (label) metaSuffix.textContent = label;
		}
	}

	function syncLanguageUI(preferredLang, switchProvider = false) {
		const langBtns = [...document.querySelectorAll("#episode-links .hb-lang-item[data-track-key]")];
		if (langBtns.length === 0) return;

		const currentActiveBtn = langBtns.find((btn) => btn.classList.contains("active"));
		const currentTrack = currentActiveBtn?.dataset.trackKey || langBtns[0]?.dataset.trackKey;
		const resolvedPreferred = resolveTrackKey(preferredLang, document);
		const activeTrack = resolvedPreferred || currentTrack;
		if (!activeTrack) return;

		const targetBox = findProviderButton(document, activeTrack, false);
		if (!targetBox) return;

		const currentActiveBox = document.querySelector("#episode-links .link-box.active");
		const currentHostValue = document.getElementById("hb-host-value")?.textContent?.trim().toLowerCase() || "";
		const targetProviderName = (targetBox.dataset.providerName || "").trim().toLowerCase();
		const alreadySelected =
			currentTrack === activeTrack &&
			(currentActiveBox === targetBox ||
				(!currentActiveBox && currentHostValue && currentHostValue === targetProviderName));

		if (!switchProvider) {
			updateHostPickerDisplay(targetBox);
			return;
		}

		if (!alreadySelected) {
			console.log("VOE AniSkip: Applying preferred language:", activeTrack, targetBox.dataset.providerName || "");
			targetBox.click();
		}
	}

	async function applyPreferredLanguage(switchProvider = true) {
		const preferredLang = await loadPreferredLanguage();
		if (!preferredLang) {
			syncLanguageUI(null, false);
			return;
		}
		syncLanguageUI(preferredLang, switchProvider);
	}

	// Re-bind AniWorld's language and hoster picker handlers after an in-page
	// DOM replacement stripped the original inline script's click listeners.
	function repairEpisodeDomHandlers() {
		document.querySelectorAll("#episode-links .link-box[data-play-url]").forEach((btn) => {
			if (btn.dataset.aniskipBound) return;
			btn.dataset.aniskipBound = "1";
			btn.addEventListener("click", (ev) => {
				ev.preventDefault();
				const playUrl = btn.dataset.playUrl;
				if (!playUrl) return;

				if (btn.dataset.trackKey) {
					saveSelectedLanguage(btn.dataset.trackKey);
				}
				updateHostPickerDisplay(btn);

				const retryOverlay = document.getElementById("player-gate-retry-overlay");
				if (retryOverlay) retryOverlay.classList.add("d-none");

				const iframe = findPlayerIframe();
				if (iframe) {
					ensureIframePermissions(iframe);
					hideAutoplayCurtain();
					iframe.src = playUrl;
					iframe.style.display = "inline-block";
				}
				scheduleWatchedTimer();
			});
		});

		document.querySelectorAll("#episode-links .hb-lang-item[data-track-key]").forEach((btn) => {
			if (btn.dataset.aniskipBound) return;
			btn.dataset.aniskipBound = "1";
			btn.addEventListener("click", async (ev) => {
				ev.preventDefault();
				const trackKey = btn.dataset.trackKey;
				if (!trackKey) return;
				await saveSelectedLanguage(trackKey);
				const targetBox = findProviderButton(document, trackKey, false);
				targetBox?.click();
			});
		});
	}

	// Monitor language changes
	function setupLanguageObserver() {
		document.addEventListener("click", async (e) => {
			const target = e.target.closest("#episode-links .hb-lang-item[data-track-key], #episode-links .link-box[data-track-key]");
			if (target?.dataset.trackKey) {
				await saveSelectedLanguage(target.dataset.trackKey);
			}
		});

		// Apply preferred language on page load after AniWorld's inline picker script binds
		setTimeout(() => applyPreferredLanguage(true), 600);
	}

	// Remove any AniSkip UI elements from the main AniWorld page
	// (they should only appear inside the VOE iframe)
	function removeAniSkipUI() {
		const elements = document.querySelectorAll("#aniskip-container, .aniskip-toggle-btn, .aniskip-button");
		elements.forEach((el) => el.remove());
		return elements.length > 0;
	}

	// Try to remove every second until found
	const removalInterval = setInterval(() => {
		if (removeAniSkipUI()) {
			console.log("VOE AniSkip: Removed UI from AniWorld main page");
			clearInterval(removalInterval);
		}
	}, 1000);

	// Also try immediately
	removeAniSkipUI();

	function isUpcomingEpisodeUrl(url) {
		try {
			const targetPath = new URL(url, window.location.origin).pathname.replace(/\/+$/, "");
			const navLink = [...document.querySelectorAll('nav#episode-nav a[href*="/episode-"]')].find((a) => {
				try {
					return new URL(a.href, window.location.origin).pathname.replace(/\/+$/, "") === targetPath;
				} catch {
					return false;
				}
			});
			return !!navLink?.classList.contains("upcoming");
		} catch {
			return false;
		}
	}

	// Get next episode URL from AniWorld page
	function getNextEpisodeUrl() {
		// Primary: prev/next episode bar directly above the player (already links across seasons)
		const navCurrent = document.querySelector(".episode-nav-current");
		const nextBarLink = navCurrent?.nextElementSibling;
		if (nextBarLink && nextBarLink.tagName === "A" && nextBarLink.getAttribute("href")) {
			const href = nextBarLink.href;
			const currentIsNormalSeason = /\/staffel-[1-9]\d*(?:\/|$)/i.test(window.location.pathname);
			const nextIsMovies = /\/staffel-0(?:\/|$)|\/filme(?:\/|$)/i.test(href);
			if (!(currentIsNormalSeason && nextIsMovies) && !isUpcomingEpisodeUrl(href)) {
				console.log("VOE AniSkip: Found next episode link from bar:", href);
				return { url: href, isNextSeason: false };
			}
		}

		// Fallback: active episode pill in nav#episode-nav
		const activeEpisode = document.querySelector(
			'nav#episode-nav a.is-current[href*="/episode-"], nav#episode-nav a[aria-current="page"][href*="/episode-"]',
		);

		if (activeEpisode) {
			let nextLi = activeEpisode.closest("li")?.nextElementSibling;
			while (nextLi) {
				const nextLink = nextLi.querySelector('a[href*="/episode-"]');
				if (nextLink) {
					if (nextLink.classList.contains("upcoming")) {
						return null;
					}
					console.log("VOE AniSkip: Found next episode link:", nextLink.href);
					return { url: nextLink.href, isNextSeason: false };
				}
				nextLi = nextLi.nextElementSibling;
			}
		}

		// No next episode in current season - check for next season
		const nextSeasonUrl = getNextSeasonFirstEpisodeUrl();
		if (nextSeasonUrl) {
			console.log("VOE AniSkip: Found next season first episode:", nextSeasonUrl);
			return { url: nextSeasonUrl, isNextSeason: true };
		}

		return null;
	}

	// Get the first episode URL of the next season
	function getNextSeasonFirstEpisodeUrl() {
		const activeSeason = document.querySelector(
			'nav#season-nav a.is-current[data-season-pill], nav#season-nav a[aria-current="page"][data-season-pill]',
		);
		if (!activeSeason) return null;

		let nextSeasonLi = activeSeason.closest("li")?.nextElementSibling;
		while (nextSeasonLi) {
			const nextSeasonLink = nextSeasonLi.querySelector('a[data-season-pill], a[href*="/staffel-"]');
			if (nextSeasonLink) {
				// Don't skip from a regular season to movies (staffel-0 / filme)
				if (
					nextSeasonLink.dataset.seasonPill === "0" ||
					/\/staffel-0(?:\/|$)|\/filme(?:\/|$)/i.test(nextSeasonLink.href)
				) {
					nextSeasonLi = nextSeasonLi.nextElementSibling;
					continue;
				}
				return nextSeasonLink.href;
			}
			nextSeasonLi = nextSeasonLi.nextElementSibling;
		}

		return null;
	}

	// Check if there is a next episode available
	function hasNextEpisode() {
		return !!getNextEpisodeUrl();
	}

	function notifyNextEpisodeAvailability(iframe) {
		if (!iframe || !iframe.contentWindow) return;

		try {
			iframe.contentWindow.postMessage(
				{
					type: "ANISKIP_NEXT_EPISODE_AVAILABLE",
					available: hasNextEpisode(),
				},
				"*",
			);
		} catch (error) {
			console.log("VOE AniSkip: Could not send next episode status:", error);
		}
	}

	// Resolve the absolute URL of the next episode. For a next-season jump this
	// fetches the season page to find its first episode.
	async function resolveNextEpisodeUrl(nextInfo) {
		let nextUrl = nextInfo.url;

		if (nextInfo.isNextSeason) {
			try {
				console.log("VOE AniSkip: Fetching next season page:", nextUrl);
				const seasonResponse = await pageFetch(nextUrl, { credentials: "same-origin" });
				const seasonHtml = await seasonResponse.text();
				const seasonDom = new DOMParser().parseFromString(seasonHtml, "text/html");

				const firstEpisodeLink = seasonDom.querySelector('nav#episode-nav a[href*="/episode-"]:not(.upcoming)');
				if (firstEpisodeLink) {
					nextUrl = firstEpisodeLink.getAttribute("href");
					if (!nextUrl.startsWith("http")) {
						nextUrl = window.location.origin + nextUrl;
					}
					console.log("VOE AniSkip: Found first episode of next season:", nextUrl);
				} else {
					console.log("VOE AniSkip: Could not find first episode in next season");
					return null;
				}
			} catch (error) {
				console.error("VOE AniSkip: Error fetching next season:", error);
				return null;
			}
		}

		return nextUrl;
	}

	// ============================================================
	// Autoplay intent + in-page episode switch
	// ============================================================
	const AUTOPLAY_INTENT_KEY = "aniskipAutoplayIntent";
	const AUTOPLAY_INTENT_TTL_MS = 90 * 1000;
	const AUTOPLAY_DELIVERY_TIMEOUT_MS = 20 * 1000;
	const AUTOPLAY_DELIVERY_INTERVAL_MS = 500;

	function makeAutoplayId() {
		try {
			return crypto.randomUUID();
		} catch {
			return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
		}
	}

	function normalizePageUrl(url) {
		try {
			const parsed = new URL(url, window.location.origin);
			const path = parsed.pathname.replace(/\/+$/, "") || "/";
			return `${parsed.origin}${path}${parsed.search}`;
		} catch {
			return null;
		}
	}

	function createAutoplayIntent(targetUrl, force) {
		return {
			id: makeAutoplayId(),
			createdAt: Date.now(),
			targetUrl: normalizePageUrl(targetUrl),
			force: force === true,
		};
	}

	// Persist the intent only for the reload fallback (see hardReloadToEpisode).
	function saveAutoplayIntent(targetUrl, intent) {
		const stored = { ...intent, targetUrl: normalizePageUrl(targetUrl) };
		try {
			sessionStorage.setItem(AUTOPLAY_INTENT_KEY, JSON.stringify(stored));
		} catch (error) {
			console.warn("VOE AniSkip: Could not store autoplay intent", error);
		}
	}

	function takeAutoplayIntent() {
		try {
			const raw = sessionStorage.getItem(AUTOPLAY_INTENT_KEY);
			if (!raw) return null;
			sessionStorage.removeItem(AUTOPLAY_INTENT_KEY);

			const intent = JSON.parse(raw);
			if (!intent?.id || !intent?.targetUrl) return null;
			if (Date.now() - intent.createdAt > AUTOPLAY_INTENT_TTL_MS) return null;
			if (intent.targetUrl !== normalizePageUrl(window.location.href)) return null;

			return intent;
		} catch (error) {
			console.warn("VOE AniSkip: Could not read autoplay intent", error);
			return null;
		}
	}

	// Page regions that must reflect the new episode after an in-page switch.
	// The player wrapper (.player-wrap / #player-iframe) is left alone so the
	// live iframe reference and fullscreen layout survive the switch.
	const EPISODE_DOM_SELECTORS = [
		'nav[aria-label="breadcrumb"]',
		"h1.episode-title",
		"#episode-links",
		"#player-meta",
	];

	// Selectors that appear multiple times (desktop sidebar + mobile modal).
	const EPISODE_MULTI_DOM_SELECTORS = ["nav#season-nav", "nav#episode-nav"];

	function replaceNodeSafely(current, next) {
		if (!current || !next) return;
		current.replaceWith(document.importNode(next, true));
	}

	let observersInitialized = false;
	let lastUrl = window.location.href;

	function ensureIframePermissions(iframe) {
		if (!iframe) return;
		if (iframe.hasAttribute("allowfullscreen")) {
			iframe.removeAttribute("allowfullscreen");
		}
		// Wildcards (*) are required because AniWorld's /r?t=... iframe redirects
		// cross-origin to VOE mirror domains; without '*', Permissions Policy
		// restricts fullscreen & autoplay to aniworld.to only, breaking mobile
		// native fullscreen inside the VOE iframe.
		if (iframe.getAttribute("allow") !== "autoplay *; fullscreen *") {
			iframe.setAttribute("allow", "autoplay *; fullscreen *");
		}
	}

	async function navigateToEpisodeInPage(targetUrl, prefetchedHtml = null) {
		clearTimeout(watchedTimerId);
		watchedTimerId = null;

		let html = prefetchedHtml;
		if (!html) {
			const response = await pageFetch(targetUrl, { credentials: "same-origin" });
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			html = await response.text();
		}
		const nextDom = new DOMParser().parseFromString(html, "text/html");

		for (const selector of EPISODE_DOM_SELECTORS) {
			replaceNodeSafely(document.querySelector(selector), nextDom.querySelector(selector));
		}

		// Update the prev/next bar directly above the player
		const currentNavBar = document.querySelector(".episode-nav-current")?.parentElement;
		const nextNavBar = nextDom.querySelector(".episode-nav-current")?.parentElement;
		replaceNodeSafely(currentNavBar, nextNavBar);

		// Update the episode subtitle & collapsible description above the player
		const currentDesc = document.querySelector('article div[id^="desc-"]');
		const nextDesc = nextDom.querySelector('article div[id^="desc-"]');
		if (currentDesc && nextDesc) {
			replaceNodeSafely(currentDesc.previousElementSibling, nextDesc.previousElementSibling);
			replaceNodeSafely(currentDesc, nextDesc);
		}

		// Update both desktop sidebar and mobile modal season/episode pill lists
		for (const selector of EPISODE_MULTI_DOM_SELECTORS) {
			const currentList = document.querySelectorAll(selector);
			const nextList = nextDom.querySelectorAll(selector);
			const count = Math.min(currentList.length, nextList.length);
			for (let i = 0; i < count; i++) {
				replaceNodeSafely(currentList[i], nextList[i]);
			}
		}

		// Keep CSRF token fresh for /api/episodes/watched
		const currentCsrf = document.querySelector('meta[name="csrf-token"]');
		const nextCsrf = nextDom.querySelector('meta[name="csrf-token"]');
		if (currentCsrf && nextCsrf?.getAttribute("content")) {
			currentCsrf.setAttribute("content", nextCsrf.getAttribute("content"));
		}

		// Ensure the new episode pill is marked current in all episode navs
		try {
			const targetPath = new URL(targetUrl, window.location.origin).pathname.replace(/\/+$/, "");
			document.querySelectorAll("nav#episode-nav").forEach((nav) => {
				let currentLink = nav.querySelector('a.is-current[href*="/episode-"]');
				if (!currentLink) {
					currentLink = [...nav.querySelectorAll('a[href*="/episode-"]')].find((a) => {
						try {
							return new URL(a.href, window.location.origin).pathname.replace(/\/+$/, "") === targetPath;
						} catch {
							return false;
						}
					});
					if (currentLink) {
						currentLink.classList.add("is-current");
						currentLink.setAttribute("aria-current", "page");
					}
				}
			});
		} catch (e) {}

		document.title = nextDom.title;
		history.pushState({}, "", targetUrl);
		lastUrl = window.location.href;

		repairEpisodeDomHandlers();
		await applyPreferredLanguage(false);
		await storeAnimeInfo();
		watchForIframes();
		adaptPlayerLayout();
		scheduleWatchedTimer();

		return nextDom;
	}

	// Find the VOE player link inside a parsed episode document.
	function resolvePlayerUrl(nextDom, preferredLanguage) {
		const resolvedTrack = resolveTrackKey(preferredLanguage, nextDom);
		const targetBtn =
			(resolvedTrack ? findProviderButton(nextDom, resolvedTrack, true) : null) ||
			findProviderButton(nextDom, null, true);

		const rawUrl = targetBtn?.dataset.playUrl || "";
		if (!rawUrl) return null;

		try {
			return new URL(rawUrl, window.location.origin).href;
		} catch {
			return rawUrl;
		}
	}

	// Aniworld player links are /r?t=... (or legacy /redirect/...) URLs. Resolve
	// them to the real VOE URL via the background script so the frame can navigate
	// same-origin (which keeps user activation and allows unmuted playback).
	async function resolveRedirectUrl(url) {
		if (!url) return url;
		if (!/\/redirect\/|\/r\?/.test(url)) return url;

		try {
			const result = await browser.runtime.sendMessage({ action: "resolveRedirectUrl", url });
			return result?.url || url;
		} catch (error) {
			console.warn("VOE AniSkip: Could not resolve provider redirect", error);
			return url;
		}
	}

	function findPlayerIframe() {
		const iframe =
			document.querySelector("#player-iframe") ||
			document.querySelector(".player-wrap iframe") ||
			document.querySelector('iframe[src*="voe"]') ||
			document.querySelector("iframe");
		if (iframe) ensureIframePermissions(iframe);
		return iframe;
	}

	function navigatePlayerFrame(url) {
		const iframe = findPlayerIframe();
		if (!iframe) return false;

		// Delegate autoplay permission to the player frame; without this Firefox
		// refuses unmuted playback on an automatic episode switch.
		ensureIframePermissions(iframe);

		try {
			iframe.contentWindow.postMessage({ type: "ANISKIP_NAVIGATE_TO", url }, "*");
			return true;
		} catch (error) {
			console.warn("VOE AniSkip: Frame self-navigation failed, swapping src", error);
		}

		try {
			iframe.src = url;
			return true;
		} catch (error) {
			return false;
		}
	}

	// Fallback: a full page reload. This loses fullscreen, so it is a last resort.
	async function hardReloadToEpisode(targetUrl, intent) {
		saveAutoplayIntent(targetUrl, intent);

		if (document.fullscreenElement) {
			try {
				await document.exitFullscreen();
			} catch (error) {
				console.warn("VOE AniSkip: exitFullscreen failed", error);
			}
		}

		window.location.href = targetUrl;
	}

	// Collect every plausible player iframe for autoplay delivery.
	function findPlayerIframes() {
		const candidates = new Set();
		const selectors = ["#player-iframe", ".player-wrap iframe", 'iframe[src*="voe"]'];
		selectors.forEach((selector) => {
			document.querySelectorAll(selector).forEach((iframe) => {
				ensureIframePermissions(iframe);
				candidates.add(iframe);
			});
		});
		if (candidates.size === 0) {
			const first = findPlayerIframe();
			if (first) candidates.add(first);
		}
		return [...candidates];
	}

	let topUnmuteCleanup = null;

	function armTopDocumentUnmute() {
		topUnmuteCleanup?.();

		const onInteract = () => {
			topUnmuteCleanup?.();
			findPlayerIframes().forEach((iframe) => {
				try {
					iframe.contentWindow?.postMessage({ type: "ANISKIP_UNMUTE" }, "*");
				} catch (e) {}
			});
		};

		window.addEventListener("pointerup", onInteract, true);
		window.addEventListener("keydown", onInteract, true);

		topUnmuteCleanup = () => {
			window.removeEventListener("pointerup", onInteract, true);
			window.removeEventListener("keydown", onInteract, true);
			topUnmuteCleanup = null;
		};
	}

	// ============================================================
	// Autoplay transition curtain (covers VOE's play button while loading)
	// ============================================================
	let autoplayCurtainTimer = null;

	function ensureAutoplayCurtainStyles() {
		if (document.getElementById("aniskip-curtain-style")) return;
		const style = document.createElement("style");
		style.id = "aniskip-curtain-style";
		style.textContent = `
			#aniskip-autoplay-curtain {
				position: absolute;
				inset: 0;
				z-index: 2147483647;
				display: flex;
				flex-direction: column;
				align-items: center;
				justify-content: center;
				gap: 14px;
				background: radial-gradient(circle at 50% 45%, rgba(20, 32, 42, 0.96), #000 80%);
				color: #e8eef2;
				font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
				opacity: 1;
				transition: opacity 0.22s ease;
				pointer-events: none;
				user-select: none;
			}
			#aniskip-autoplay-curtain.aniskip-curtain--fullscreen {
				position: fixed;
			}
			#aniskip-autoplay-curtain.aniskip-curtain--hiding {
				opacity: 0;
			}
			#aniskip-autoplay-curtain .aniskip-curtain-spinner {
				width: 42px;
				height: 42px;
				border-radius: 50%;
				border: 3px solid rgba(255, 255, 255, 0.14);
				border-top-color: var(--aniskip-curtain-accent, #637cf9);
				animation: aniskipCurtainSpin 0.8s linear infinite;
			}
			#aniskip-autoplay-curtain .aniskip-curtain-label {
				font-size: 14px;
				font-weight: 600;
				letter-spacing: 0.01em;
			}
			#aniskip-autoplay-curtain .aniskip-curtain-sub {
				font-size: 12px;
				color: rgba(232, 238, 242, 0.68);
			}
			@keyframes aniskipCurtainSpin {
				to {
					transform: rotate(360deg);
				}
			}
		`;
		(document.head || document.documentElement).appendChild(style);
	}

	function formatEpisodeLabelFromUrl(url) {
		try {
			const pathname = new URL(url, window.location.origin).pathname;
			const match = pathname.match(/\/staffel-(\d+)\/episode-(\d+)/i);
			if (match) {
				const s = String(parseInt(match[1], 10)).padStart(2, "0");
				const e = String(parseInt(match[2], 10)).padStart(2, "0");
				return `S${s} E${e}`;
			}
		} catch (e) {}
		return "";
	}

	function showAutoplayCurtain(targetUrl) {
		const container = getPlayerContainer();
		if (!container) return;

		ensureAutoplayCurtainStyles();
		clearTimeout(autoplayCurtainTimer);

		let curtain = document.getElementById("aniskip-autoplay-curtain");
		if (!curtain) {
			curtain = document.createElement("div");
			curtain.id = "aniskip-autoplay-curtain";
			curtain.setAttribute("role", "status");
			curtain.setAttribute("aria-live", "polite");

			const spinner = document.createElement("div");
			spinner.className = "aniskip-curtain-spinner";
			const label = document.createElement("div");
			label.className = "aniskip-curtain-label";
			const sub = document.createElement("div");
			sub.className = "aniskip-curtain-sub";

			curtain.append(spinner, label, sub);
			container.appendChild(curtain);
		} else if (curtain.parentElement !== container) {
			container.appendChild(curtain);
		}

		curtain.classList.remove("aniskip-curtain--hiding");
		curtain.classList.toggle("aniskip-curtain--fullscreen", playerFullscreen);

		const epTag = formatEpisodeLabelFromUrl(targetUrl || window.location.href);
		const labelEl = curtain.querySelector(".aniskip-curtain-label");
		const subEl = curtain.querySelector(".aniskip-curtain-sub");
		if (labelEl) labelEl.textContent = "Starting next episode…";
		if (subEl) subEl.textContent = epTag ? `${epTag} · Autoplay` : "Autoplay";

		browser.storage.local
			.get({ language: DEFAULT_SETTINGS.language, uiTheme: DEFAULT_SETTINGS.uiTheme })
			.then(({ language, uiTheme }) => {
				const activeCurtain = document.getElementById("aniskip-autoplay-curtain");
				if (!activeCurtain) return;
				activeCurtain.style.setProperty(
					"--aniskip-curtain-accent",
					uiTheme === "classic" ? "#ff3366" : "#637cf9",
				);
				const lbl = activeCurtain.querySelector(".aniskip-curtain-label");
				if (lbl) {
					lbl.textContent =
						language === "de" ? "Nächste Folge wird gestartet…" : "Starting next episode…";
				}
			})
			.catch(() => {});

		// Safety timeout so the player is never obscured indefinitely
		autoplayCurtainTimer = setTimeout(hideAutoplayCurtain, 18000);
	}

	function hideAutoplayCurtain() {
		clearTimeout(autoplayCurtainTimer);
		autoplayCurtainTimer = null;

		const curtain = document.getElementById("aniskip-autoplay-curtain");
		if (!curtain) return;
		curtain.classList.add("aniskip-curtain--hiding");
		setTimeout(() => {
			if (curtain.classList.contains("aniskip-curtain--hiding")) {
				curtain.remove();
			}
		}, 240);
	}

	// Repeatedly ask the player frame to start playback until it acknowledges.
	function startAutoplayDelivery(intent) {
		let finished = false;
		let intervalId = null;
		let timeoutId = null;
		let observer = null;
		let observerTimer = null;
		const deliveryDeadline = Date.now() + AUTOPLAY_DELIVERY_TIMEOUT_MS;

		const cleanup = () => {
			if (finished) return;
			finished = true;
			clearInterval(intervalId);
			clearTimeout(timeoutId);
			clearTimeout(observerTimer);
			observer?.disconnect();
			window.removeEventListener("message", onMessage);
			hideAutoplayCurtain();
		};

		const deliver = () => {
			if (finished || Date.now() > deliveryDeadline) {
				cleanup();
				return;
			}
			const info = parseAniWorldInfo();
			findPlayerIframes().forEach((iframe) => {
				try {
					if (info) {
						iframe.contentWindow?.postMessage({ type: "ANISKIP_ANIME_INFO", data: info }, "*");
					}
					notifyNextEpisodeAvailability(iframe);
					notifyFullscreenState(iframe);
					iframe.contentWindow?.postMessage(
						{ type: "ANISKIP_AUTO_PLAY", id: intent.id, force: intent.force },
						"*",
					);
				} catch (error) {
					// iframe may be mid-navigation
				}
			});
		};

		const onMessage = (event) => {
			const data = event.data;
			if (data?.type === "ANISKIP_PLAYER_READY") {
				deliver();
				return;
			}
			if (!data || data.id !== intent.id) return;
			if (data.type === "ANISKIP_AUTOPLAY_ACK") {
				console.log("VOE AniSkip: Autoplay ACK", data.started, data.muted);
				if (data.started && data.muted) {
					armTopDocumentUnmute();
				}
				cleanup();
			}
		};

		window.addEventListener("message", onMessage);

		observer = new MutationObserver(() => {
			clearTimeout(observerTimer);
			observerTimer = setTimeout(deliver, 100);
		});
		observer.observe(document.body, { childList: true, subtree: true });

		deliver();
		intervalId = setInterval(deliver, AUTOPLAY_DELIVERY_INTERVAL_MS);
		timeoutId = setTimeout(cleanup, AUTOPLAY_DELIVERY_TIMEOUT_MS);
	}

	// After an in-page switch the OLD player document is still briefly alive, so
	// wait for the new document's ANISKIP_PLAYER_READY before delivering.
	let pendingAutoplay = null;
	const PLAYER_READY_TIMEOUT_MS = 15 * 1000;

	function armAutoplayAfterReady(intent) {
		pendingAutoplay = { intent, started: false };

		setTimeout(() => {
			if (pendingAutoplay?.intent.id !== intent.id || pendingAutoplay.started) return;
			pendingAutoplay = null;
			console.warn("VOE AniSkip: Player never became ready, reloading");
			hardReloadToEpisode(intent.targetUrl, intent);
		}, PLAYER_READY_TIMEOUT_MS);
	}

	function handlePlayerReady(sourceWindow) {
		if (playerFullscreen) {
			adaptPlayerLayout();
			lockLandscapeIfMobile();
		}
		if (sourceWindow) {
			try {
				const info = parseAniWorldInfo();
				if (info) {
					sourceWindow.postMessage({ type: "ANISKIP_ANIME_INFO", data: info }, "*");
				}
				sourceWindow.postMessage(
					{ type: "ANISKIP_NEXT_EPISODE_AVAILABLE", available: hasNextEpisode() },
					"*",
				);
				sourceWindow.postMessage(
					{ type: "ANISKIP_FULLSCREEN_STATE", fullscreen: playerFullscreen },
					"*",
				);
			} catch (e) {}
		}

		if (!pendingAutoplay || pendingAutoplay.started) return;
		const { intent } = pendingAutoplay;
		pendingAutoplay.started = true;
		pendingAutoplay = null;
		startAutoplayDelivery(intent);
	}

	// Warm up the next episode while the current one is still playing: page HTML
	// plus the resolved VOE URL are the slow network steps of an episode switch.
	const PREFETCH_MAX_AGE_MS = 10 * 60 * 1000;
	let episodePrefetch = null;

	function prefetchNextEpisode() {
		const nextInfo = getNextEpisodeUrl();
		if (!nextInfo || episodePrefetch?.url === nextInfo.url) return;

		const promise = (async () => {
			const targetUrl = await resolveNextEpisodeUrl(nextInfo);
			if (!targetUrl) return null;
			const response = await pageFetch(targetUrl, { credentials: "same-origin" });
			if (!response.ok) return null;
			const html = await response.text();
			const dom = new DOMParser().parseFromString(html, "text/html");
			const preferredLanguage = await loadPreferredLanguage();
			const playerUrl = await resolveRedirectUrl(resolvePlayerUrl(dom, preferredLanguage));
			return { targetUrl, html, playerUrl, fetchedAt: Date.now() };
		})().catch((error) => {
			console.warn("VOE AniSkip: Prefetch failed", error);
			return null;
		});

		episodePrefetch = { url: nextInfo.url, promise };
	}

	// Navigate to next episode
	async function goToNextEpisode(force = false) {
		// Manual navigation is independent of automatic next-episode navigation.
		const { nextEpisode } = await browser.storage.local.get({ nextEpisode: DEFAULT_SETTINGS.nextEpisode });
		if (!force && nextEpisode === false) {
			console.log("VOE AniSkip: Next episode disabled, not navigating");
			return;
		}

		const nextInfo = getNextEpisodeUrl();
		if (!nextInfo) {
			console.log("VOE AniSkip: No next episode or season found");
			return;
		}

		let prefetched = null;
		if (episodePrefetch?.url === nextInfo.url) {
			prefetched = await episodePrefetch.promise;
			if (prefetched && Date.now() - prefetched.fetchedAt > PREFETCH_MAX_AGE_MS) prefetched = null;
		}
		episodePrefetch = null;

		const targetUrl = prefetched?.targetUrl || (await resolveNextEpisodeUrl(nextInfo));
		if (!targetUrl) return;

		const intent = createAutoplayIntent(targetUrl, force);

		console.log("VOE AniSkip: Going to next episode:", targetUrl, prefetched ? "(prefetched)" : "");
		showAutoplayCurtain(targetUrl);

		// Try the in-page navigation first: it keeps fullscreen and the tab's user
		// activation alive, which is what lets the next episode start (with sound).
		let nextDom;
		try {
			nextDom = await navigateToEpisodeInPage(targetUrl, prefetched?.html);
		} catch (error) {
			console.error("VOE AniSkip: In-page navigation failed, reloading", error);
			await hardReloadToEpisode(targetUrl, intent);
			return;
		}

		let playerUrl = prefetched?.playerUrl;
		if (!playerUrl) {
			const preferredLanguage = await loadPreferredLanguage();
			const rawPlayerUrl = resolvePlayerUrl(nextDom, preferredLanguage);
			playerUrl = await resolveRedirectUrl(rawPlayerUrl);
		}

		// Arm before navigating the frame so an immediate READY cannot be missed.
		armAutoplayAfterReady(intent);

		if (!playerUrl || !navigatePlayerFrame(playerUrl)) {
			pendingAutoplay = null;
			console.warn("VOE AniSkip: Could not resolve/navigate player, reloading");
			await hardReloadToEpisode(targetUrl, intent);
			return;
		}
	}

	// Track if we're already navigating to prevent duplicates
	let isNavigating = false;

	// Listen for messages from the VOE iframe
	window.addEventListener("message", (event) => {
		if (event.data && event.data.type === "ANISKIP_NEXT_EPISODE") {
			console.log("VOE AniSkip: Received next episode request from iframe");
			if (!isNavigating) {
				isNavigating = true;
				goToNextEpisode(event.data.force === true).finally(() => {
					setTimeout(() => {
						isNavigating = false;
					}, 2000);
				});
			}
		}

		if (event.data && event.data.type === "ANISKIP_REQUEST_NEXT_EPISODE_STATUS") {
			const status = {
				type: "ANISKIP_NEXT_EPISODE_AVAILABLE",
				available: hasNextEpisode(),
			};
			if (event.source) {
				event.source.postMessage(status, "*");
			}
		}

		if (event.data && event.data.type === "ANISKIP_REQUEST_FULLSCREEN") {
			console.log("VOE AniSkip: Received fullscreen request from iframe");
			enterFullscreen(event.source);
		}

		if (event.data?.type === "ANISKIP_PREFETCH_NEXT") prefetchNextEpisode();

		if (event.data?.type === "ANISKIP_PLAYER_READY") handlePlayerReady(event.source);

		if (event.data?.type === "ANISKIP_AUTOPLAY_ACK") {
			console.log("VOE AniSkip: Autoplay ACK", event.data.started, event.data.muted);
			hideAutoplayCurtain();
			if (event.data.started && event.data.muted) {
				armTopDocumentUnmute();
			}
		}

		if (event.data && event.data.type === "ANISKIP_MARK_SEEN") {
			console.log("VOE AniSkip: Received mark as seen request from iframe");
			markCurrentEpisodeAsSeen();
			if (!isNavigating) {
				isNavigating = true;
				goToNextEpisode().finally(() => {
					setTimeout(() => {
						isNavigating = false;
					}, 2000);
				});
			}
		}
	});

	// In Firefox MV2 content scripts, `content.fetch` runs with the page's own
	// principal and first-party cookie jar (important under Total Cookie Protection).
	function pageFetch(input, init) {
		if (typeof content !== "undefined" && typeof content.fetch === "function") {
			return content.fetch(input, init);
		}
		return fetch(input, init);
	}

	// Mirrors AniWorld's native 2-minute watched timer after an in-page episode
	// switch (where main.min.js's click handler is never re-triggered).
	const WATCHED_DELAY_MS = 2 * 60 * 1000;
	let watchedTimerId = null;
	const reportedSeenEpisodeIds = new Set();

	function getEpisodeMeta() {
		const meta = document.getElementById("player-meta");
		if (!meta) return null;
		const episodeId = Number(meta.dataset.episodeId || 0);
		if (!episodeId) return null;
		return {
			seriesId: Number(meta.dataset.seriesId || 0),
			seasonNo: Number(meta.dataset.seasonNo || 0),
			episodeNo: Number(meta.dataset.episodeNo || 0),
			episodeId,
		};
	}

	async function reportEpisodeSeen(meta) {
		if (!meta?.episodeId || reportedSeenEpisodeIds.has(meta.episodeId)) return;
		const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute("content") || "";
		if (!csrf) return;

		reportedSeenEpisodeIds.add(meta.episodeId);

		try {
			const res = await pageFetch("/api/episodes/watched", {
				method: "POST",
				body: JSON.stringify({
					series_id: meta.seriesId,
					season_no: meta.seasonNo,
					episode_no: meta.episodeNo,
					episode_id: meta.episodeId,
					seen: true,
				}),
				headers: {
					"Content-Type": "application/json",
					"X-CSRF-TOKEN": csrf,
					"X-Requested-With": "XMLHttpRequest",
				},
				credentials: "same-origin",
			});
			console.log("VOE AniSkip: /api/episodes/watched", meta.episodeId, "status:", res.status);
		} catch (error) {
			reportedSeenEpisodeIds.delete(meta.episodeId);
			console.warn("VOE AniSkip: /api/episodes/watched failed", meta.episodeId, error);
		}
	}

	function scheduleWatchedTimer() {
		clearTimeout(watchedTimerId);
		watchedTimerId = null;
		const meta = getEpisodeMeta();
		if (!meta || reportedSeenEpisodeIds.has(meta.episodeId)) return;

		watchedTimerId = setTimeout(() => {
			watchedTimerId = null;
			if (getEpisodeMeta()?.episodeId === meta.episodeId) {
				reportEpisodeSeen(meta);
			}
		}, WATCHED_DELAY_MS);
	}

	// Notify AniWorld backend that the current episode was watched (only active when logged in)
	function markCurrentEpisodeAsSeen() {
		clearTimeout(watchedTimerId);
		watchedTimerId = null;
		const meta = getEpisodeMeta();
		if (meta) {
			return reportEpisodeSeen(meta);
		}
		return Promise.resolve();
	}

	// Prefer real DOM fullscreen on the outer player wrapper (.player-wrap) so
	// both Firefox and Zen Browser hide all browser chrome (sidebar + topbar),
	// while surviving in-page episode switches because the top document and
	// wrapper stay mounted. Fall back to window fullscreen only if DOM
	// fullscreen is rejected (e.g. without a user gesture after a hard reload).
	const FULLSCREEN_FLAG_KEY = "aniskipPlayerFullscreen";
	let playerFullscreen = false;
	let fullscreenMode = null; // "dom" | "window" | null
	let fullscreenEnteredAt = 0;
	try {
		playerFullscreen = sessionStorage.getItem(FULLSCREEN_FLAG_KEY) === "1";
	} catch (e) {}

	function getPlayerContainer() {
		return document.querySelector(".player-wrap") || findPlayerIframe()?.parentElement || null;
	}

	let topCursorTimer = null;
	function ensureTopCursorStyle() {
		if (document.getElementById("aniskip-top-cursor-style")) return;
		const style = document.createElement("style");
		style.id = "aniskip-top-cursor-style";
		style.textContent = `
			html.aniskip-cursor-hidden,
			html.aniskip-cursor-hidden *,
			html.aniskip-cursor-hidden iframe {
				cursor: none !important;
			}
		`;
		(document.head || document.documentElement).appendChild(style);
	}

	let lastTopPointerX = null;
	let lastTopPointerY = null;
	function handleTopPointerMove(e) {
		const hasCoords = typeof e.clientX === "number" && typeof e.clientY === "number";
		const moved =
			(e.movementX && e.movementX !== 0) ||
			(e.movementY && e.movementY !== 0) ||
			(hasCoords && lastTopPointerX !== null && (e.clientX !== lastTopPointerX || e.clientY !== lastTopPointerY));
		if (hasCoords) {
			lastTopPointerX = e.clientX;
			lastTopPointerY = e.clientY;
		}
		if (!moved) return;
		resetTopCursor();
	}

	function resetTopCursor() {
		ensureTopCursorStyle();
		document.documentElement.classList.remove("aniskip-cursor-hidden");
		clearTimeout(topCursorTimer);
		if (playerFullscreen) {
			topCursorTimer = setTimeout(() => {
				document.documentElement.classList.add("aniskip-cursor-hidden");
			}, 2000);
		}
	}

	window.addEventListener("mousemove", handleTopPointerMove, true);
	window.addEventListener("mousedown", resetTopCursor, true);
	window.addEventListener("pointermove", handleTopPointerMove, true);

	function enterWindowFullscreenFallback() {
		fullscreenMode = "window";
		browser.runtime.sendMessage({ action: "setWindowFullscreen", fullscreen: true }).catch(() => {});
		adaptPlayerLayout();
	}

	function isMobileTouchDevice() {
		try {
			return window.matchMedia("(pointer: coarse)").matches && !window.matchMedia("(pointer: fine)").matches;
		} catch (e) {
			return false;
		}
	}

	function lockLandscapeIfMobile() {
		if (!isMobileTouchDevice() || !playerFullscreen || !document.fullscreenElement) return;
		try {
			const result = screen.orientation?.lock?.("landscape");
			if (result && typeof result.catch === "function") {
				result.catch(() => {});
			}
		} catch (e) {}
	}

	function unlockOrientationIfMobile() {
		if (!isMobileTouchDevice()) return;
		try {
			screen.orientation?.unlock?.();
		} catch (e) {}
	}

	function setPlayerFullscreen(on, sourceWindow = null) {
		const prevMode = fullscreenMode;
		playerFullscreen = on;
		try {
			if (on) {
				sessionStorage.setItem(FULLSCREEN_FLAG_KEY, "1");
			} else {
				sessionStorage.removeItem(FULLSCREEN_FLAG_KEY);
			}
		} catch (e) {}

		if (on) {
			fullscreenEnteredAt = Date.now();
			resetTopCursor();

			const target = getPlayerContainer() || document.documentElement;
			if (target && typeof target.requestFullscreen === "function") {
				fullscreenMode = "dom";
				adaptPlayerLayout();
				Promise.resolve(target.requestFullscreen())
					.then(() => {
						if (!playerFullscreen || fullscreenMode !== "dom") return;
						lockLandscapeIfMobile();
					})
					.catch((error) => {
						if (!playerFullscreen || fullscreenMode !== "dom") return;
						if (isMobileTouchDevice()) {
							playerFullscreen = false;
							fullscreenMode = null;
							try {
								sessionStorage.removeItem(FULLSCREEN_FLAG_KEY);
							} catch (e) {}
							adaptPlayerLayout();
							const fallbackTarget = sourceWindow || findPlayerIframe()?.contentWindow;
							try {
								fallbackTarget?.postMessage({ type: "ANISKIP_FALLBACK_FULLSCREEN" }, "*");
							} catch (e) {}
							return;
						}
						console.warn("VOE AniSkip: DOM fullscreen rejected, falling back to window fullscreen", error);
						enterWindowFullscreenFallback();
					});
			} else {
				enterWindowFullscreenFallback();
			}
		} else {
			fullscreenMode = null;
			document.documentElement.classList.remove("aniskip-cursor-hidden");
			clearTimeout(topCursorTimer);
			unlockOrientationIfMobile();

			if (document.fullscreenElement) {
				document.exitFullscreen().catch(() => {});
			}
			if (prevMode === "window") {
				browser.runtime.sendMessage({ action: "setWindowFullscreen", fullscreen: false }).catch(() => {});
			}
			adaptPlayerLayout();
		}
	}

	function enterFullscreen(sourceWindow = null) {
		setPlayerFullscreen(!playerFullscreen, sourceWindow);
	}

	// Leaving window fullscreen from outside (F11) must drop the layout too.
	let fullscreenResizeTimer = null;
	window.addEventListener("resize", () => {
		if (!playerFullscreen || fullscreenMode !== "window") return;
		clearTimeout(fullscreenResizeTimer);
		fullscreenResizeTimer = setTimeout(() => {
			if (!playerFullscreen || fullscreenMode !== "window" || Date.now() - fullscreenEnteredAt < 2000) return;
			if (!window.fullScreen && window.innerHeight < screen.height * 0.9) {
				playerFullscreen = false;
				fullscreenMode = null;
				try {
					sessionStorage.removeItem(FULLSCREEN_FLAG_KEY);
				} catch (e) {}
				adaptPlayerLayout();
			}
		}, 600);
	});

	window.addEventListener(
		"keydown",
		(event) => {
			if (event.key === "Escape" && playerFullscreen) setPlayerFullscreen(false);
		},
		true,
	);

	function notifyFullscreenState(iframe) {
		if (!iframe?.contentWindow) return;
		try {
			iframe.contentWindow.postMessage(
				{
					type: "ANISKIP_FULLSCREEN_STATE",
					fullscreen: playerFullscreen,
				},
				"*",
			);
		} catch (e) {}
	}

	function saveInlineStyle(el) {
		if (!el || el.dataset.aniskipPrevStyle !== undefined) return;
		el.dataset.aniskipPrevStyle = el.getAttribute("style") ?? "";
	}

	function restoreInlineStyle(el) {
		if (!el || el.dataset.aniskipPrevStyle === undefined) return;
		const prev = el.dataset.aniskipPrevStyle;
		delete el.dataset.aniskipPrevStyle;
		if (prev) {
			el.setAttribute("style", prev);
		} else {
			el.removeAttribute("style");
		}
	}

	// Stretch the player to fill the screen while the top document is fullscreen.
	function adaptPlayerLayout() {
		const container = getPlayerContainer();
		const iframe = findPlayerIframe();

		if (playerFullscreen) {
			saveInlineStyle(document.body);
			document.body.style.overflow = "hidden";
			if (container) {
				saveInlineStyle(container);
				container.style.cssText =
					"display:block !important;position:fixed !important;inset:0 !important;" +
					"z-index:2147483647 !important;width:100vw !important;height:100vh !important;height:100dvh !important;" +
					"padding:0 !important;margin:0 !important;overflow:hidden !important;background:#000 !important;";
			}
			if (iframe) {
				saveInlineStyle(iframe);
				iframe.style.cssText =
					"display:block !important;position:fixed !important;inset:0 !important;" +
					"width:100vw !important;height:100vh !important;height:100dvh !important;min-width:100vw !important;min-height:100vh !important;min-height:100dvh !important;" +
					"max-width:100vw !important;max-height:100vh !important;max-height:100dvh !important;border:0 !important;margin:0 !important;padding:0 !important;" +
					"z-index:2147483647 !important;";
			}
		} else {
			restoreInlineStyle(document.body);
			restoreInlineStyle(container);
			restoreInlineStyle(iframe);
		}

		const curtain = document.getElementById("aniskip-autoplay-curtain");
		if (curtain) {
			curtain.classList.toggle("aniskip-curtain--fullscreen", playerFullscreen);
		}

		if (playerFullscreen) {
			lockLandscapeIfMobile();
		}

		findPlayerIframes().forEach(notifyFullscreenState);
	}

	document.addEventListener("fullscreenchange", () => {
		if (playerFullscreen && fullscreenMode === "dom" && !document.fullscreenElement) {
			setPlayerFullscreen(false);
			return;
		}
		adaptPlayerLayout();
	});

	// Check if we should auto-play after a fallback reload.
	function checkAutoPlay() {
		if (playerFullscreen) {
			if (!document.fullscreenElement) {
				enterWindowFullscreenFallback();
			} else {
				fullscreenMode = "dom";
				adaptPlayerLayout();
			}
			resetTopCursor();
		}
		const intent = takeAutoplayIntent();
		if (!intent) return;
		console.log("VOE AniSkip: Resuming autoplay after reload");
		showAutoplayCurtain(window.location.href);
		startAutoplayDelivery(intent);
	}

	// Parse anime info from AniWorld page
	function parseAniWorldInfo() {
		let animeName = null;
		let season = null;
		let episode = null;

		// 1. Breadcrumbs: Startseite > Animes > <Anime Name> > Staffel X (or Filme) > Episode Y
		const showCrumb = document.querySelector('nav[aria-label="breadcrumb"] li.show-name a, ol.breadcrumb li.show-name a');
		if (showCrumb) {
			animeName = showCrumb.textContent.trim() || null;
		}

		const breadcrumbs = document.querySelectorAll('nav[aria-label="breadcrumb"] li.breadcrumb-item, ol.breadcrumb li.breadcrumb-item');
		breadcrumbs.forEach((li, index) => {
			const text = li.textContent.trim();
			const link = li.querySelector("a");
			const href = link?.getAttribute("href") || "";

			if (!animeName && index === 2 && link) {
				animeName = link.textContent.trim() || null;
			}

			if (season === null) {
				const seasonMatch = text.match(/staffel\s*(\d+)/i);
				if (seasonMatch) {
					season = parseInt(seasonMatch[1], 10);
				} else if (/^filme$/i.test(text) || /\/staffel-0(?:\/|$)/i.test(href)) {
					season = 0;
				}
			}

			if (episode === null) {
				const epMatch = text.match(/(?:episode|film)\s*(\d+)/i);
				if (epMatch) {
					episode = parseInt(epMatch[1], 10);
				}
			}
		});

		// 2. Episode heading context: "Jujutsu Kaisen · Staffel 1 · Episode 1"
		if (!animeName || season === null || episode === null) {
			const contextText = document.querySelector("h1.episode-title .episode-title__context")?.textContent?.trim();
			if (contextText) {
				const match = contextText.match(/^(.+?)\s*·\s*(?:Staffel\s*(\d+)|(Filme))\s*·\s*(?:Episode|Film)\s*(\d+)/i);
				if (match) {
					animeName = animeName || match[1].trim();
					if (season === null) season = match[2] ? parseInt(match[2], 10) : 0;
					if (episode === null) episode = parseInt(match[4], 10);
				}
			}
		}

		// 3. Page title & og:title: "Jujutsu Kaisen S01E01 | AniWorld"
		if (!animeName || season === null || episode === null) {
			const titles = [
				document.title,
				document.querySelector('meta[property="og:title"]')?.getAttribute("content") || "",
			];
			for (const rawTitle of titles) {
				const match = rawTitle.match(/^(.+?)\s+S(\d+)E(\d+)(?:\s*\||$)/i);
				if (match) {
					animeName = animeName || match[1].trim();
					if (season === null) season = parseInt(match[2], 10);
					if (episode === null) episode = parseInt(match[3], 10);
					break;
				}
			}
		}

		// 4. URL path & series info card fallback: /anime/<slug>/staffel-X/episode-Y
		if (season === null || episode === null) {
			const urlMatch = window.location.pathname.match(/\/staffel-(\d+)\/episode-(\d+)/i);
			if (urlMatch) {
				if (season === null) season = parseInt(urlMatch[1], 10);
				if (episode === null) episode = parseInt(urlMatch[2], 10);
			}
		}

		if (!animeName) {
			const seriesLink = document.querySelector(".series-info-card__title a");
			if (seriesLink) {
				animeName = seriesLink.textContent.trim() || null;
			}
		}

		if (animeName && episode !== null) {
			const resolvedSeason = season === null ? 1 : season;
			console.log("VOE AniSkip: AniWorld parsed -", { animeName, season: resolvedSeason, episode });
			return { animeName, season: resolvedSeason, episode, source: "aniworld" };
		}

		console.log("VOE AniSkip: Could not parse AniWorld info");
		return null;
	}

	// Store the anime info for the iframe to access
	async function storeAnimeInfo() {
		const info = parseAniWorldInfo();
		if (info) {
			try {
				await browser.storage.local.set({
					aniWorldInfo: {
						...info,
						url: window.location.href,
						timestamp: Date.now(),
					},
				});
				console.log("VOE AniSkip: Stored AniWorld info", info);

				// Also try to send message to any existing VOE iframes
				notifyIframes(info);
			} catch (e) {
				console.error("VOE AniSkip: Failed to store info", e);
			}
		} else {
			notifyIframes(null);
		}
	}

	// Try to communicate with VOE iframes via postMessage
	function notifyIframes(info) {
		const iframes = document.querySelectorAll("iframe");
		iframes.forEach((iframe) => {
			ensureIframePermissions(iframe);
			try {
				if (info) {
					iframe.contentWindow.postMessage(
						{
							type: "ANISKIP_ANIME_INFO",
							data: info,
						},
						"*",
					);
					console.log("VOE AniSkip: Sent info to iframe");
				}
				notifyNextEpisodeAvailability(iframe);
				notifyFullscreenState(iframe);
			} catch (e) {
				// Cross-origin, can't access directly
			}
		});
	}

	// Watch for new iframes being added (VOE player loads dynamically)
	function watchForIframes() {
		if (observersInitialized) return;
		observersInitialized = true;

		findPlayerIframes();

		const observer = new MutationObserver((mutations) => {
			mutations.forEach((mutation) => {
				mutation.addedNodes.forEach((node) => {
					if (node.nodeName === "IFRAME") {
						console.log("VOE AniSkip: New iframe detected");
						ensureIframePermissions(node);
						setTimeout(() => {
							const info = parseAniWorldInfo();
							if (info) {
								try {
									node.contentWindow.postMessage(
										{
											type: "ANISKIP_ANIME_INFO",
											data: info,
										},
										"*",
									);
								} catch (e) {}
							}
							notifyNextEpisodeAvailability(node);
							notifyFullscreenState(node);
						}, 1000);
					}
				});
			});
		});

		observer.observe(document.body, { childList: true, subtree: true });
	}

	// Run when page is ready
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", () => {
			storeAnimeInfo();
			watchForIframes();
			checkAutoPlay();
			setupLanguageObserver();
		});
	} else {
		storeAnimeInfo();
		watchForIframes();
		checkAutoPlay();
		setupLanguageObserver();
	}

	// Also update when URL changes (for SPA navigation)
	setInterval(() => {
		if (window.location.href !== lastUrl) {
			lastUrl = window.location.href;
			setTimeout(storeAnimeInfo, 500);
		}
	}, 1000);

	// Back/forward after an in-page switch: the simplest correct behaviour is a
	// full reload so the parsed state matches the restored URL.
	window.addEventListener("popstate", () => window.location.reload());
})();
