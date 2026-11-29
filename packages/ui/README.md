# text-to-design-ui

<p align="center">
  <strong>English</strong> | <a href="README.zh-CN.md">简体中文</a>
</p>

The companion design plugin for **text-to-design**, supporting **jsDesign (即时设计)**, **Figma**, and **MasterGo**. It connects to the local `text-to-design-mcp` daemon over WebSocket and executes canvas operations inside your design tool.

---

## Prerequisites

Install and register `text-to-design-mcp` first. See the [root README](../../README.md) for the complete 3-step setup guide.

## Installing the Plugin

1. Download `text-to-design-ui-v*.zip` from [GitHub Releases](https://github.com/wzrove/text-to-design/releases) (or run `npm pack text-to-design-ui`) and extract it. It contains a self-contained `dist/` directory.
2. Open your design client and import the manifest for that platform:

| Platform | Manifest Path | Import Location |
| --- | --- | --- |
| **jsDesign** | `dist/jsdesign/manifest.json` | Plugins → Import |
| **Figma** | `dist/figma/manifest.json` | Plugins → Development → Import plugin from manifest |
| **MasterGo** | `dist/mastergo/manifest.json` | Plugins → Developer Mode → Create / Add plugin |

3. Run the plugin on your canvas. Once the status badge shows **Connected**, keep it open while working with your AI assistant.

---

## Panel Features

- **Design Mode / Code Mode Switch**:
  - **Design Mode**: Allows full AI read/write access on the canvas and copies `jsd://` design references.
  - **Code Mode**: Enables the **read-only canvas guard** (blocks all write requests from AI) and copies `jsd://` node reference URLs tagged with `frontend` and/or `backend` roles for `design-to-code` workflows.
- **Selection Card & One-Click Copy**: Live preview of selected nodes with instant `jsd://` reference copying.
- **Minimized Pet Mode**: Collapse the panel into a compact floating pet (when supported by the host); click it to copy the current selection without expanding the panel.
- **Capabilities Card**: Collapsible matrix displaying core capabilities, platform-specific capabilities, and supported `platformOps`.
- **Live Log Drawer**: Real-time daemon logs with level filtering (`All` includes frame-level debug entries), unread error badge, and offline replay buffer.
- **Settings Menu (`⋯`)**: Interactive onboarding tour, opt-in error telemetry consent, camera lock toggle, light/dark theme switcher, and English/Chinese UI switcher.
- **Upgrade Checker**: Alerts when a newer `text-to-design-ui` or `text-to-design-mcp` release is available.

---

## Troubleshooting

- **Panel does not show "Connected"**: Verify `text-to-design-mcp` is running (either via an active AI session or `npx -y text-to-design-mcp@latest daemon`), then click **Retry** or re-run the plugin.
- **Unsure what your platform supports**: Open the **Capabilities** section in the panel to inspect live platform capabilities and `platformOps`.

---

## Development

Built with **Solid 2**, Tailwind CSS, DaisyUI, and Vite (`vite-plugin-singlefile`). Outputs land in `packages/ui/dist/{jsdesign,figma,mastergo}/` (`ui.html` + `code.js` + `manifest.json`).

```bash
pnpm install
pnpm dev:ui     # Browser HMR preview at http://localhost:5173/ui.html (requires daemon on :47812)
pnpm dev        # Watch-build UI + plugin sandbox scripts for all platforms
pnpm build      # Build self-contained plugin bundles for jsDesign, Figma, and MasterGo
pnpm typecheck  # Typecheck UI + jsDesign/Figma/MasterGo sandbox targets
```

> **Note**: Design host iframes load local single-file bundles and do not support HMR. After `pnpm dev` rebuilds `dist/<platform>/`, re-run or reload the plugin inside the design client.

### Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `TEXT_TO_DESIGN_MCP_PORT` | `47812` | Local WebSocket port matching `text-to-design-mcp` |
