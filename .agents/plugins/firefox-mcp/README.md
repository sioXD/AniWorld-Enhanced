# Firefox MCP Workspace Plugin

Integrates Mozilla's official [firefox-mcp](https://github.com/mozilla/firefox-mcp) (`@mozilla/firefox-mcp`) server into this workspace for testing and debugging the AniWorld Enhanced Firefox WebExtension.

## Configuration

`mcp_config.json` launches `@mozilla/firefox-mcp@latest` with `--tool-preset developer` in a visible Firefox window (WebExtension loading, console logs, network inspection, screenshots, and debugging).

- **Cross-platform (Windows / Linux / macOS):** Uses `node` as the entry binary and dispatches to `cmd.exe /d /c npx ...` on Windows (`npx.cmd`) or directly to `npx ...` on Linux/macOS, so no OS-specific edits are needed.

## Requirements

- Node.js `>= 20.19.0`
- Local Firefox installation (`>= 100`, or `>= 142` for AniWorld Enhanced's `strict_min_version`)
