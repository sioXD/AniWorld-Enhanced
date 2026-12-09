#!/usr/bin/env bash
set -euo pipefail

# Clean previous build artifacts
rm -rf web-ext-artifacts

# Read version from manifest.json
version=$(node -p "require('./manifest.json').version")
current_date=$(date +"%d.%m.%Y")

# Stamp version and date into popup.html (separate spans, see .footer).
# The whole span is rewritten instead of using backreferences: "\1" directly
# followed by a date starting with a digit can be parsed as "\12" by sed.
popup="src/popup.html"
sed -i -E "s|<span id=\"version\"[^>]*>[^<]*</span>|<span id=\"version\" class=\"version\">v$version</span>|" "$popup"
sed -i -E "s|<span id=\"releaseDate\"[^>]*>[^<]*</span>|<span id=\"releaseDate\">$current_date</span>|" "$popup"

# Build with web-ext (ignore rules live in .web-ext-config.mjs)
if ! command -v web-ext &>/dev/null; then
	echo "web-ext not found"
	echo "Install it with: npm install --global web-ext"
	exit 1
fi

firefox_zip="aniworld_enhanced-${version}-firefox.zip"
chrome_zip="aniworld_enhanced-${version}-chrome.zip"

web-ext build --filename "$firefox_zip" --overwrite-dest

staging_root=$(mktemp -d)
trap 'rm -rf "$staging_root"' EXIT

mkdir -p "$staging_root/chrome"
unzip -q "web-ext-artifacts/$firefox_zip" -d "$staging_root/chrome"

node -e '
const fs = require("fs");
const manifestPath = process.argv[1];
const src = JSON.parse(fs.readFileSync(manifestPath, "utf8"));

const apiPerms = [];
const hostPerms = [];
for (const perm of src.permissions || []) {
	if (perm === "<all_urls>" || perm.includes("://")) {
		hostPerms.push(perm);
	} else {
		apiPerms.push(perm);
	}
}
if (!apiPerms.includes("scripting")) apiPerms.push("scripting");

const chromeManifest = {
	manifest_version: 3,
	name: src.name,
	version: src.version,
	description: src.description,
	author: src.author,
	homepage_url: src.homepage_url,
	icons: src.icons,
	permissions: apiPerms,
	host_permissions: hostPerms,
	action: src.browser_action,
	content_scripts: src.content_scripts,
	background: {
		service_worker: "src/background.js",
	},
	web_accessible_resources: [
		{
			resources: src.web_accessible_resources || [],
			matches: ["<all_urls>"],
		},
	],
};

fs.writeFileSync(manifestPath, JSON.stringify(chromeManifest, null, "\t") + "\n");
' "$staging_root/chrome/manifest.json"

web-ext build --source-dir "$staging_root/chrome" --artifacts-dir web-ext-artifacts --filename "$chrome_zip" --overwrite-dest

echo "Packages created successfully with Version $version ($current_date):"
echo "  - web-ext-artifacts/$firefox_zip (Firefox MV2)"
echo "  - web-ext-artifacts/$chrome_zip (Chrome MV3)"
