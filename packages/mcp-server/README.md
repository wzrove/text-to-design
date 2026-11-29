# text-to-design-mcp

<p align="center">
  <strong>English</strong> | <a href="README.zh-CN.md">简体中文</a>
</p>

MCP (Model Context Protocol) server bridging AI assistants to the **text-to-design** plugin across **jsDesign (即时设计)**, **Figma**, and **MasterGo** via a local WebSocket daemon.

---

## Installation

Register the stdio MCP server in your AI client (no global install required):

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

Or install globally:

```bash
npm i -g text-to-design-mcp
```

Then install and run the companion plugin (`text-to-design-ui`) in your design tool. See the [root README](../../README.md) for the full 3-step setup guide.

---

## CLI Commands

```bash
# Default stdio shim mode (auto-spawns or connects to the shared daemon)
text-to-design-mcp

# Start the persistent background daemon (idempotent)
text-to-design-mcp daemon

# Execute a JSON batch manifest directly from disk
text-to-design-mcp exec calls.json [--dry-run] [--json]

# Register / remove OS startup service (launchd / systemd --user / Task Scheduler)
text-to-design-mcp install-service [--dry-run] [--force]
text-to-design-mcp uninstall-service [--dry-run]
```

## Upgrades

Newer versions automatically replace an older running daemon on startup. If upgrading from a very old version without auto-replacement, stop the old process once:

```bash
pkill -f text-to-design-mcp
```

---

## Tool Profiles (`TEXT_TO_DESIGN_TOOL_PROFILE`)

Configure via MCP server `env`:

- **`compact` (default)**: Exposes **12** core tools:
  - Session & Read: `jsd_ping`, `jsd_get_page`, `jsd_get_selection`, `jsd_find`, `jsd_list_fonts`
  - References & Media: `jsd_copy`, `jsd_export`, `jsd_search_icons`
  - Guidance & Orchestration: `jsd_list_prompts`, `jsd_get_prompt`, `jsd_describe_tools`, `jsd_batch`
  - All drawing, styling, node, component, and platform-specific operations run through `jsd_batch` (even single steps). Use `jsd_describe_tools` with `group`/`query` or `names` (up to 3) to inspect full input schemas, result keys, and risk hints on demand.
- **`full`**: Compatibility profile exposing all **60** tools directly, including legacy `jsd_manage_nodes` and `jsd_manage_components` entrypoints.

```json
{
  "TEXT_TO_DESIGN_TOOL_PROFILE": "full"
}
```

> The profile is fixed when the shared daemon starts. Restart the daemon and reconnect your AI client after changing it.

---

## Tool Groups (60 Tools Total)

| Group | Tools |
| --- | --- |
| `session` | `jsd_ping`, `jsd_get_page`, `jsd_get_selection`, `jsd_copy`, `jsd_find`, `jsd_list_fonts` |
| `create` | `jsd_create_frame`, `jsd_create_rectangle`, `jsd_create_text`, `jsd_create_ellipse`, `jsd_create_line`, `jsd_create_polygon`, `jsd_create_star`, `jsd_create_vector`, `jsd_create_group`, `jsd_create_boolean_operation` |
| `nodes` | `jsd_select_nodes`, `jsd_delete_node`, `jsd_clone_node`, `jsd_group_nodes`, `jsd_ungroup_nodes`, `jsd_flatten_nodes`, `jsd_outline_stroke`, `jsd_reparent_nodes`, `jsd_repair_nodes`, `jsd_manage_nodes`* |
| `components` | `jsd_create_component`, `jsd_create_instance`, `jsd_detach_instance`, `jsd_import_component`, `jsd_swap_component`, `jsd_set_instance_properties`, `jsd_combine_as_variants`, `jsd_copy_overrides`, `jsd_apply_overrides`, `jsd_sync_overrides`, `jsd_manage_components`* |
| `props` | `jsd_set_fill_color`, `jsd_set_stroke`, `jsd_set_cornerRadius`, `jsd_set_text`, `jsd_move_node`, `jsd_resize_node`, `jsd_set_layout`, `jsd_set_effects`, `jsd_set_visibility`, `jsd_rename_node`, `jsd_set_shape` |
| `media` | `jsd_create_svg`, `jsd_create_icon`, `jsd_search_icons`, `jsd_html_to_design`, `jsd_export`, `jsd_fill_image` |
| `styles` | `jsd_create_style`, `jsd_delete_style` |
| `guidance` | `jsd_list_prompts`, `jsd_get_prompt`, `jsd_describe_tools` |
| `platform` | `jsd_platform_op` (Figma variables/styles/component properties; MasterGo variables/component properties/set-level variants) |
| `orchestration` | `jsd_batch` (sequential execution, `{{step.field}}` placeholders, `callsFile`, geometric drift checks) |

\* Legacy aggregate tools available only in `full` profile.

---

## Prompts & Recipes (`prompts/list`)

Platform-aware operational guides injected dynamically based on the active design platform:

| Prompt | Purpose |
| --- | --- |
| `design-strategy` | End-to-end design discipline: naming, hierarchy, spacing/type scales, rollback |
| `auto-layout` | Primary layout workflow, sizing modes, constraints, and verification pitfalls |
| `text-replace-strategy` | Safe bulk copy replacement with clone backup and visual export checks |
| `variant-sync` | Batch-syncing overrides across sibling component instances |
| `variable-binding` | Platform-aware variable creation, binding, and verification |
| `variant-set` | Building variant sets (in-place merge, MasterGo set-level ops, or multi-component fallback) |
| `component-property` | Defining and setting component properties across platforms |
| `html-to-design` | Converting HTML/CSS into design nodes with fidelity guidelines |
| `chart-by-code` | Code-generated SVG data visualizations imported via `jsd_create_svg(svgPath)` |
| `icon-grid` | Searching Iconify / Lucide icons and arranging them in an auto-layout grid |
| `script-ops` | Scripted batch execution discipline to minimize tool round-trips |

---

## Read-Only MCP Resources (`resources/list`)

Resources are always listed (even while the plugin is offline; live canvas reads fail fast with a clear offline message):

| Resource URI | Content |
| --- | --- |
| `jsd://page` | Current page top-level geometry + reusable design system assets (components, variants, styles, variables) |
| `jsd://canvas/selection` | Current selection serialized tree (`depth=2`) |
| `jsd://canvas/selection{+query}` | Resolves `jsd_copy` multi-node reference URLs by explicit IDs |
| `jsd://node/{id}` | Serialized node structure by ID |
| `jsd://fonts` | First page of available font families & styles (use `jsd_list_fonts` for search/pagination) |
| `jsd://styles` | Local reusable styles (`PAINT` / `TEXT` / `EFFECT` / `GRID`) |
| `jsd://platform/state` | Cached platform state & capability tables from the daemon (no plugin round-trip) |
| `jsd://recipes` / `jsd://recipes/{id}` | Offline-readable recipe index & markdown guides (same source as `canvas` skill) |
| `jsd://code` / `jsd://code/{entry}` | Offline-readable `design-to-code` contract (`SKILL.md`, `data-contract`, `frontend`, `backend`, `integration`, `script-generation`) |

---

## Architecture

- A single persistent **daemon** holds the local WebSocket bridge (`:47812`) to the design plugin and an internal HTTP endpoint (`:47820`).
- Each AI client spawns a lightweight stdio **shim** that forwards requests to the daemon, allowing multiple concurrent AI sessions to share one plugin connection.
- Structured JSONL logs are written to `TEXT_TO_DESIGN_MCP_LOG` (`/tmp/text-to-design-mcp.log`) and streamed live to the plugin panel's log drawer.

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `TEXT_TO_DESIGN_TOOL_PROFILE` | `compact` | `compact` (12 tools) or `full` (60 tools) |
| `TEXT_TO_DESIGN_MCP_PORT` | `47812` | Plugin WebSocket bridge port |
| `TEXT_TO_DESIGN_MCP_HTTP_PORT` | `47820` | Internal shim-to-daemon HTTP port |
| `TEXT_TO_DESIGN_MCP_LOG` | `/tmp/text-to-design-mcp.log` | JSONL log file path |
| `TEXT_TO_DESIGN_MCP_LOG_LEVEL` | `info` | File log level (`debug`/`info`/`warn`/`error`/`fatal`) |
| `TEXT_TO_DESIGN_RESOURCE_FONTS_TTL_MS` | `3600000` | Client cache hint TTL for `jsd://fonts` |
| `TEXT_TO_DESIGN_RESOURCE_DOCUMENT_TTL_MS` | `30000` | Client cache hint TTL for `jsd://page` and `jsd://styles` |
| `TEXT_TO_DESIGN_TELEMETRY_URL` | build-time | Optional error telemetry endpoint |
| `TELEMETRY_API_KEY` | build-time | Optional error telemetry bearer key |

## Development

```bash
pnpm install
pnpm mcp        # Run from TypeScript source via tsx
pnpm build      # Build dist bundle + generate aliases and skills
pnpm typecheck  # TypeScript check
```
