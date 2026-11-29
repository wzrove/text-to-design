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
  <a href="README.md">English</a> | <strong>简体中文</strong>
</p>

**text-to-design** 通过 [Model Context Protocol (MCP)](https://modelcontextprotocol.io/) 将 AI 助手（Claude Code、opencode、Cursor、VS Code 等）直接连接到设计软件画布。用自然语言描述布局、修改样式、导出资源，或将设计稿转为前端/后端代码。

目前支持三个设计平台：
- **即时设计 (jsDesign)**
- **Figma**
- **MasterGo (莫高设计)**

各平台分别构建自包含插件包（`dist/{jsdesign,figma,mastergo}/manifest.json`），按需导入即可接入同一个本地 MCP 后台服务。

---

## 核心功能

- **多平台画布控制**：一套 MCP 覆盖 **即时设计**、**Figma**、**MasterGo**，支持变量、组件属性与变体等平台特有能力。
- **设计模式 / 代码模式**：设计模式完整读写画布；代码模式自动锁定画布只读，一键复制 `jsd://` 引用链接供 AI 生成代码。
- **创作与导入**：支持自动布局、组件、样式、矢量绘制，内置 Iconify / Lucide 图标检索、SVG（代码画图）与 HTML 导入。
- **低上下文与批处理**：默认精简档仅暴露 12 个核心工具（可选 60 工具完整档），支持 `jsd_batch` 多步编排、CLI 批跑与内置设计配方。
- **插件面板与共享常驻服务**：提供实时状态、选中复制、悬浮宠物模式、日志抽屉、亮暗主题、中英切换，多 AI 会话共享同一后台服务。

---

## 快速开始（三步）

整套工具由两部分组成：
1. **后台服务（`text-to-design-mcp`）**：负责在 AI 客户端与设计插件之间通信。
2. **设计插件（`text-to-design-ui`）**：运行在即时设计、Figma 或 MasterGo 中，负责实际操作画布。

### 第一步：注册 MCP 服务

复制下面整段发给任意 AI 助手（Claude Code、opencode、VS Code 等）即可自动完成注册与插件包下载：

```text
请帮我完整安装 text-to-design，并按步骤汇报进度：

1. 注册 MCP 服务：用你工具原生的方式注册一个 stdio MCP server，
   命令 npx -y text-to-design-mcp@latest。

2. 验证后台服务能启动：
   timeout 5 npx -y text-to-design-mcp@latest
   预期输出含 "shim" 或 "daemon"。

3. 下载并解压设计软件插件到用户目录：
   cd ~ && npm pack text-to-design-ui
   mkdir -p text-to-design-plugin
   tar -xzf text-to-design-ui-*.tgz -C text-to-design-plugin --strip-components=1
   （若从源码构建，请复制 packages/ui/dist/ 到 ~/text-to-design-plugin/dist/）

4. 告知我剩余两步手动操作：
   - 在设计软件中导入对应平台的 manifest：
     * 即时设计：插件 → 导入 → ~/text-to-design-plugin/dist/jsdesign/manifest.json
     * Figma：Plugins → Development → Import plugin from manifest → dist/figma/manifest.json
     * MasterGo：插件 → 开发者模式 → 创建/添加插件 → dist/mastergo/manifest.json
     运行插件，确认面板显示「已连接」
   - 重启 AI 会话，调用 jsd_ping 验证连通
```

或手动添加到 MCP 客户端配置：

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

### 第二步：导入并运行插件

从 [GitHub Releases](https://github.com/wzrove/text-to-design/releases) 下载 `text-to-design-ui-v*.zip`（或执行 `npm pack text-to-design-ui`）并解压，导入对应平台的 manifest：

| 平台 | Manifest 路径 | 导入入口 |
| --- | --- | --- |
| **即时设计 (jsDesign)** | `dist/jsdesign/manifest.json` | 插件 → 导入 |
| **Figma** | `dist/figma/manifest.json` | Plugins → Development → Import plugin from manifest |
| **MasterGo** | `dist/mastergo/manifest.json` | 插件 → 开发者模式 → 创建/添加插件 |

回到画布运行插件，面板显示 **已连接** 即就绪。

### 第三步：重启 AI 客户端

重启 AI 会话，让它调用 `jsd_ping` 验证连通并读取当前平台能力表。

---

## 使用示例

- **读取画布**：「读取当前画布选中的内容，总结它的层级结构」
- **绘制界面**：「在画布中心画一张 300×200 的发布页卡片，浅灰背景，使用自动布局排布标题、副标题与主按钮」
- **数据可视化**：「用代码生成季度营收柱状图 SVG 并导入画布」
- **导出图片**：「把选中的按钮以 2 倍图导出为 PNG 到 `/tmp/btn.png`」
- **设计转代码**：将插件面板切换为 **代码模式**，勾选 `frontend` / `backend` 角色，点击 **复制**（或单击最小化宠物），将得到的 `jsd://` 引用链接粘贴给 AI 助手。

---

## CLI 与常驻服务

```bash
# 默认 stdio shim 模式（供 AI 客户端拉起）
npx -y text-to-design-mcp@latest

# 手动启动常驻后台服务（幂等，重复执行安全）
npx -y text-to-design-mcp@latest daemon

# 直接在终端运行 JSON 批量清单（适合上千节点的大规模批改）
npx -y text-to-design-mcp@latest exec calls.json [--dry-run] [--json]

# 注册 / 注销用户级开机自启服务（launchd / systemd --user / 计划任务）
# 需先全局安装（npm i -g text-to-design-mcp）；--dry-run 预览，--force 跳过检查
text-to-design-mcp install-service [--dry-run] [--force]
text-to-design-mcp uninstall-service [--dry-run]
```

---

## 仓库子包

| 子包 | 说明 | 文档 |
| --- | --- | --- |
| `packages/mcp-server` | MCP 服务端（`text-to-design-mcp`）、daemon/shim 生命周期、工具、配方、资源与技能 | [English](packages/mcp-server/README.md) · [中文](packages/mcp-server/README.zh-CN.md) |
| `packages/ui` | 设计软件插件（`text-to-design-ui`），支持 jsDesign / Figma / MasterGo（Solid 2 面板 + 沙箱代码） | [English](packages/ui/README.md) · [中文](packages/ui/README.zh-CN.md) |
| `packages/shared` | 共享契约 Schema、平台能力字典与核心画布引擎 | — |
| `packages/telemetry` | 可选的错误收集后端（Hono + Drizzle + PostgreSQL / Cloudflare Workers） | [English](packages/telemetry/README.md) · [中文](packages/telemetry/README.zh-CN.md) |
| `packages/website` | 项目官网（Solid 2 + Vite） | — |

---

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `TEXT_TO_DESIGN_TOOL_PROFILE` | `compact` | 工具目录档位：`compact`（12 个核心工具）或 `full`（60 个工具），修改后需重启 daemon |
| `TEXT_TO_DESIGN_MCP_PORT` | `47812` | 插件桥接 WebSocket 端口 |
| `TEXT_TO_DESIGN_MCP_HTTP_PORT` | `47820` | shim 与 daemon 内部通信 HTTP 端口 |
| `TEXT_TO_DESIGN_MCP_LOG` | `/tmp/text-to-design-mcp.log` | 常驻服务 JSONL 日志文件路径 |
| `TEXT_TO_DESIGN_MCP_LOG_LEVEL` | `info` | 文件落盘日志级别（`debug`/`info`/`warn`/`error`/`fatal`），不影响面板推送 |
| `TEXT_TO_DESIGN_MCP_MAX_INLINE_DATA_URL_BYTES` | `524288`（512 KB） | `jsd_export` 内联 base64 上限，超限自动落盘返回路径 |
| `TEXT_TO_DESIGN_MCP_MAX_CALLS_FILE_BYTES` | `8388608`（8 MB） | `jsd_batch` 的 `callsFile` 文件体积上限 |
| `TEXT_TO_DESIGN_MCP_MAX_SVG_BYTES` | `4194304`（4 MB） | `jsd_create_svg` 的 SVG 源码体积上限 |
| `TEXT_TO_DESIGN_MCP_MAX_IMAGE_BYTES` | `33554432`（32 MB） | `jsd_fill_image` 的本地图片体积上限 |
| `TEXT_TO_DESIGN_MCP_MAX_TOOL_INPUT_ELEMENTS` | `20000` | 单次 `tools/call` 入参元素数上限（设 `off` 关闭） |

---

## 常见问题与排查

- **AI 提示连不上插件**：检查设计软件内插件面板是否显示 **已连接**；未连接请重新运行插件并重启 AI 会话。
- **面板一直「等待服务」**：daemon 默认由 AI 会话拉起。如需随时在线，可运行 `npx -y text-to-design-mcp@latest daemon` 或用 `install-service` 注册自启。
- **升级后工具签名未更新 / 参数被拒**：AI 客户端在启动时缓存工具 schema，升级或本地重编译后需重启 AI 客户端。
- **日志排查**：
  ```bash
  tail -f /tmp/text-to-design-mcp.log
  jq 'select(.scope == "tool")' /tmp/text-to-design-mcp.log
  ```
  插件面板自带实时日志抽屉（档位切到「全部」可查看帧级 debug 明细）以及可折叠的「能力」区块，展示当前平台的核心能力、差异能力与 `platformOps`。

---

## 开发与构建

环境要求：Node.js `>= 20`、`pnpm`。

```bash
pnpm install        # 安装依赖
pnpm dev            # watch 构建 UI + jsDesign 插件脚本
pnpm dev:ui         # 浏览器内 HMR 预览插件面板（http://localhost:5173/ui.html）
pnpm build          # 构建三平台插件包与 MCP 服务端
pnpm mcp            # 开发期直接用 tsx 启动后台服务
pnpm typecheck      # 全量类型检查
pnpm lint           # 运行 oxlint + oxfmt 检查
pnpm test           # 运行 Vitest 测试
pnpm dev:site       # 启动官网开发服务器
```

### 本地遥测链路（可选）

```bash
cp .env.local.example .env.local
docker compose up -d --build
pnpm --filter text-to-design-mcp build
node packages/mcp-server/dist/index.js daemon
```

错误上报默认**关闭**，需在插件面板 `⋯` 菜单手动开启（或编辑 `~/.text-to-design/consent.json`）。详见 [packages/telemetry/README.zh-CN.md](packages/telemetry/README.zh-CN.md)。

## 开源协议

[MIT](LICENSE) © 2026 wzrove
