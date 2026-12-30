# InsightChat 项目规则

## 应用名称

- 在本项目中，用户说的 `msAgent`、`MS Agent` 或 `MindStudio Agent` 都指 **X Agent**。界面显示 `X Agent`，原有 `?app=msagent` 深链和内部标识保持兼容。

## MS Tools 设计系统

- 新建或修改页面、主题或 UI 组件时，先读取 `.agents/skills/ms-tools-design-system/SKILL.md`，按其中的流程实现和验收。

## Demo 上游页面同步

- `demo/vendor/constraint-lens/` 与 `demo/vendor/mindspeed/` 为生成资源，不手工维护界面代码。
- 修改两个上游页面、工作台 UI 适配器或计算依赖后，在 InsightChat 执行 `npm run sync:demo-assets` 和 `npm run verify:demo-assets`。
- 本地 Demo 使用 `npm run preview:demo`，会同步并监听；使用 Live Server 时保持 `npm run watch:demo-assets` 运行。
- 发布包只能通过 `npm run package:demo` 生成，检查失败时修复并重新同步，不能绕过源码指纹检查。
- 上游缺失、构建或校验失败须明确报告，不能把旧快照称为最新；线上服务与静态快照分别发布。

## Demo 录屏

- 当用户给出网页链接或 HTML 文件路径并要求准备录屏时，执行 `npm run record:demo -- "<链接或路径>" --size <宽x高>`。原样使用用户指定的宽高。用户要求按屏幕取最大 16:9 时用 `--size screen-16:9`，未指定尺寸时采用默认的 1920×1080。
- 准备好 OBS 和页面后，由用户手动开始录制。使用说明见 [Demo 录屏](tools/demo-recording.md)。
