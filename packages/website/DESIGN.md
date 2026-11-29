# website 设计 token

真值在 `src/index.css`（`@theme` 与 `:root[data-theme="light"]`），与 `packages/ui/COLORS.md` 保持同一套中性色阶、语义色与节点分类色板。

## 颜色（与 `packages/ui` 对齐）

| token | 暗色（默认） | 亮色 | 用途 |
| --- | --- | --- | --- |
| `ink` | `#161a20` | `#f6f7f8` | 页面底色（亮色 = UI `base-200`） |
| `panel` | `#1c2127` | `#ffffff` | 卡片/面板（= UI `base-100`） |
| `raise` | `#22272e` | `#f0f2f5` | 面板内凸起（代码块、步骤条） |
| `line` | `#343b44` | `#e6e8eb` | 1px 描边、分隔线（= UI `base-300`） |
| `txt` / `body` | `#e5e7eb` / `#d6dbe2` | `#26262b` / `#333333` | 标题与正文（= UI `primary` / `base-content`） |
| `mute` | `#8b949e` | `#64707d` | 次级文本、`mono-label` |
| `primary` | `#e5e7eb`（字 `#16181c`） | `#26262b`（字 `#ffffff`） | 中性实心主按钮（= UI `primary`） |
| `success` | `#34c467` | `#15803d` | 已连接、成功状态、进度完成 |
| `info` | `#5aa9f7` | `#2563eb` | 代码模式只读守卫、选中框、代码标识 |
| `brand` / `coral` | `#8ad654` / `#f76868` | `#3f7a16` / `#d24747` | 仅品牌图形与微弱点缀，不做大面积荧光底 |
| `dot-*` | `#0ea5e9` / `#6366f1` / `#14b8a6` / `#a855f7` / `#22c55e` / `#ec4899` | 同 | 节点类型分类色点（与 UI `SelectionCard` 同源） |

## 结构与视觉原则

- **中性界面 + 精准语义点缀**：主按钮与卡片使用中性灰/近黑实心；状态徽章沿用 UI 的 `border-X/25 bg-X/10 text-X` 淡底公式。
- **画布工程质感**：Hero 演示区与能力 Bento 网格使用 `dot-grid-bg` / `grid-bg`、等宽坐标标签、蓝色画布选中线与四角锚点。
- **区块节奏**：Hero → `01 / Capabilities`（Bento 能力网格 + Design/Code 模式互动切换）→ `02 / Platforms`（三平台导入与能力矩阵）→ `03 / Install`（三步安装 + AI 提示词）→ Footer。
- **动效**：统一 `--ease-soft`，画布演示仍按需异步加载 `gsap`，`prefers-reduced-motion: reduce` 下全部收平。
