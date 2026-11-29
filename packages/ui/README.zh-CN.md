# text-to-design-ui

<p align="center">
  <a href="README.md">English</a> | <strong>简体中文</strong>
</p>

**text-to-design** 的配套设计软件插件，支持 **即时设计 (jsDesign)**、**Figma** 与 **MasterGo**。通过本地 WebSocket 连接 `text-to-design-mcp` 后台服务，在画布上执行 AI 的读写与导出操作。

---

## 前提

请先安装并注册后台服务 `text-to-design-mcp`，完整三步安装指南见[仓库根 README](../../README.zh-CN.md)。

## 安装插件

1. 从 [GitHub Releases](https://github.com/wzrove/text-to-design/releases) 下载 `text-to-design-ui-v*.zip`（或运行 `npm pack text-to-design-ui`）并解压，内含自包含的 `dist/` 目录。
2. 打开对应设计客户端，导入该平台的 manifest：

| 平台 | Manifest 路径 | 导入入口 |
| --- | --- | --- |
| **即时设计 (jsDesign)** | `dist/jsdesign/manifest.json` | 插件 → 导入 |
| **Figma** | `dist/figma/manifest.json` | Plugins → Development → Import plugin from manifest |
| **MasterGo** | `dist/mastergo/manifest.json` | 插件 → 开发者模式 → 创建/添加插件 |

3. 回到画布运行插件，面板状态显示 **已连接** 即就绪。使用 AI 时保持插件运行即可。

---

## 面板功能

- **设计模式 / 代码模式切换**：
  - **设计模式**：允许 AI 完整读写画布，并复制设计态 `jsd://` 节点引用。
  - **代码模式**：启用**画布只读守卫**（拒绝 AI 的一切写操作），并复制带 `frontend` / `backend` 角色标签的 `jsd://` 引用链接，配合 `design-to-code` 技能写代码。
- **选中卡片与一键复制**：实时预览当前选中节点，一键复制 `jsd://` 引用链接。
- **最小化宠物模式**：宿主支持改窗时可将面板收起为悬浮宠物，单击宠物即可按当前模式复制选中节点。
- **能力区块**：可折叠展示当前平台的核心能力、平台差异能力与 `platformOps` 名单。
- **实时日志抽屉**：实时推送 daemon 日志，支持按级别过滤（切到「全部」可见帧级 debug 明细）、未读错误计数与离线缓冲回放。
- **二级菜单（`⋯`）**：功能引导、错误上报同意开关、相机锁、亮暗主题与中英语言切换。
- **升级提示**：检测到 `text-to-design-ui` 或 `text-to-design-mcp` 新版本时自动提示。

---

## 常见问题

- **面板未显示「已连接」**：确认 `text-to-design-mcp` 正在运行（已开启 AI 会话或执行 `npx -y text-to-design-mcp@latest daemon`），点击 **重试** 或重新运行插件。
- **不确定当前平台支持什么**：展开面板中的「能力」区块查看实时能力表与平台特有操作。

---

## 开发与构建

基于 **Solid 2**、Tailwind CSS、DaisyUI 与 Vite（`vite-plugin-singlefile`）构建，产物输出至 `packages/ui/dist/{jsdesign,figma,mastergo}/`（含 `ui.html`、`code.js` 与 `manifest.json`）。

```bash
pnpm install
pnpm dev:ui     # 浏览器内 HMR 预览（http://localhost:5173/ui.html，需 daemon 在 47812 运行）
pnpm dev        # 监听文件变化，自动重建三平台 UI 与沙箱脚本
pnpm build      # 构建 jsDesign / Figma / MasterGo 自包含插件包
pnpm typecheck  # 检查 UI 与三平台沙箱目标类型
```

> **提示**：设计客户端插件面板加载的是本地单文件，不支持 iframe HMR。`pnpm dev` 重建产物后，需在设计客户端内重新运行或重载插件。

### 环境变量

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `TEXT_TO_DESIGN_MCP_PORT` | `47812` | 插件桥接 WebSocket 端口（需与 `text-to-design-mcp` 一致） |
