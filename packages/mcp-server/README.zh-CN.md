# text-to-design-mcp

<p align="center">
  <a href="README.md">English</a> | <strong>简体中文</strong>
</p>

`text-to-design` 的 MCP（Model Context Protocol）后台服务，通过本地 WebSocket 常驻进程连接 AI 助手与 **即时设计 (jsDesign)**、**Figma**、**MasterGo** 插件。

---

## 安装

在 AI 客户端中注册 stdio MCP 服务（无需手动全局安装）：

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

也可全局安装：

```bash
npm i -g text-to-design-mcp
```

随后在设计软件中安装并运行配套插件（`text-to-design-ui`），完整三步指南见[仓库根 README](../../README.zh-CN.md)。

---

## CLI 子命令

```bash
# 默认 stdio shim 模式（由 AI 客户端拉起，自动连接或启动常驻 daemon）
text-to-design-mcp

# 手动启动常驻后台服务（幂等，重复执行安全）
text-to-design-mcp daemon

# 直接执行本地 JSON 批量清单
text-to-design-mcp exec calls.json [--dry-run] [--json]

# 注册 / 注销用户级开机自启服务（launchd / systemd --user / 计划任务）
text-to-design-mcp install-service [--dry-run] [--force]
text-to-design-mcp uninstall-service [--dry-run]
```

## 升级

新版启动时若检测到旧版常驻 daemon，会自动关停并替换为新版。仅从不支持自动替换的极旧版本升级时，需手动清理一次：

```bash
pkill -f text-to-design-mcp
```

---

## 工具目录档位（`TEXT_TO_DESIGN_TOOL_PROFILE`）

通过 MCP 服务配置的 `env` 设置：

- **`compact`（默认）**：公开 **12** 个核心工具：
  - 连接与读取：`jsd_ping`、`jsd_get_page`、`jsd_get_selection`、`jsd_find`、`jsd_list_fonts`
  - 引用与媒体：`jsd_copy`、`jsd_export`、`jsd_search_icons`
  - 引导与编排：`jsd_list_prompts`、`jsd_get_prompt`、`jsd_describe_tools`、`jsd_batch`
  - 其余画布绘制、样式、节点、组件与平台特有操作统一经 `jsd_batch` 提交（单步也可提交）；按需调用 `jsd_describe_tools`（按 `group`/`query` 或最多 3 个 `names`）查询完整输入 schema、结果键与风险注解。
- **`full`**：兼容档，直接公开全部 **60** 个工具，包含旧版聚合入口 `jsd_manage_nodes` 与 `jsd_manage_components`。

```json
{
  "TEXT_TO_DESIGN_TOOL_PROFILE": "full"
}
```

> 档位在常驻 daemon 启动时确定；修改后需重启 daemon 并重连 AI 客户端。

---

## 工具分组清单（共 60 个）

| 分组 | 工具 |
| --- | --- |
| `session` | `jsd_ping`、`jsd_get_page`、`jsd_get_selection`、`jsd_copy`、`jsd_find`、`jsd_list_fonts` |
| `create` | `jsd_create_frame`、`jsd_create_rectangle`、`jsd_create_text`、`jsd_create_ellipse`、`jsd_create_line`、`jsd_create_polygon`、`jsd_create_star`、`jsd_create_vector`、`jsd_create_group`、`jsd_create_boolean_operation` |
| `nodes` | `jsd_select_nodes`、`jsd_delete_node`、`jsd_clone_node`、`jsd_group_nodes`、`jsd_ungroup_nodes`、`jsd_flatten_nodes`、`jsd_outline_stroke`、`jsd_reparent_nodes`、`jsd_repair_nodes`、`jsd_manage_nodes`* |
| `components` | `jsd_create_component`、`jsd_create_instance`、`jsd_detach_instance`、`jsd_import_component`、`jsd_swap_component`、`jsd_set_instance_properties`、`jsd_combine_as_variants`、`jsd_copy_overrides`、`jsd_apply_overrides`、`jsd_sync_overrides`、`jsd_manage_components`* |
| `props` | `jsd_set_fill_color`、`jsd_set_stroke`、`jsd_set_cornerRadius`、`jsd_set_text`、`jsd_move_node`、`jsd_resize_node`、`jsd_set_layout`、`jsd_set_effects`、`jsd_set_visibility`、`jsd_rename_node`、`jsd_set_shape` |
| `media` | `jsd_create_svg`、`jsd_create_icon`、`jsd_search_icons`、`jsd_html_to_design`、`jsd_export`、`jsd_fill_image` |
| `styles` | `jsd_create_style`、`jsd_delete_style` |
| `guidance` | `jsd_list_prompts`、`jsd_get_prompt`、`jsd_describe_tools` |
| `platform` | `jsd_platform_op`（Figma 变量/样式/组件属性；MasterGo 变量/组件属性/集合级变体管理） |
| `orchestration` | `jsd_batch`（顺序编排、`{{step.field}}` 占位符、`callsFile` 大清单、几何漂移复核） |

\* 仅在 `full` 兼容档保留的旧聚合入口。

---

## 配方 Prompt（`prompts/list`）

调用期按当前平台动态裁剪的操作手册：

| Prompt | 用途 |
| --- | --- |
| `design-strategy` | 设计策略总纲：命名、层级、间距字号阶梯与出错回滚 |
| `auto-layout` | 自动布局主路径、尺寸模式、约束与验收坑点 |
| `text-replace-strategy` | 大改文案：克隆留底、语义分块、批量替换与导出复核 |
| `variant-sync` | 批量将源实例样式/文案同步到多个同类实例 |
| `variable-binding` | 平台感知的变量创建、绑定与回读复核 |
| `variant-set` | 变体集构建（原位合并、MasterGo 集合级操作或多主件兜底） |
| `component-property` | 跨平台组件属性定义与设值 |
| `html-to-design` | HTML 转设计节点与保真度取舍 |
| `chart-by-code` | 代码生成 SVG 数据可视化并通过 `jsd_create_svg(svgPath)` 导入 |
| `icon-grid` | 检索 Iconify / Lucide 图标并排布为自动布局网格 |
| `script-ops` | 脚本化批量调用纪律，压缩工具往返与上下文占用 |

---

## 只读资源（`resources/list`）

资源目录恒定列出（插件离线时实时画布资源会快速报错提示离线，本地配方/契约资源离线可读）：

| 资源 URI | 内容 |
| --- | --- |
| `jsd://page` | 当前页顶层节点几何 + 可复用设计系统资源清单（组件、变体集、样式、变量） |
| `jsd://canvas/selection` | 当前选中节点序列化树（`depth=2`） |
| `jsd://canvas/selection{+query}` | 解析 `jsd_copy` 生成的整组节点引用链接，按显式 ID 补读 |
| `jsd://node/{id}` | 按 ID 读取节点序列化结构 |
| `jsd://fonts` | 可用字体族与字型首页（搜索或翻页请用 `jsd_list_fonts`） |
| `jsd://styles` | 当前文档本地可复用样式（`PAINT`/`TEXT`/`EFFECT`/`GRID`） |
| `jsd://platform/state` | daemon 缓存的平台状态与能力表（不发插件请求） |
| `jsd://recipes` / `jsd://recipes/{id}` | 离线可读的多步配方索引与正文（与 `canvas` 技能同源） |
| `jsd://code` / `jsd://code/{entry}` | 离线可读的 `design-to-code` 契约入口与附录（`SKILL.md`、`data-contract`、`frontend`、`backend`、`integration`、`script-generation`） |

---

## 工作原理

- 单一常驻 **daemon** 持有与设计插件的本地 WebSocket 通道（`:47812`）以及内部 HTTP 端口（`:47820`）。
- 每个 AI 会话拉起轻量级 stdio **shim** 转发请求至 daemon，多会话可并发共享同一个插件连接。
- 结构化 JSONL 日志写入 `TEXT_TO_DESIGN_MCP_LOG`（`/tmp/text-to-design-mcp.log`），并实时推送至插件面板的日志抽屉。

## 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `TEXT_TO_DESIGN_TOOL_PROFILE` | `compact` | `compact`（12 工具）或 `full`（60 工具） |
| `TEXT_TO_DESIGN_MCP_PORT` | `47812` | 插件 WebSocket 桥接端口 |
| `TEXT_TO_DESIGN_MCP_HTTP_PORT` | `47820` | 内部 shim ↔ daemon HTTP 端口 |
| `TEXT_TO_DESIGN_MCP_LOG` | `/tmp/text-to-design-mcp.log` | JSONL 日志文件路径 |
| `TEXT_TO_DESIGN_MCP_LOG_LEVEL` | `info` | 文件落盘级别（`debug`/`info`/`warn`/`error`/`fatal`） |
| `TEXT_TO_DESIGN_RESOURCE_FONTS_TTL_MS` | `3600000` | `jsd://fonts` 客户端缓存提示时长 |
| `TEXT_TO_DESIGN_RESOURCE_DOCUMENT_TTL_MS` | `30000` | `jsd://page` / `jsd://styles` 客户端缓存提示时长 |
| `TEXT_TO_DESIGN_TELEMETRY_URL` | 构建期注入 | 可选错误上报端点 |
| `TELEMETRY_API_KEY` | 构建期注入 | 可选错误上报密钥 |

## 开发与构建

```bash
pnpm install
pnpm mcp        # 使用 tsx 直接从 TS 源码运行
pnpm build      # 构建产物并生成别名表与技能目录
pnpm typecheck  # 类型检查
```
