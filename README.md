# text-to-design

<p align="center"><img src="logo.svg" width="120" alt="text-to-design logo" /></p>

<p align="center">
  <a href="https://www.npmjs.com/package/text-to-design-mcp"><img src="https://img.shields.io/npm/v/text-to-design-mcp?style=flat-square&label=mcp&logo=npm&logoColor=white" alt="npm text-to-design-mcp" /></a>
  <a href="https://www.npmjs.com/package/text-to-design-ui"><img src="https://img.shields.io/npm/v/text-to-design-ui?style=flat-square&label=plugin&logo=npm&logoColor=white" alt="npm text-to-design-ui" /></a>
  <a href="https://github.com/wzrove/text-to-design/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/wzrove/text-to-design/ci.yml?style=flat-square&label=CI&logo=githubactions&logoColor=white" alt="CI Status" /></a>
  <a href="https://www.npmjs.com/package/text-to-design-mcp"><img src="https://img.shields.io/npm/dm/text-to-design-mcp?style=flat-square&label=downloads" alt="npm monthly downloads" /></a>
  <a href="https://github.com/wzrove/text-to-design/stargazers"><img src="https://img.shields.io/github/stars/wzrove/text-to-design?style=flat-square&logo=github" alt="GitHub Stars" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue?style=flat-square" alt="MIT License" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/MCP-compatible-7c3aed?style=flat-square" alt="MCP compatible" />
  <img src="https://img.shields.io/badge/platforms-jsDesign%20%7C%20Figma%20%7C%20MasterGo-0ea5e9?style=flat-square&logo=figma&logoColor=white" alt="Platforms: jsDesign | Figma | MasterGo" />
  <img src="https://img.shields.io/badge/mode-Design%20%2F%20Code-ff69b4?style=flat-square" alt="Mode: Design / Code" />
  <a href="https://github.com/wzrove/text-to-design/pulls"><img src="https://img.shields.io/badge/PRs-welcome-brightgreen?style=flat-square" alt="PRs Welcome" /></a>
</p>

<p align="center">
  <strong>English</strong> | <a href="README.zh-CN.md">简体中文</a>
</p>

**text-to-design** connects AI assistants (Claude Code, opencode, Cursor, VS Code, etc.) directly to your design canvas via the [Model Context Protocol (MCP)](https://modelcontextprotocol.io/). Describe layouts, edits, or handoff tasks in plain language, and let AI inspect, draw, style, export, or translate designs into code.

Supported design platforms:
- **jsDesign (即时设计)**
- **Figma**
- **MasterGo (莫高设计)**

Each platform gets its own self-contained plugin build (`dist/{jsdesign,figma,mastergo}/manifest.json`). Import the one for your tool and connect to the same local MCP daemon.

---

## Key Features

- **Cross-Platform Canvas**: Unified AI control across **jsDesign**, **Figma**, and **MasterGo**, including platform-specific capabilities (variables, component properties, variants).
- **Design Mode & Code Mode**: Full canvas read/write in Design Mode; read-only canvas lock in Code Mode with one-click `jsd://` reference copy for design-to-code handoff.
- **Rich Creation & Import**: Build auto-layout UIs, components, styles, and vectors; search Iconify / Lucide icons; import SVGs (great for code-generated charts) and HTML.
- **Lean Context & Batching**: Default `compact` profile exposes 12 core tools (optional `full` profile with 60 tools), plus multi-step `jsd_batch`, CLI `exec`, and built-in design recipes.
- **Plugin Panel & Shared Daemon**: Live status, selection copy, Minimized Pet mode, logs, light/dark theme, EN/ZH UI, and a shared background daemon across AI sessions.

---

## Quick Start (3 Steps)

The setup has two parts:
1. **MCP Server (`text-to-design-mcp`)**: Local daemon bridging AI clients and the design plugin.
2. **Design Plugin (`text-to-design-ui`)**: Runs inside jsDesign, Figma, or MasterGo to execute canvas operations.

### Step 1: Register the MCP Server

Paste the prompt below into your AI assistant (Claude Code, opencode, VS Code, etc.) for automated setup:

```text
Please install text-to-design and report progress step by step:

1. Register a stdio MCP server using your client's native config:
   Command: npx -y text-to-design-mcp@latest

2. Verify the server starts:
   timeout 5 npx -y text-to-design-mcp@latest
   Expected output includes "shim" or "daemon".

3. Download and extract the design plugin package to the home directory:
   cd ~ && npm pack text-to-design-ui
   mkdir -p text-to-design-plugin
   tar -xzf text-to-design-ui-*.tgz -C text-to-design-plugin --strip-components=1
   (If building from source, copy packages/ui/dist/ into ~/text-to-design-plugin/dist/)

4. Inform me of the remaining two manual steps:
   - Import the platform manifest in the design app:
     * jsDesign: Plugins -> Import -> ~/text-to-design-plugin/dist/jsdesign/manifest.json
     * Figma: Plugins -> Development -> Import plugin from manifest -> dist/figma/manifest.json
     * MasterGo: Plugins -> Developer Mode -> Add plugin -> dist/mastergo/manifest.json
     Run the plugin and confirm the panel shows "Connected".
   - Restart the AI session and call jsd_ping to verify connectivity.
```

Or add it manually to your MCP client configuration:

```json
{
  "mcpServers": {
    "text-to-design": {
      "command": "npx",
      "args": ["-y", "text-to-design-mcp@latest"]
    }
  }
}
```

### Step 2: Import and Run the Plugin

Download `text-to-design-ui-v*.zip` from [GitHub Releases](https://github.com/wzrove/text-to-design/releases) (or run `npm pack text-to-design-ui`), extract it, and import the manifest for your platform:

| Platform | Manifest Path | Import Location |
| --- | --- | --- |
| **jsDesign** | `dist/jsdesign/manifest.json` | Plugins → Import |
| **Figma** | `dist/figma/manifest.json` | Plugins → Development → Import plugin from manifest |
| **MasterGo** | `dist/mastergo/manifest.json` | Plugins → Developer Mode → Create / Add plugin |

Run the plugin on your canvas. When the panel badge shows **Connected**, it is ready.

### Step 3: Restart Your AI Client

Restart your AI session and ask it to call `jsd_ping` to verify the bridge and inspect supported platform capabilities.

---

## Usage Examples

- **Inspect canvas**: "Read the current selection and summarize its layout hierarchy."
- **Create UI**: "Draw a 300×200 release card at the canvas center with a light gray background, title, subtitle, and primary button using auto-layout."
- **Data visualization**: "Generate a clean quarterly revenue bar chart as SVG and import it onto the canvas."
- **Export assets**: "Export the selected button as a 2x PNG to `/tmp/btn.png`."
- **Design to Code**: Switch the plugin panel to **Code Mode**, select `frontend` / `backend` roles, click **Copy** (or click the Minimized Pet), and paste the `jsd://` reference URL into your AI assistant.

---

## CLI & Background Service

```bash
# Run in default MCP stdio shim mode (used by AI clients)
npx -y text-to-design-mcp@latest

# Start or ensure the persistent background daemon is running (idempotent)
npx -y text-to-design-mcp@latest daemon

# Execute a JSON batch file directly from the terminal (useful for large updates)
npx -y text-to-design-mcp@latest exec calls.json [--dry-run] [--json]

# Register / unregister OS boot startup service (launchd / systemd --user / Task Scheduler)
# Requires a global install (npm i -g text-to-design-mcp); use --dry-run to preview, --force to bypass checks
text-to-design-mcp install-service [--dry-run] [--force]
text-to-design-mcp uninstall-service [--dry-run]
```

---

## Monorepo Packages

| Package | Description | Docs |
| --- | --- | --- |
| `packages/mcp-server` | MCP server (`text-to-design-mcp`), daemon/shim lifecycle, tools, prompts, resources, skills | [README](packages/mcp-server/README.md) · [中文](packages/mcp-server/README.zh-CN.md) |
| `packages/ui` | Design plugin (`text-to-design-ui`) for jsDesign, Figma, and MasterGo (Solid 2 UI + sandbox code) | [README](packages/ui/README.md) · [中文](packages/ui/README.zh-CN.md) |
| `packages/shared` | Shared schemas, platform capability dictionaries, and core canvas engine logic | — |
| `packages/telemetry` | Optional opt-in error reporting backend (Hono + Drizzle + PostgreSQL / Cloudflare Workers) | [README](packages/telemetry/README.md) · [中文](packages/telemetry/README.zh-CN.md) |
| `packages/website` | Project landing page (Solid 2 + Vite) | — |

---

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `TEXT_TO_DESIGN_TOOL_PROFILE` | `compact` | Tool catalog profile: `compact` (12 core tools) or `full` (60 tools). Requires daemon restart to change. |
| `TEXT_TO_DESIGN_MCP_PORT` | `47812` | Local WebSocket port for the design plugin bridge. |
| `TEXT_TO_DESIGN_MCP_HTTP_PORT` | `47820` | Internal HTTP port for shim-to-daemon forwarding. |
| `TEXT_TO_DESIGN_MCP_LOG` | `/tmp/text-to-design-mcp.log` | Daemon JSONL log file path. |
| `TEXT_TO_DESIGN_MCP_LOG_LEVEL` | `info` | File log level (`debug` / `info` / `warn` / `error` / `fatal`). Panel stream always receives full logs. |
| `TEXT_TO_DESIGN_MCP_MAX_INLINE_DATA_URL_BYTES` | `524288` (512 KB) | Max inline base64 size for `jsd_export`; larger outputs spill to disk. |
| `TEXT_TO_DESIGN_MCP_MAX_CALLS_FILE_BYTES` | `8388608` (8 MB) | Max JSON file size for `jsd_batch` `callsFile`. |
| `TEXT_TO_DESIGN_MCP_MAX_SVG_BYTES` | `4194304` (4 MB) | Max SVG source size for `jsd_create_svg`. |
| `TEXT_TO_DESIGN_MCP_MAX_IMAGE_BYTES` | `33554432` (32 MB) | Max local image file size for `jsd_fill_image`. |
| `TEXT_TO_DESIGN_MCP_MAX_TOOL_INPUT_ELEMENTS` | `20000` | Max element count per `tools/call` payload (`off` to disable). |

---

## Troubleshooting & Debugging

- **AI cannot connect to plugin**: Check that the plugin panel displays **Connected**. If not, re-run the plugin and restart the AI session.
- **Panel stuck on "Waiting for service"**: The daemon starts automatically when an AI session connects. To keep it running independently, run `npx -y text-to-design-mcp@latest daemon` or register it with `install-service`.
- **Tool schema mismatch after upgrade**: AI clients cache tool schemas at startup. Restart the AI client after upgrading or rebuilding locally.
- **Inspecting logs**:
  ```bash
  tail -f /tmp/text-to-design-mcp.log
  jq 'select(.scope == "tool")' /tmp/text-to-design-mcp.log
  ```
  The plugin panel also includes a live log drawer (switch filter to **All** for frame-level debug entries) and a collapsible **Capabilities** section showing active platform capabilities and `platformOps`.

---

## Development

Requirements: Node.js `>= 20`, `pnpm`.

```bash
pnpm install        # Install workspace dependencies
pnpm dev            # Watch-build UI + jsDesign plugin scripts
pnpm dev:ui         # Browser HMR preview for the plugin panel (http://localhost:5173/ui.html)
pnpm build          # Build plugins (jsDesign/Figma/MasterGo) + MCP server
pnpm mcp            # Run MCP server directly from TypeScript (tsx)
pnpm typecheck      # Full workspace typecheck
pnpm lint           # Run oxlint + oxfmt check
pnpm test           # Run Vitest suite
pnpm dev:site       # Run the landing page dev server
```

### Local Telemetry Stack (Optional)

```bash
cp .env.local.example .env.local
docker compose up -d --build
pnpm --filter text-to-design-mcp build
node packages/mcp-server/dist/index.js daemon
```

Error reporting is **off by default** and must be explicitly enabled from the plugin panel's `⋯` menu (or `~/.text-to-design/consent.json`). See [packages/telemetry/README.md](packages/telemetry/README.md) for details.

## License

[MIT](LICENSE) © 2026 wzrove
