# DSH-Tavern 设计语言（v3.1）

> 完整原则、色彩/字体/间距/组件/跨层边界与验收清单见 **[`设计语言规范.md`](./设计语言规范.md)**；本文件只做文件分层与令牌速查。

这是 DSH-Tavern 本地界面的唯一设计语言入口，由 `tools/repair-tavern-ui.cjs` 自动同步进 `tavern.css` 并重建 `client.js`。

## 文件分层

| 顺序 | 文件 | 负责 |
| --- | --- | --- |
| 1 | `design-system/tokens.css` | 唯一语义令牌：表面、文字、边框、强调、状态、圆角、间距、字号、控件尺寸、动效、阴影 |
| 2 | `tavern-overrides.css` | 历史页面布局与细节（三区工作台、各页位置、响应式），不再定义新的颜色/圆角常量 |
| 3 | `design-system/components.css` | 标准组件 `.tui-*`，以及旧页面 `.ap-*` / `.dsh-tavern-*` 控件到同一套令牌的兼容桥 |

令牌通过 `--dsw-*`（宿主）→ `--dsh-tavern-*` / `--fork-*` → `--tui-*` 读取，不在页面里另起一套变量。旧别名（`--wb-*`、`--fs-panel-*`、`--tavern-side-panel-*`、`--dsh-tavern-panel-*`）已经指向 `--tui-*`。

## 令牌速查

- 颜色：`--tui-color-bg / canvas / surface / surface-muted / control-bg / hover`
- 文字：`--tui-color-ink / ink-2 / ink-3`
- 边框与强调：`--tui-color-border / border-strong / accent / accent-hover / accent-soft / accent-border`
- 状态：`--tui-color-success / warning / danger / info` 及对应的 `*-soft`、`*-border`
- 圆角：`--tui-radius-xs(6) / sm(8) / md(10) / lg(12) / xl(16) / pill`
- 间距：`--tui-space-1(2px)` 到 `--tui-space-10(24px)`
- 字号：`--tui-text-xs(11) / sm(12) / base(13) / md(14) / lg(16) / xl(18) / 2xl(20)`
- 控件高度：`--tui-control-xs(28) / sm(30) / md(34) / lg(40)`；≤1023px 或触控设备自动提升为 36 / 40 / 44
- 动效：`--tui-motion-fast(120ms) / base(160ms) / slow(240ms)`，`--tui-ease-out / ease-in`
- 焦点：`--tui-focus-ring(2px solid accent)`，偏移 `--tui-focus-offset(2px)`

## 标准组件

- 页面：`.tui-page`、`.tui-page-head`、`.tui-page-title`、`.tui-page-desc`
- 分区：`.tui-section`、`.tui-section-head`、`.tui-toolbar`
- 控件：`.tui-btn`（`--primary` / `--soft` / `--ghost` / `--danger`，`--sm` / `--xs`）、`.tui-icon-btn`
- 表单：`.tui-input`、`.tui-select`、`.tui-textarea`
- 内容：`.tui-card`（`--interactive`）、`.tui-row`、`.tui-tag`（`--accent` / `--success` / `--warning` / `--danger`，`--sm`）、`.tui-empty`
- 容器：`.tui-dialog`

新页面优先直接使用 `.tui-*`；历史页面不必整体重写，控件外观由 `components.css` 的兼容桥统一。

## 规则

1. 新颜色、字号、圆角、间距先看 `tokens.css`，找不到再补令牌，不在页面里写裸值。
2. 页面只负责布局（宽度、网格、折叠、显隐），外观交给组件层。
3. 需要破坏性覆盖历史样式时，提高选择器特异性写进 `components.css`，不要在新页面里再加一层 `v2.xx` 补丁。
4. 动效只过渡颜色/边框/位移/透明度这类反馈，时长走 `--tui-motion-*`，并在 `prefers-reduced-motion` 下自动收短。
5. 新交互必须同时带 `:hover`、`:focus-visible`、`:disabled` 与选中态。