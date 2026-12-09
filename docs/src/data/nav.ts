import type { Lang } from "./site";

export interface NavItem {
	slugKey: string;
	label: string;
	badge?: string;
}

export interface NavGroup {
	title: string;
	items: NavItem[];
}

export const SIDEBAR_NAV: Record<Lang, NavGroup[]> = {
	en: [
		{
			title: "Start",
			items: [
				{ slugKey: "getting-started", label: "Getting Started" },
				{ slugKey: "usage", label: "Usage Guide", badge: "Core" },
			],
		},
		{
			title: "Reference",
			items: [
				{ slugKey: "settings", label: "Settings Reference" },
				{ slugKey: "architecture", label: "How It Works & Privacy" },
			],
		},
		{
			title: "Contributors",
			items: [{ slugKey: "development", label: "Development & Releases" }],
		},
	],
	de: [
		{
			title: "Einstieg",
			items: [
				{ slugKey: "getting-started", label: "Installation & Start" },
				{ slugKey: "usage", label: "Bedienung & Usage", badge: "Wichtig" },
			],
		},
		{
			title: "Referenz",
			items: [
				{ slugKey: "settings", label: "Einstellungen" },
				{ slugKey: "architecture", label: "Funktionsweise & Datenschutz" },
			],
		},
		{
			title: "Entwicklung",
			items: [{ slugKey: "development", label: "Entwicklung & Releases" }],
		},
	],
};

export const UI_STRINGS: Record<
	Lang,
	{
		navDocs: string;
		navUsage: string;
		navSettings: string;
		navInstall: string;
		onThisPage: string;
		prevPage: string;
		nextPage: string;
		menuLabel: string;
		closeMenu: string;
		copyCode: string;
		copied: string;
		homeLabel: string;
		footerFork: string;
		footerDisclaimer: string;
		footerDocs: string;
		footerProject: string;
		footerLinks: {
			repo: string;
			issues: string;
			releases: string;
			readme: string;
			license: string;
			amo: string;
		};
	}
> = {
	en: {
		navDocs: "Docs",
		navUsage: "Usage",
		navSettings: "Settings",
		navInstall: "Install",
		onThisPage: "On this page",
		prevPage: "Previous",
		nextPage: "Next",
		menuLabel: "Documentation menu",
		closeMenu: "Close menu",
		copyCode: "Copy",
		copied: "Copied",
		homeLabel: "Overview",
		footerFork: "Originally forked from",
		footerDisclaimer:
			"Not affiliated with aniworld.to, VOE or AniSkip. Timestamps come from the AniSkip community database.",
		footerDocs: "Documentation",
		footerProject: "Project",
		footerLinks: {
			repo: "Repository",
			issues: "Issues",
			releases: "Releases",
			readme: "README",
			license: "MIT License",
			amo: "Firefox Add-ons",
		},
	},
	de: {
		navDocs: "Doku",
		navUsage: "Usage",
		navSettings: "Einstellungen",
		navInstall: "Installieren",
		onThisPage: "Auf dieser Seite",
		prevPage: "Zurück",
		nextPage: "Weiter",
		menuLabel: "Dokumentationsmenü",
		closeMenu: "Menü schließen",
		copyCode: "Kopieren",
		copied: "Kopiert",
		homeLabel: "Übersicht",
		footerFork: "Ursprünglich ein Fork von",
		footerDisclaimer:
			"Nicht verbunden mit aniworld.to, VOE oder AniSkip. Skip-Zeiten stammen aus der AniSkip-Community-Datenbank.",
		footerDocs: "Dokumentation",
		footerProject: "Projekt",
		footerLinks: {
			repo: "Repository",
			issues: "Issues",
			releases: "Releases",
			readme: "README",
			license: "MIT-Lizenz",
			amo: "Firefox Add-ons",
		},
	},
};

export function getFlatNav(lang: Lang): NavItem[] {
	return SIDEBAR_NAV[lang].flatMap((group) => group.items);
}
