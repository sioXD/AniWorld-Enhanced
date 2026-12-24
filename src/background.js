// Background script / MV3 service worker for AniWorld Enhanced
// Handles API requests and dynamic content script injection

// Chrome MV3 runs this file as a service worker without manifest.background.scripts,
// so load shared defaults and the `browser` namespace shim here.
if (typeof importScripts === "function") {
	importScripts("defaults.js");
}

const ANISKIP_API = "https://api.aniskip.com/v2";
const ANILIST_API = "https://graphql.anilist.co";

// Track which frames we've injected into
const injectedFrames = new Set();

// Update toolbar icon based on theme (MV3 `action` in Chrome, MV2 `browserAction` in Firefox)
async function updateToolbarIcon(theme) {
	const iconPath = theme === "aniworld" ? "/icons/icon-aniworld.png" : "/icons/icon-classic.png";
	const actionApi = browser.action || browser.browserAction;
	if (!actionApi?.setIcon) return;
	try {
		await actionApi.setIcon({
			path: {
				48: iconPath,
				96: iconPath,
			},
		});
	} catch (error) {
		console.error("Failed to update toolbar icon:", error);
	}
}

// Bump this integer whenever a future release should reset every user's
// settings back to DEFAULT_SETTINGS once. Leave it unchanged between normal
// releases so user preferences are preserved.
const SETTINGS_VERSION = 2;

async function migrateSettings() {
	try {
		const { settingsVersion } = await browser.storage.local.get({ settingsVersion: 0 });
		if (settingsVersion < SETTINGS_VERSION) {
			await browser.storage.local.set({
				...DEFAULT_SETTINGS,
				settingsVersion: SETTINGS_VERSION,
			});
			console.log(
				`VOE AniSkip: Reset settings to defaults (migration v${settingsVersion} -> v${SETTINGS_VERSION})`,
			);
		}
	} catch (error) {
		console.error("VOE AniSkip: Failed to migrate settings:", error);
	}
}

// Initialize icon on startup
async function initToolbarIcon() {
	const settings = await browser.storage.local.get({ uiTheme: DEFAULT_SETTINGS.uiTheme });
	await updateToolbarIcon(settings.uiTheme);
}

// Run migration before initializing the toolbar icon or serving settings
const settingsReady = (async () => {
	await migrateSettings();
	await initToolbarIcon();
})();

browser.runtime.onInstalled.addListener(() => {
	settingsReady.then(() => initToolbarIcon()).catch(() => {});
});

browser.runtime.onStartup.addListener(() => {
	settingsReady.then(() => initToolbarIcon()).catch(() => {});
});

// Generate a unique user ID for this installation
async function getUserId() {
	const result = await browser.storage.local.get("userId");
	if (result.userId) {
		return result.userId;
	}
	const userId = crypto.randomUUID();
	await browser.storage.local.set({ userId });
	return userId;
}

// Search for anime on MyAnimeList via AniList GraphQL API
async function searchAnime(query) {
	console.log("AniSkip background: Searching MAL/AniList for:", query);
	const anilistResults = await searchAniList(query);
	if (anilistResults && anilistResults.length > 0) {
		console.log("AniSkip background: AniList returned", anilistResults.length, "results");
		return anilistResults;
	}
	console.log("AniSkip background: AniList returned nothing, falling back to Kitsu");
	return await searchKitsu(query);
}

async function searchAniList(query) {
	try {
		const response = await fetch(ANILIST_API, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				query: `
          query ($search: String) {
            Page(page: 1, perPage: 10) {
              media(search: $search, type: ANIME) {
                id
                idMal
                title { english romaji }
                format
                episodes
                coverImage { medium }
              }
            }
          }
        `,
				variables: { search: query },
			}),
		});
		console.log("AniSkip background: AniList response status:", response.status);
		if (!response.ok) {
			throw new Error(`AniList API error: ${response.status}`);
		}
		const data = await response.json();
		const results = (data.data?.Page?.media || [])
			.filter((anime) => anime.idMal)
			.map((anime) => ({
				mal_id: anime.idMal,
				title: anime.title?.english || anime.title?.romaji || "",
				type: anime.format,
				episodes: anime.episodes,
				images: { jpg: { small_image_url: anime.coverImage?.medium || "" } },
			}));
		console.log("AniSkip background: AniList returned", results.length, "results");
		return results;
	} catch (error) {
		console.error("Error searching anime on AniList:", error);
		return [];
	}
}

async function searchKitsu(query) {
	try {
		const url = `https://kitsu.io/api/edge/anime?filter%5Btext%5D=${encodeURIComponent(query)}&page%5Blimit%5D=10&include=mappings`;
		const response = await fetch(url, { headers: { Accept: "application/vnd.api+json" } });
		console.log("AniSkip background: Kitsu response status:", response.status);
		if (!response.ok) {
			throw new Error(`Kitsu API error: ${response.status}`);
		}
		const data = await response.json();
		const mappingById = {};
		(data.included || []).forEach((m) => {
			if (m.type === "mappings") mappingById[m.id] = m.attributes;
		});
		const results = (data.data || [])
			.map((anime) => {
				const malMapping = (anime.relationships?.mappings?.data || [])
					.map((ref) => mappingById[ref.id])
					.find((attrs) => attrs && attrs.externalSite === "myanimelist/anime");
				if (!malMapping) return null;
				return {
					mal_id: Number(malMapping.externalId),
					title: anime.attributes?.titles?.en || anime.attributes?.canonicalTitle || "",
					type: anime.attributes?.subtype || "",
					episodes: anime.attributes?.episodeCount,
					images: { jpg: { small_image_url: anime.attributes?.posterImage?.small || "" } },
				};
			})
			.filter(Boolean);
		console.log("AniSkip background: Kitsu returned", results.length, "results with MAL IDs");
		return results;
	} catch (error) {
		console.error("Error searching anime on Kitsu:", error);
		return [];
	}
}

// Get skip times from AniSkip API
async function getSkipTimes(malId, episodeNumber, episodeLength) {
	try {
		const types = ["op", "ed", "mixed-op", "mixed-ed", "recap"].join("&types=");
		const url = `${ANISKIP_API}/skip-times/${malId}/${episodeNumber}?types=${types}&episodeLength=${episodeLength}`;
		const response = await fetch(url);
		if (!response.ok) {
			if (response.status === 404) {
				return { found: false, results: [] };
			}
			throw new Error(`AniSkip API error: ${response.status}`);
		}
		const data = await response.json();
		return data;
	} catch (error) {
		console.error("Error getting skip times:", error);
		return { found: false, results: [], error: error.message };
	}
}

// Submit a new skip time
async function createSkipTime(malId, episodeNumber, data) {
	try {
		const userId = await getUserId();
		const url = `${ANISKIP_API}/skip-times/${malId}/${episodeNumber}`;
		const response = await fetch(url, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				...data,
				submitterId: userId,
				providerName: "voe",
			}),
		});
		if (!response.ok) {
			throw new Error(`AniSkip API error: ${response.status}`);
		}
		return await response.json();
	} catch (error) {
		console.error("Error creating skip time:", error);
		return { error: error.message };
	}
}

// Vote on a skip time
async function voteSkipTime(skipId, voteType) {
	try {
		const url = `${ANISKIP_API}/skip-times/vote/${skipId}`;
		const response = await fetch(url, {
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ voteType }),
		});
		if (!response.ok) {
			throw new Error(`AniSkip API error: ${response.status}`);
		}
		return await response.json();
	} catch (error) {
		console.error("Error voting on skip time:", error);
		return { error: error.message };
	}
}

// Inject content script into a frame
async function injectContentScript(tabId, frameId) {
	const frameKey = `${tabId}-${frameId}`;
	if (injectedFrames.has(frameKey)) {
		return;
	}
	injectedFrames.add(frameKey);

	try {
		if (browser.scripting?.executeScript && browser.scripting?.insertCSS) {
			// Chrome MV3 path
			await browser.scripting.insertCSS({
				target: { tabId, frameIds: [frameId] },
				files: ["src/styles.css"],
			});

			await browser.scripting.executeScript({
				target: { tabId, frameIds: [frameId] },
				files: ["src/defaults.js", "src/content.js"],
			});
		} else {
			// Firefox MV2 path
			await browser.tabs.insertCSS(tabId, {
				frameId: frameId,
				file: "src/styles.css",
			});

			await browser.tabs.executeScript(tabId, {
				frameId: frameId,
				file: "src/defaults.js",
			});

			await browser.tabs.executeScript(tabId, {
				frameId: frameId,
				file: "src/content.js",
			});
		}

		console.log("VOE AniSkip: Injected content script into frame", frameId);
	} catch (error) {
		injectedFrames.delete(frameKey);
		console.error("VOE AniSkip: Failed to inject content script:", error);
	}
}

// Listen for iframe navigations from AniWorld. DOMContentLoaded fires well before
// "completed" (which waits for ads/trackers), so the player gets controlled sooner;
// injectedFrames de-duplicates the second event.
async function handleSubframeNavigation(details) {
	// Only care about subframes (iframes)
	if (details.frameId === 0) return;

	// Skip common non-VOE iframes
	const url = details.url.toLowerCase();
	if (
		url.includes("facebook.com") ||
		url.includes("twitter.com") ||
		url.includes("google.com") ||
		url.includes("youtube.com") ||
		url.includes("ads") ||
		url.includes("analytics") ||
		url.includes("aniworld.to")
	) {
		return;
	}

	// Check if parent is AniWorld
	try {
		const tab = await browser.tabs.get(details.tabId);
		if (!tab.url || !tab.url.includes("aniworld.to")) {
			return;
		}

		console.log("VOE AniSkip: Potential VOE iframe detected:", details.url);

		// Inject content script into the iframe
		// The content script will check if it's actually a VOE player
		await injectContentScript(details.tabId, details.frameId);
	} catch (error) {
		// Tab might have been closed
	}
}

browser.webNavigation.onDOMContentLoaded.addListener(handleSubframeNavigation);
browser.webNavigation.onCompleted.addListener(handleSubframeNavigation);

// Clean up injected frames when tab is closed or navigated
browser.tabs.onRemoved.addListener((tabId) => {
	// Remove all frame entries for this tab
	for (const key of injectedFrames) {
		if (key.startsWith(`${tabId}-`)) {
			injectedFrames.delete(key);
		}
	}
});

browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
	if (changeInfo.status === "loading") {
		// Clear frame entries when tab navigates
		for (const key of injectedFrames) {
			if (key.startsWith(`${tabId}-`)) {
				injectedFrames.delete(key);
			}
		}
	}
});

// An in-page episode switch gives the VOE frame a fresh document in the SAME
// frameId. injectedFrames is only cleared on a full tab reload, so allow a
// re-injection whenever a subframe commits a new document.
browser.webNavigation.onCommitted.addListener(async (details) => {
	if (details.frameId === 0) return;

	try {
		const tab = await browser.tabs.get(details.tabId);
		if (!tab.url || !tab.url.includes("aniworld.to")) return;
	} catch (error) {
		return;
	}

	injectedFrames.delete(`${details.tabId}-${details.frameId}`);
});

// Remove autoplay flags left behind by older versions of the extension.
browser.storage.local.remove(["autoPlayNextFlag", "shouldAutoPlay", "autoPlayTimestamp", "timestamp"]);

// Window state before we switched it to fullscreen, per window id.
// Stored in storage.session when available so it survives MV3 service worker restarts.
const windowPreviousState = new Map();
const WINDOW_STATE_KEY = "aniskipWindowPreviousState";

async function saveWindowPreviousState(windowId, state) {
	windowPreviousState.set(windowId, state);
	try {
		if (browser.storage?.session) {
			const stored = await browser.storage.session.get({ [WINDOW_STATE_KEY]: {} });
			const map = stored[WINDOW_STATE_KEY] || {};
			map[String(windowId)] = state;
			await browser.storage.session.set({ [WINDOW_STATE_KEY]: map });
		}
	} catch (e) {}
}

async function takeWindowPreviousState(windowId) {
	let previous = windowPreviousState.get(windowId);
	windowPreviousState.delete(windowId);
	try {
		if (browser.storage?.session) {
			const stored = await browser.storage.session.get({ [WINDOW_STATE_KEY]: {} });
			const map = stored[WINDOW_STATE_KEY] || {};
			if (!previous && map[String(windowId)]) {
				previous = map[String(windowId)];
			}
			delete map[String(windowId)];
			await browser.storage.session.set({ [WINDOW_STATE_KEY]: map });
		}
	} catch (e) {}
	return previous || "normal";
}

// Message handler
browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
	const handleAsync = async () => {
		switch (message.action) {
			case "searchAnime":
				return await searchAnime(message.query);

			case "resolveRedirectUrl":
				try {
					let currentUrl = message.url;
					for (let hop = 0; hop < 3; hop++) {
						const response = await fetch(currentUrl, { redirect: "follow", credentials: "include" });
						currentUrl = response.url || currentUrl;

						const contentType = response.headers.get("content-type") || "";
						if (!contentType.includes("text/html")) break;

						const html = await response.text();
						const jsMatch =
							/(?:window\.)?location(?:\.href)?\s*=\s*['"](https?:\/\/[^'"]+)['"]/i.exec(html) ||
							/window\.location\.replace\(\s*['"](https?:\/\/[^'"]+)['"]\s*\)/i.exec(html) ||
							/<meta[^>]+http-equiv=['"]?refresh['"]?[^>]+content=['"][^'"]*url=['"]?([^'">\s]+)/i.exec(
								html,
							);
						if (!jsMatch?.[1]) break;

						const nextHop = new URL(jsMatch[1], currentUrl).href;
						if (nextHop === currentUrl) break;
						currentUrl = nextHop;
					}
					return { url: currentUrl };
				} catch (error) {
					return { error: error.message };
				}

			case "getSkipTimes":
				return await getSkipTimes(message.malId, message.episodeNumber, message.episodeLength);

			case "createSkipTime":
				return await createSkipTime(message.malId, message.episodeNumber, message.data);

			case "voteSkipTime":
				return await voteSkipTime(message.skipId, message.voteType);

			case "getSettings":
				await settingsReady;
				return await browser.storage.local.get(DEFAULT_SETTINGS);

			case "saveSettings":
				await settingsReady;
				await browser.storage.local.set(message.settings);
				// Update toolbar icon if theme changed
				if (message.settings.uiTheme) {
					await updateToolbarIcon(message.settings.uiTheme);
				}
				if (message.broadcast) {
					try {
						const tabs = await browser.tabs.query({});
						for (const tab of tabs) {
							if (sender?.tab && tab.id === sender.tab.id) continue;
							browser.tabs.sendMessage(tab.id, { action: "settingsUpdated", settings: message.settings }).catch(() => {});
						}
					} catch (e) {}
				}
				return { success: true };

			case "getAnimeCache":
				const cache = await browser.storage.local.get("animeCache");
				return cache.animeCache || {};

			case "setAnimeCache":
				const existingCache = await browser.storage.local.get("animeCache");
				const updatedCache = { ...(existingCache.animeCache || {}), ...message.cache };
				await browser.storage.local.set({ animeCache: updatedCache });
				return { success: true };

			case "setWindowFullscreen":
				// Browser-window fullscreen needs no user gesture and survives the
				// player frame navigating to the next episode (DOM fullscreen does not).
				// Firefox for Android does not expose `browser.windows`.
				try {
					if (!browser.windows?.get || !browser.windows?.update) {
						return { error: "Windows API unavailable" };
					}
					const windowId = sender.tab?.windowId;
					if (windowId === undefined) return { error: "No window" };
					if (message.fullscreen) {
						const current = await browser.windows.get(windowId);
						if (current.state !== "fullscreen") {
							await saveWindowPreviousState(windowId, current.state);
							await browser.windows.update(windowId, { state: "fullscreen" });
						}
					} else {
						const previous = await takeWindowPreviousState(windowId);
						await browser.windows.update(windowId, { state: previous });
					}
					return { success: true };
				} catch (error) {
					return { error: error.message };
				}

			case "injectIntoFrame":
				// Request from AniWorld script to inject into a specific frame
				if (sender.tab) {
					await injectContentScript(sender.tab.id, message.frameId);
				}
				return { success: true };

			default:
				return { error: "Unknown action" };
		}
	};

	handleAsync()
		.then(sendResponse)
		.catch((error) => sendResponse({ error: error?.message || String(error) }));
	return true; // Keep the message channel open for async response
});

console.log("VOE AniSkip background script loaded");
