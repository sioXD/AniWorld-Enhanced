import fs from "node:fs";

const manifestUrl = new URL("../../../manifest.json", import.meta.url);
const manifest = JSON.parse(fs.readFileSync(manifestUrl, "utf8"));

export const SITE = {
	name: "AniWorld Enhanced",
	version: manifest.version as string,
	minFirefoxVersion: (manifest.browser_specific_settings?.gecko?.strict_min_version as string) || "142.0",
	repoUrl: "https://github.com/sioXD/AniWorld-Enhanced",
	releasesUrl: "https://github.com/sioXD/AniWorld-Enhanced/releases",
	latestReleaseUrl: "https://github.com/sioXD/AniWorld-Enhanced/releases/latest",
	issuesUrl: "https://github.com/sioXD/AniWorld-Enhanced/issues",
	amoUrl: "https://addons.mozilla.org/en-US/firefox/addon/aniworld-enhanced/",
	upstreamUrl: "https://github.com/Ziegel8171/Aniworld-AP",
	aniskipUrl: "https://api.aniskip.com",
} as const;

export type Lang = "en" | "de";

export function withBase(path: string): string {
	const rawBase = import.meta.env.BASE_URL || "/";
	const base = rawBase.endsWith("/") ? rawBase.slice(0, -1) : rawBase;
	const clean = path.startsWith("/") ? path : `/${path}`;
	return `${base}${clean}`;
}

export function docUrl(lang: Lang, slugKey?: string): string {
	if (!slugKey) {
		return withBase(lang === "de" ? "/de/" : "/");
	}
	return withBase(lang === "de" ? `/de/docs/${slugKey}/` : `/docs/${slugKey}/`);
}
