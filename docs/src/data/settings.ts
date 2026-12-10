import type { Lang } from "./site";

export interface SettingRow {
	key: string;
	tab: "General" | "Styles" | "Advanced";
	tabDe: "Allgemein" | "Design" | "Erweitert";
	defaultLabel: string;
	defaultState?: "on" | "off" | "color" | "value";
	colorHex?: string;
	label: Record<Lang, string>;
	description: Record<Lang, string>;
}

export interface SettingGroup {
	id: string;
	title: Record<Lang, string>;
	rows: SettingRow[];
}

export const SETTINGS_GROUPS: SettingGroup[] = [
	{
		id: "auto-skip",
		title: { en: "Auto Skip", de: "Auto-Skip" },
		rows: [
			{
				key: "autoSkipOp",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "off",
				defaultState: "off",
				label: { en: "Skip Opening", de: "Intro überspringen" },
				description: {
					en: "Automatically skip anime opening (OP) segments without clicking.",
					de: "Überspringt Anime-Intros (OP) automatisch ohne Klick.",
				},
			},
			{
				key: "autoSkipEd",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "off",
				defaultState: "off",
				label: { en: "Skip Ending", de: "Outro überspringen" },
				description: {
					en: "Automatically skip ending (ED) segments as soon as they start.",
					de: "Überspringt Anime-Outros (ED) automatisch beim Start des Segments.",
				},
			},
			{
				key: "autoSkipRecap",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "off",
				defaultState: "off",
				label: { en: "Skip Recap", de: "Recap überspringen" },
				description: {
					en: "Automatically skip recap segments when timestamps are available.",
					de: "Überspringt Zusammenfassungen (Recap) automatisch, sofern Zeiten vorliegen.",
				},
			},
		],
	},
	{
		id: "display",
		title: { en: "Display & Speed", de: "Anzeige & Geschwindigkeit" },
		rows: [
			{
				key: "showButtons",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "on",
				defaultState: "on",
				label: { en: "Show Skip Buttons", de: "Skip-Buttons anzeigen" },
				description: {
					en: "Displays the manual Skip button in the bottom-right corner of the player.",
					de: "Zeigt den manuellen Skip-Button unten rechts im Player an.",
				},
			},
			{
				key: "alwaysShowButton",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "on",
				defaultState: "on",
				label: { en: "Always Show Skip Button", de: "Skip-Button immer anzeigen" },
				description: {
					en: "Keeps the skip button visible outside known segments — clicking it jumps 90s ahead and offers to submit the segment to AniSkip.",
					de: "Hält den Skip-Button auch außerhalb bekannter Segmente sichtbar — ein Klick springt 90 Sekunden vor und bietet an, die Zeit bei AniSkip einzureichen.",
				},
			},
			{
				key: "showSpeedControl",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "on",
				defaultState: "on",
				label: { en: "Show Speed Control", de: "Geschwindigkeit anzeigen" },
				description: {
					en: "Displays the − / 1.0x / + playback speed widget (0.25× to 5× in 0.25× steps).",
					de: "Zeigt den Geschwindigkeitsregler − / 1.0x / + (0,25× bis 5× in 0,25×-Schritten).",
				},
			},
			{
				key: "persistentSpeed",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "on",
				defaultState: "on",
				label: { en: "Persistent Speed", de: "Geschwindigkeit merken" },
				description: {
					en: "Restores your chosen playback speed automatically on the next episode.",
					de: "Übernimmt deine gewählte Abspielgeschwindigkeit automatisch in die nächste Folge.",
				},
			},
		],
	},
	{
		id: "playback",
		title: { en: "Playback & Navigation", de: "Wiedergabe & Navigation" },
		rows: [
			{
				key: "nextEpisode",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "on",
				defaultState: "on",
				label: { en: "Next Episode & Autoplay", de: "Nächste Folge & Autoplay" },
				description: {
					en: "Switches to the next episode in-place when playback ends (including cross-season jumps, skipping movies), marks the episode as watched, keeps fullscreen active, and starts playback automatically.",
					de: "Wechselt am Folgenende direkt ohne Seiten-Reload zur nächsten Episode (inkl. Staffelübergang ohne Filme), markiert die Folge als gesehen, behält Fullscreen bei und startet die Wiedergabe automatisch.",
				},
			},
			{
				key: "endingCountdown",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "on",
				defaultState: "on",
				label: { en: "Ending Countdown", de: "Outro-Countdown" },
				description: {
					en: "Briefly after an ending segment starts, smoothly expands the Skip Ending box upward with a 10-second countdown timer (pauses with the video, click to jump immediately or × to cancel) and then advances to the next episode. Depends on Next Episode & Autoplay.",
					de: "Vergrößert kurz nach Beginn des Outros die Skip-Ending-Box sanft nach oben mit einem 10-Sekunden-Countdown (pausiert mit dem Video, Klick springt sofort weiter, × bricht ab) und wechselt anschließend automatisch zur nächsten Folge. Benötigt Nächste Folge & Autoplay.",
				},
			},
			{
				key: "showNextEpisodeButton",
				tab: "General",
				tabDe: "Allgemein",
				defaultLabel: "on",
				defaultState: "on",
				label: { en: "Next Episode Button", de: "Nächste-Folge-Button" },
				description: {
					en: "Mounts a native-styled Next Episode button into the VOE JWPlayer control bar right next to the settings icon.",
					de: "Integriert einen Nächste-Folge-Button im nativen JWPlayer-Design links neben dem Zahnrad in die Player-Leiste.",
				},
			},
		],
	},
	{
		id: "appearance",
		title: { en: "Appearance & Markers", de: "Darstellung & Markierungen" },
		rows: [
			{
				key: "language",
				tab: "Styles",
				tabDe: "Design",
				defaultLabel: "en",
				defaultState: "value",
				label: { en: "Language", de: "Sprache" },
				description: {
					en: "UI language for both the popup and the player overlay: English (en) or German (de).",
					de: "Oberflächensprache für Popup und Player-Overlay: Englisch (en) oder Deutsch (de).",
				},
			},
			{
				key: "uiTheme",
				tab: "Styles",
				tabDe: "Design",
				defaultLabel: "aniworld",
				defaultState: "value",
				label: { en: "UI Theme", de: "UI-Design" },
				description: {
					en: "Switches popup, toolbar icon and player overlay between AniWorld (petrol/indigo) and Classic (dark/pink-violet).",
					de: "Wechselt Popup, Toolbar-Icon und Player-Overlay zwischen AniWorld (Petrol/Indigo) und Klassisch (Dunkel/Pink-Violett).",
				},
			},
			{
				key: "markerColorOp",
				tab: "Styles",
				tabDe: "Design",
				defaultLabel: "#FF00FB",
				defaultState: "color",
				colorHex: "#FF00FB",
				label: { en: "Opening Marker", de: "Intro-Markierung" },
				description: {
					en: "Highlight colour for opening segments on the JWPlayer progress bar.",
					de: "Farbe der Intro-Markierung auf dem Fortschrittsbalken.",
				},
			},
			{
				key: "markerColorEd",
				tab: "Styles",
				tabDe: "Design",
				defaultLabel: "#22C55E",
				defaultState: "color",
				colorHex: "#22C55E",
				label: { en: "Ending Marker", de: "Outro-Markierung" },
				description: {
					en: "Highlight colour for ending segments on the progress bar.",
					de: "Farbe der Outro-Markierung auf dem Fortschrittsbalken.",
				},
			},
			{
				key: "markerColorRecap",
				tab: "Styles",
				tabDe: "Design",
				defaultLabel: "#FFDD00",
				defaultState: "color",
				colorHex: "#FFDD00",
				label: { en: "Recap Marker", de: "Recap-Markierung" },
				description: {
					en: "Highlight colour for recap segments on the progress bar.",
					de: "Farbe der Zusammenfassungs-Markierung auf dem Fortschrittsbalken.",
				},
			},
			{
				key: "markerOpacity",
				tab: "Styles",
				tabDe: "Design",
				defaultLabel: "0.5",
				defaultState: "value",
				label: { en: "Marker Opacity", de: "Markierungs-Deckkraft" },
				description: {
					en: "Transparency of timeline markers from 0.1 (subtle) to 1.0 (solid).",
					de: "Transparenz der Balken-Markierungen von 0.1 (dezent) bis 1.0 (deckend).",
				},
			},
		],
	},
	{
		id: "advanced",
		title: { en: "Advanced", de: "Erweitert" },
		rows: [
			{
				key: "skipOffset",
				tab: "Advanced",
				tabDe: "Erweitert",
				defaultLabel: "-1 s",
				defaultState: "value",
				label: { en: "OP/ED Skip Offset", de: "OP/ED Skip-Versatz" },
				description: {
					en: "Seconds added to OP/ED/Recap segment end times after skipping (range −10 s to +10 s in 0.5 s steps). Negative values land slightly before the cut.",
					de: "Sekunden, die nach einem OP/ED/Recap-Skip auf das Segmentende addiert werden (Bereich −10 s bis +10 s in 0,5-s-Schritten). Negative Werte landen kurz vor dem Übergang.",
				},
			},
			{
				key: "manualSkipDuration",
				tab: "Advanced",
				tabDe: "Erweitert",
				defaultLabel: "85 s",
				defaultState: "value",
				label: { en: "Manual Skip Duration", de: "Manuelle Skip-Dauer" },
				description: {
					en: "Jump distance in seconds for the manual fallback Skip button when no OP/ED segment is active (range 5 s to 180 s).",
					de: "Sprungweite in Sekunden für den manuellen Skip-Button, wenn kein OP/ED-Segment aktiv ist (Bereich 5 s bis 180 s).",
				},
			},
		],
	},
];
