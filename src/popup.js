// Popup script for AniWorld Enhanced settings

// Translations object
const translations = {
	en: {
		settingsTitle: "AniWorld Enhanced Settings",
		tagline: "Skip Intros & Outros",
		tabGeneral: "General",
		tabStyles: "Styles",
		tabAdvanced: "Advanced",
		sectionAppearance: "Appearance",
		labelLanguage: "Language",
		descLanguage: "Choose your preferred language",
		langEnglish: "English",
		langGerman: "German",
		labelUiTheme: "UI Theme",
		descUiTheme: "Choose your preferred style",
		themeAniworld: "AniWorld",
		themeClassic: "Classic",
		sectionAutoSkip: "Auto Skip",
		labelSkipOpening: "Skip Opening",
		descSkipOpening: "Auto-skip anime intros",
		labelSkipEnding: "Skip Ending",
		descSkipEnding: "Auto-skip anime outros",
		labelSkipRecap: "Skip Recap",
		descSkipRecap: "Auto-skip recap segments",
		sectionDisplay: "Display",
		labelShowButtons: "Show Skip Buttons",
		descShowButtons: "Display manual skip buttons",
		labelAlwaysShowButton: "Always Show Skip Button",
		descAlwaysShowButton: "Show manual skip when no OP/ED is playing",
		labelShowSpeedControl: "Show Speed Control",
		descShowSpeedControl: "Show speed adjustment buttons",
		labelPersistentSpeed: "Persistent Speed",
		descPersistentSpeed: "Remember speed across episodes",
		labelSkipOffset: "OP/ED Skip Offset",
		descSkipOffset: "Seconds added after OP/ED/Recap skips",
		labelManualSkipDuration: "Manual Skip Duration",
		descManualSkipDuration: "Seconds to jump when no OP/ED is active",
		sectionPlayback: "Playback",
		labelNextEpisode: "Next Episode & Autoplay",
		descNextEpisode: "Go to the next episode and start playback without leaving fullscreen",
		labelEndingCountdown: "Ending Countdown",
		descEndingCountdown: "Count down 10s when the ending starts, then play the next episode",
		labelShowNextEpisodeButton: "Next Episode Button",
		descShowNextEpisodeButton: "Show a button in the player to jump to the next episode",
		sectionColors: "Progress Bar Colors",
		labelOpeningMarker: "Opening Marker",
		descOpeningMarker: "Intro segment color",
		labelEndingMarker: "Ending Marker",
		descEndingMarker: "Outro segment color",
		labelRecapMarker: "Recap Marker",
		descRecapMarker: "Recap segment color",
		labelMarkerOpacity: "Marker Opacity",
		descMarkerOpacity: "Transparency (0.1 - 1.0)",
		sectionReset: "Reset",
		labelResetSettings: "Reset Settings",
		descResetSettings: "Restore all settings to their defaults",
		resetButton: "Reset",
		resetConfirm: "Click again",
		footerSaved: "Saved",
		footerUpdatedOn: "upgraded on",
		colorPickerTitle: "Choose Color",
		colorPickerCancel: "Cancel",
		colorPickerApply: "Apply",
	},
	de: {
		settingsTitle: "AniWorld Enhanced Einstellungen",
		tagline: "Intros & Outros überspringen",
		tabGeneral: "Allgemein",
		tabStyles: "Design",
		tabAdvanced: "Erweitert",
		sectionAppearance: "Darstellung",
		labelLanguage: "Sprache",
		descLanguage: "Wähle deine bevorzugte Sprache",
		langEnglish: "Englisch",
		langGerman: "Deutsch",
		labelUiTheme: "UI-Design",
		descUiTheme: "Wähle deinen bevorzugten Stil",
		themeAniworld: "AniWorld",
		themeClassic: "Klassisch",
		sectionAutoSkip: "Auto-Skip",
		labelSkipOpening: "Intro überspringen",
		descSkipOpening: "Anime-Intros automatisch überspringen",
		labelSkipEnding: "Outro überspringen",
		descSkipEnding: "Anime-Outros automatisch überspringen",
		labelSkipRecap: "Recap überspringen",
		descSkipRecap: "Zusammenfassungen automatisch überspringen",
		sectionDisplay: "Anzeige",
		labelShowButtons: "Skip-Buttons anzeigen",
		descShowButtons: "Manuelle Skip-Buttons anzeigen",
		labelAlwaysShowButton: "Skip-Button immer anzeigen",
		descAlwaysShowButton: "Manuellen Skip zeigen, wenn kein OP/ED läuft",
		labelShowSpeedControl: "Geschwindigkeit anzeigen",
		descShowSpeedControl: "Geschwindigkeitsregler anzeigen",
		labelPersistentSpeed: "Geschwindigkeit merken",
		descPersistentSpeed: "Geschwindigkeit über Episoden merken",
		labelSkipOffset: "OP/ED Skip-Versatz",
		descSkipOffset: "Sekunden nach OP/ED/Recap-Skip hinzufügen",
		labelManualSkipDuration: "Manuelle Skip-Dauer",
		descManualSkipDuration: "Sekunden für den manuellen Skip-Button",
		sectionPlayback: "Wiedergabe",
		labelNextEpisode: "Nächste Folge & Autoplay",
		descNextEpisode: "Automatisch zur nächsten Folge wechseln und abspielen – ohne Fullscreen zu verlassen",
		labelEndingCountdown: "Outro-Countdown",
		descEndingCountdown: "Beim Start des Outros 10s herunterzählen und zur nächsten Folge wechseln",
		labelShowNextEpisodeButton: "Nächste-Folge-Button",
		descShowNextEpisodeButton: "Button im Player anzeigen, um zur nächsten Folge zu springen",
		sectionColors: "Fortschrittsbalken-Farben",
		labelOpeningMarker: "Intro-Markierung",
		descOpeningMarker: "Intro-Segment Farbe",
		labelEndingMarker: "Outro-Markierung",
		descEndingMarker: "Outro-Segment Farbe",
		labelRecapMarker: "Recap-Markierung",
		descRecapMarker: "Zusammenfassungs-Segment Farbe",
		labelMarkerOpacity: "Markierungs-Deckkraft",
		descMarkerOpacity: "Transparenz (0.1 - 1.0)",
		sectionReset: "Zurücksetzen",
		labelResetSettings: "Einstellungen zurücksetzen",
		descResetSettings: "Alle Einstellungen auf die Standardwerte zurücksetzen",
		resetButton: "Zurücksetzen",
		resetConfirm: "Erneut klicken",
		footerSaved: "Gespeichert",
		footerUpdatedOn: "aktualisiert am",
		colorPickerTitle: "Farbe wählen",
		colorPickerCancel: "Abbrechen",
		colorPickerApply: "Anwenden",
	},
};

// Apply translations based on selected language
function applyTranslations(lang) {
	const t = translations[lang] || translations.en;
	document.querySelectorAll("[data-i18n]").forEach((element) => {
		const key = element.getAttribute("data-i18n");
		if (t[key]) {
			element.textContent = t[key];
		}
	});
	document.title = t.settingsTitle || "AniWorld Enhanced Settings";
}

// Every setting is an <input> or <select> inside a .setting-row, so the
// controls are collected from the DOM instead of a hand-maintained id list.
// Adding a setting = one row in popup.html + one entry in defaults.js.
function getSettingElements() {
	return Array.from(document.querySelectorAll(".setting-row input, .setting-row select"));
}

function getColorInputs() {
	return Array.from(document.querySelectorAll(".color-text-input"));
}

// Read a control's value, keeping the type of its default
function readSettingValue(element) {
	const fallback = DEFAULT_SETTINGS[element.id];

	if (element.type === "checkbox") {
		return element.checked;
	}

	if (typeof fallback === "number") {
		const value = parseFloat(element.value);
		return Number.isFinite(value) ? value : fallback;
	}

	return element.value;
}

// Write a stored value into a control
function writeSettingValue(element, value) {
	if (element.type === "checkbox") {
		element.checked = Boolean(value);
		return;
	}

	if (element.classList.contains("color-text-input")) {
		element.value = String(value).toUpperCase();
		return;
	}

	element.value = value;
}

// Render DEFAULT_SETTINGS immediately so the popup never shows empty controls
// while the stored settings are still being loaded.
function renderDefaultSettings() {
	getSettingElements().forEach((element) => {
		const value = DEFAULT_SETTINGS[element.id];
		if (value === undefined) return;
		writeSettingValue(element, value);
	});
	updateColorPreviews();
	updateDependentSettings();
}

// Preset colors for the color picker
const presetColors = [
	"#ff0000",
	"#ff4444",
	"#ff8800",
	"#ffbb00",
	"#ffff00",
	"#bbff00",
	"#88ff00",
	"#00ff00",
	"#00ff88",
	"#00ffbb",
	"#00ffff",
	"#00bbff",
	"#0088ff",
	"#0044ff",
	"#0000ff",
	"#4400ff",
	"#8800ff",
	"#bb00ff",
	"#ff00ff",
	"#ff00bb",
	"#ff0088",
	"#ff0044",
	"#ffffff",
	"#888888",
	"#ff00fb",
	"#7c3aed",
	"#22c55e",
	"#f59e0b",
	"#ef4444",
	"#8b5cf6",
	"#06b6d4",
	"#000000",
];

// Color picker state
let currentColorTarget = null;
let currentColorValue = null;

// Update color preview buttons
function updateColorPreviews() {
	getColorInputs().forEach((input) => {
		const preview = document.getElementById(input.id + "Preview");
		if (preview) {
			preview.style.backgroundColor = input.value;
		}
	});
}

// Validate hex color
function isValidHex(hex) {
	return /^#[0-9A-Fa-f]{6}$/.test(hex);
}

// Normalize hex input
function normalizeHex(value) {
	let hex = value.trim();
	if (!hex.startsWith("#")) {
		hex = "#" + hex;
	}
	return hex.toUpperCase();
}

// Initialize color picker modal
function initColorPicker() {
	const modal = document.getElementById("colorPickerModal");
	const presetsContainer = document.getElementById("colorPresets");
	const customInput = document.getElementById("colorPickerCustomInput");
	const customPreview = document.getElementById("colorPickerCustomPreview");
	const closeBtn = document.getElementById("colorPickerClose");
	const cancelBtn = document.getElementById("colorPickerCancel");
	const applyBtn = document.getElementById("colorPickerApply");

	// Generate preset color buttons
	presetColors.forEach((color) => {
		const btn = document.createElement("button");
		btn.type = "button";
		btn.className = "color-preset";
		btn.style.backgroundColor = color;
		btn.dataset.color = color;
		btn.addEventListener("click", () => selectPresetColor(color));
		presetsContainer.appendChild(btn);
	});

	// Custom input handling
	customInput.addEventListener("input", () => {
		let value = normalizeHex(customInput.value);
		if (isValidHex(value)) {
			currentColorValue = value;
			customPreview.style.backgroundColor = value;
			updatePresetSelection(value);
		}
	});

	customInput.addEventListener("blur", () => {
		if (currentColorValue) {
			customInput.value = currentColorValue;
		}
	});

	// Close handlers
	closeBtn.addEventListener("click", closeColorPicker);
	cancelBtn.addEventListener("click", closeColorPicker);
	modal.addEventListener("click", (e) => {
		if (e.target === modal) closeColorPicker();
	});

	// Apply handler
	applyBtn.addEventListener("click", applyColor);

	// Keyboard handling
	document.addEventListener("keydown", (e) => {
		if (modal.classList.contains("active")) {
			if (e.key === "Escape") closeColorPicker();
			if (e.key === "Enter") applyColor();
		}
	});
}

// Select a preset color
function selectPresetColor(color) {
	currentColorValue = color.toUpperCase();
	document.getElementById("colorPickerCustomInput").value = currentColorValue;
	document.getElementById("colorPickerCustomPreview").style.backgroundColor = color;
	updatePresetSelection(color);
}

// Update preset selection visual
function updatePresetSelection(selectedColor) {
	const presets = document.querySelectorAll(".color-preset");
	presets.forEach((preset) => {
		if (preset.dataset.color.toUpperCase() === selectedColor.toUpperCase()) {
			preset.classList.add("selected");
		} else {
			preset.classList.remove("selected");
		}
	});
}

// Open color picker
function openColorPicker(targetId) {
	const input = document.getElementById(targetId);
	if (!input) return;

	currentColorTarget = targetId;
	currentColorValue = input.value.toUpperCase();

	const modal = document.getElementById("colorPickerModal");
	const customInput = document.getElementById("colorPickerCustomInput");
	const customPreview = document.getElementById("colorPickerCustomPreview");

	customInput.value = currentColorValue;
	customPreview.style.backgroundColor = currentColorValue;
	updatePresetSelection(currentColorValue);

	modal.classList.add("active");
	customInput.focus();
}

// Close color picker
function closeColorPicker() {
	const modal = document.getElementById("colorPickerModal");
	modal.classList.remove("active");
	currentColorTarget = null;
	currentColorValue = null;
}

// Apply selected color
function applyColor() {
	if (currentColorTarget && currentColorValue && isValidHex(currentColorValue)) {
		const input = document.getElementById(currentColorTarget);
		if (input) {
			input.value = currentColorValue;
			updateColorPreviews();
			saveSettings();
		}
	}
	closeColorPicker();
}

// Update conditional settings UI states
function updateDependentSettings() {
	document.querySelectorAll(".setting-row[data-depends-on]").forEach((row) => {
		const dependsOn = row.dataset.dependsOn;
		const parentInput = document.getElementById(dependsOn);
		const childInput = row.querySelector("input, select");
		const enabled = parentInput && parentInput.checked;

		if (childInput) childInput.disabled = !enabled;
		row.classList.toggle("is-disabled", !enabled);
		row.style.pointerEvents = enabled ? "auto" : "none";
	});
}

// Toggle top/bottom scroll blur indicators based on current scroll position
function updateScrollIndicators() {
	const contentEl = document.querySelector(".content");
	const scrollEl = document.querySelector(".content-scroll") || contentEl;
	if (!contentEl || !scrollEl) return;

	const canScrollUp = scrollEl.scrollTop > 1;
	const canScrollDown = scrollEl.scrollTop + scrollEl.clientHeight < scrollEl.scrollHeight - 1;
	contentEl.classList.toggle("can-scroll-up", canScrollUp);
	contentEl.classList.toggle("can-scroll-down", canScrollDown);
}

function initScrollIndicators() {
	const scrollEl = document.querySelector(".content-scroll") || document.querySelector(".content");
	if (!scrollEl) return;

	scrollEl.addEventListener("scroll", updateScrollIndicators, { passive: true });

	if (typeof ResizeObserver === "function") {
		const observer = new ResizeObserver(updateScrollIndicators);
		observer.observe(scrollEl);
		document.querySelectorAll(".tab-panel").forEach((panel) => observer.observe(panel));
	}

	updateScrollIndicators();
	requestAnimationFrame(updateScrollIndicators);
}

// Tab navigation: exactly one panel is visible at a time, with a sliding
// active-tab indicator and directional panel slide on tab change.
function initTabs() {
	const tabList = document.querySelector(".tabs");
	const tabs = Array.from(document.querySelectorAll(".tab"));
	const panels = Array.from(document.querySelectorAll(".tab-panel"));
	const scrollEl = document.querySelector(".content-scroll") || document.querySelector(".content");
	if (!tabs.length || !panels.length) return;

	if (tabList) {
		tabList.style.setProperty("--tab-count", String(tabs.length));
	}

	let activeIndex = -1;

	function activate(name, animate = true) {
		const nextIndex = tabs.findIndex((tab) => tab.dataset.tab === name);
		if (nextIndex === -1 || nextIndex === activeIndex) return;

		const direction = activeIndex === -1 ? 0 : nextIndex > activeIndex ? 1 : -1;
		activeIndex = nextIndex;

		// Lets CSS round the panel corners the active tab does not sit on
		document.body.dataset.activeTab = name;
		if (tabList) {
			tabList.style.setProperty("--tab-index", String(nextIndex));
		}

		tabs.forEach((tab) => {
			const isActive = tab.dataset.tab === name;
			tab.classList.toggle("active", isActive);
			tab.setAttribute("aria-selected", String(isActive));
			tab.tabIndex = isActive ? 0 : -1;
		});

		panels.forEach((panel) => {
			const isActive = panel.dataset.panel === name;
			panel.classList.remove("slide-from-right", "slide-from-left");
			panel.classList.toggle("active", isActive);
			if (isActive && animate && direction !== 0) {
				// Restart animation reliably on rapid tab switches
				void panel.offsetWidth;
				panel.classList.add(direction > 0 ? "slide-from-right" : "slide-from-left");
			}
		});

		if (scrollEl && animate) {
			scrollEl.scrollTop = 0;
		}
		updateScrollIndicators();
		requestAnimationFrame(updateScrollIndicators);
	}

	tabs.forEach((tab) => {
		tab.addEventListener("click", () => activate(tab.dataset.tab, true));

		// Arrow keys move between tabs
		tab.addEventListener("keydown", (event) => {
			if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
			event.preventDefault();
			const index = tabs.indexOf(tab);
			const next = event.key === "ArrowRight" ? (index + 1) % tabs.length : (index - 1 + tabs.length) % tabs.length;
			tabs[next].focus();
			activate(tabs[next].dataset.tab, true);
		});
	});

	// Always open on the first tab without an initial slide transition
	activate(tabs[0].dataset.tab, false);
	requestAnimationFrame(() => {
		tabList?.classList.add("tabs-ready");
	});
}

// Load settings on popup open
async function loadSettings() {
	try {
		const settings = await browser.runtime.sendMessage({ action: "getSettings" });

		// Fill every control from the settings object — the background already
		// applied DEFAULT_SETTINGS, so no per-field fallbacks are needed here.
		getSettingElements().forEach((element) => {
			const value = settings[element.id] !== undefined ? settings[element.id] : DEFAULT_SETTINGS[element.id];
			writeSettingValue(element, value);
		});

		// Apply theme and language
		applyTheme(settings.uiTheme || DEFAULT_SETTINGS.uiTheme);
		applyTranslations(settings.language || DEFAULT_SETTINGS.language);

		updateColorPreviews();
		updateDependentSettings();
	} catch (error) {
		console.error("Failed to load settings:", error);
	}
}

// Apply theme to the UI
function applyTheme(theme) {
	document.body.setAttribute("data-theme", theme);
}

// Save settings
async function saveSettings() {
	const settings = {};
	getSettingElements().forEach((element) => {
		settings[element.id] = readSettingValue(element);
	});

	// Apply theme immediately
	applyTheme(settings.uiTheme);

	// Apply language immediately
	applyTranslations(settings.language);

	try {
		await browser.runtime.sendMessage({ action: "saveSettings", settings });

		// Show save indicator
		const indicator = document.getElementById("saveIndicator");
		indicator.classList.add("visible");
		setTimeout(() => indicator.classList.remove("visible"), 1500);

		// Notify content script of settings change
		const tabs = await browser.tabs.query({ active: true, currentWindow: true });
		if (tabs[0]) {
			browser.tabs.sendMessage(tabs[0].id, { action: "settingsUpdated", settings }).catch(() => {});
		}
	} catch (error) {
		console.error("Failed to save settings:", error);
	}
}

// Translate a single key using the language currently selected in the popup
function translate(key) {
	const select = document.getElementById("language");
	const language = select ? select.value : DEFAULT_SETTINGS.language;
	const t = translations[language] || translations.en;
	return t[key] || translations.en[key] || key;
}

// Reset button lives in the Advanced tab. The first click only arms it, so a
// stray click cannot wipe every setting; the second click within 4s applies
// DEFAULT_SETTINGS to all controls and persists them in one save.
function initResetButton() {
	const button = document.getElementById("resetSettings");
	if (!button) return;

	let confirmTimer = null;

	function disarm() {
		clearTimeout(confirmTimer);
		confirmTimer = null;
		button.classList.remove("confirming");
		button.dataset.i18n = "resetButton";
		button.textContent = translate("resetButton");
	}

	button.addEventListener("click", () => {
		if (!confirmTimer) {
			button.classList.add("confirming");
			button.dataset.i18n = "resetConfirm";
			button.textContent = translate("resetConfirm");
			confirmTimer = setTimeout(disarm, 4000);
			return;
		}

		disarm();

		getSettingElements().forEach((element) => {
			const value = DEFAULT_SETTINGS[element.id];
			if (value === undefined) return;
			writeSettingValue(element, value);
		});

		updateColorPreviews();
		updateDependentSettings();
		saveSettings();
	});
}

// Show the packaged version, so popup.html cannot drift from manifest.json
function renderVersion() {
	const element = document.getElementById("version");
	if (!element || typeof browser === "undefined" || !browser.runtime?.getManifest) return;
	element.textContent = "v" + browser.runtime.getManifest().version;
}

// Add event listeners
document.addEventListener("DOMContentLoaded", async () => {
	// Fill the UI from the defaults first, then overwrite with stored settings
	renderDefaultSettings();
	renderVersion();
	initTabs();
	initScrollIndicators();

	// Load theme and language immediately to prevent flash
	try {
		const result = await browser.storage.local.get({
			uiTheme: DEFAULT_SETTINGS.uiTheme,
			language: DEFAULT_SETTINGS.language,
		});
		document.body.setAttribute("data-theme", result.uiTheme);
		applyTranslations(result.language);
	} catch (e) {
		document.body.setAttribute("data-theme", DEFAULT_SETTINGS.uiTheme);
		applyTranslations(DEFAULT_SETTINGS.language);
	}
	updateScrollIndicators();

	loadSettings();
	initColorPicker();
	initResetButton();

	// Setup dependency listeners automatically for every parent referenced via data-depends-on
	const dependencyParents = new Set(
		Array.from(document.querySelectorAll(".setting-row[data-depends-on]"), (row) => row.dataset.dependsOn),
	);
	dependencyParents.forEach((parentId) => {
		const parentEl = document.getElementById(parentId);
		if (parentEl) {
			parentEl.addEventListener("change", updateDependentSettings);
		}
	});

	// Add change listeners to all settings
	getSettingElements().forEach((element) => {
		// Color inputs have their own validation path
		if (element.classList.contains("color-text-input")) {
			element.addEventListener("change", () => {
				let value = normalizeHex(element.value);
				if (isValidHex(value)) {
					element.value = value;
					updateColorPreviews();
					saveSettings();
				}
			});
			return;
		}

		element.addEventListener("change", saveSettings);
		if (element.type === "number") {
			element.addEventListener("input", saveSettings);
		}
	});

	// Add click handlers for color buttons
	getColorInputs().forEach((input) => {
		const btn = document.getElementById(input.id + "Btn");
		if (btn) {
			btn.addEventListener("click", () => openColorPicker(input.id));
		}
	});
});
