# Firefox MCP Workspace Plugin

Integrates Mozilla's official [firefox-mcp](https://github.com/mozilla/firefox-mcp) (`@mozilla/firefox-mcp`) server into this workspace for testing and debugging the AniWorld AP Firefox WebExtension.

## Configuration

`mcp_config.json` launches `@mozilla/firefox-mcp@latest` with `--tool-preset developer` in a visible Firefox window (WebExtension loading, console logs, network inspection, screenshots, and debugging).

- **Windows:** Uses `cmd /c npx ...` so `npx.cmd` resolves reliably when spawned by MCP clients.
- **macOS / Linux:** Replace `"command": "cmd"` and leading `"/c"` with `"command": "npx"`.

## Requirements

- Node.js `>= 20.19.0`
- Local Firefox installation (`>= 100`, or `>= 142` for AniWorld AP's `strict_min_version`)
