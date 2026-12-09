# Firefox MCP (`@mozilla/firefox-mcp`)

This workspace includes Mozilla's official Firefox MCP server configured with `--tool-preset developer` (visible Firefox window, WebExtension tools, console, network, script, and debugging modules).

- Prefer this Firefox MCP server over Chrome-based browser tools when loading, testing, or debugging the AniWorld Enhanced Firefox WebExtension.
- Use the `webextension` tools to install this repository root (`manifest.json`) as a temporary add-on in the automation Firefox instance.
- Never point `--profile-path` at the user's personal Firefox profile.
