# InsightChat 设计系统迁移记录

InsightChat 原先在《主题表.md》中汇总颜色、组件规范和界面经验。迁移以当时工作区的完整文档为准，包含尚未提交的文档更新。本文记录拆分后的对应关系，供 InsightChat 维护旧主题和迁移组件时查阅。

Git 历史中的《主题表.md》可用于核对迁移前的色彩和图标规则。当前共享规则以 MS Tools Design System 为准。[设计系统仓库](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem)

| 原表内容 | 新位置 |
| --- | --- |
| 三套主题、基础色、透明档、语义色、分隔线和边框 | [主题配置](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/themes/manifest.json)、[主题 CSS](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/themes/index.css)、[语义色规范](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/principles/semantic-tokens.md) |
| 代码字体、图标与界面文案 | [字体](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/principles/typography.md)、[图标](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/principles/icons.md)、[界面文案](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/principles/interface-copy.md) |
| 主窗口和弹窗背板、滚动条 | [窗口背板](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/shell/spec.md)、[滚动条](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/scrollbars/spec.md) |
| 次要按钮、危险按钮、文档卡片、智能炫彩边框 | [按钮](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/buttons/spec.md)、[文档卡片](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/document-card/spec.md)、[智慧能力修饰卡片](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/capability-card/spec.md) |
| 助手输入框、问题气泡、欢迎引导、品牌标签与目录单选 | [智能对话输入框](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/composer/spec.md)、[问题气泡](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/question-bubble/spec.md)、[引导卡](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/guide-card/spec.md)、[标签](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/tags/spec.md)、[Radio 单选框](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/selection/spec.md) |
| 时间线、图表与内存色板 | [色板规范](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/components/palettes/spec.md)、[色板样式](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/themes/palettes.css)、[内存图迁移基线](https://github.com/LoveBearandDonkey/MS-Tools-DesignSystem/blob/HEAD/docs/memory-palette-baseline.md) |

## 依赖边界

- InsightChat 的运行时 token 和行为来自自己的 `app/chat.css`、`app/timeline-swim.css`、`app/memory-viz/host.css`、滚动条脚本及 `demo/agent-themes.css`。Demo 的内嵌两页仍经由原有生成和指纹校验流程交付。
- MindSpeed 的 Constraint Lens 原型和 Profiler 实验台曾在文档或注释里引用旧主题表，运行时各自加载项目内的样式。
- MS Tools Design System 自行打包其 CSS、示例和模块。InsightChat 可固定设计系统版本，并按需分批接入。

## 兼容映射

| 主题 | 旧 `data-theme` | 旧 `data-brand` | 共享主题 `data-ms-theme` |
| --- | --- | --- | --- |
| 计算（默认） | `light` | `calc` | `calc` |
| 新无限 | `light` | 缺省 | `infinite` |
| 追光 | `dark` | 缺省 | `chase` |

旧的主题顺序为计算、新无限、追光。计算和新无限使用太阳图标，追光使用月亮图标。预览链接接受 `?theme=calc|infinite|chase`，并将旧值 `light` 和 `dark` 映射至计算与追光。

共享组件使用 `.msds-*` 类名。宿主旧选择器及当前色彩规则可查相应组件规范和语义色规范。
