# Demo 上游页面同步

Demo 从各上游仓库生成嵌入快照。

| 上游来源 | Demo 同源快照 |
| --- | --- |
| `apps/web/prototypes/constraint-lens.html` | `demo/vendor/constraint-lens/index.html`，以及自动生成的五轮映射 |
| 基线 `config-relation-plane-mindspeed-config-mcp.html`、MCP UI 适配器、计算核心、契约与构建文件 | `demo/vendor/mindspeed/index.html`，使用浏览器本地计算版完整包 |
| `AI-Development-Toolchain/FSDP Turbo/01-策略地图.html` | `demo/vendor/fsdp-strategy-map/index.html`，通过适配器隐藏页头并将所选方案回填聊天 |
| `AI-Development-Toolchain/msProf/性能采集实验台.html` 和采集计算、脚本生成、视图图片等依赖 | `demo/vendor/msprof/`，复用 msModeling 快照中的同版主题。由 `msprof-webview.js` 和 `msprof-webview.css` 实现与 FSDP 策略地图一致的侧栏折叠 |
| `AI-Development-Toolchain/msModeling` 的部署方案评估、硬件画像和页面依赖 | `demo/vendor/msmodeling/`，嵌入时隐藏上游页头，由宿主接收选中的实验计划 |

工作台不能直接复制基线 HTML：真正嵌入的是经过适配、打包的自包含页面。源指纹覆盖基线目录、UI 适配器、config-core、contracts、构建配置和依赖锁文件。修改其中任意文件后，旧的工作台包即使自身 SHA-256 正确，也会被判为过期。

## 本地使用

在 InsightChat 根目录运行 `npm run preview:demo`。启动前同步资源，随后每 1.5 秒检测源文件和目标快照。工作台过期时自动调用上游 `package-github-pages.ps1`，打包后恢复正常 MCP App 资源，再同步 Demo；本预览服务器持有的旧 MCP stdio 连接也会关闭，下次请求从新源码启动，避免页面更新而计算进程仍是旧版本。

从欢迎页发起 FSDP Turbo 或 msModeling 实时问答，或重新点击回复里的工具链接时，WebView 会重新检查 GitHub Pages 上的发布版本。实时回复使用同一份页面在浏览器里计算的结果。线上访问失败、接口不兼容或计算超时，会使用随包快照。编辑器标签切换会保留当前页面和操作状态。

继续使用 VS Code Live Server 时，在终端保持 `npm run watch:demo-assets` 运行。Live Server 本身不执行 Node 同步脚本；没有运行监听器时，刷新页面不能保证同步。

也可手动执行：

```powershell
npm run sync:demo-assets
npm run verify:demo-assets
```

默认读取同级 `../mindspeed-config-mcp` 和 `../AI-Development-Toolchain`。其他位置分别用 `MINDSPEED_CONFIG_MCP_ROOT` 和 `AI_DEVELOPMENT_TOOLCHAIN_ROOT` 指定。工作台重建依赖已安装的上游依赖和 Windows PowerShell 打包器。源仓库、依赖缺失或构建失败时返回错误。静态包包含预览所需的本地资源。

## 发布检查

`npm run package:demo` 先核对快照的内容与上游源码。遇到过期、缺失或内容损坏会返回非零退出码，并保留上一次有效输出。检查通过后生成 `dist/demo-pages/`，包含 `/demo/index.html`、本地 iframe 资源和图标。用该目录作为静态站点发布根目录。

`.github/workflows/demo-assets.yml` 在 main 推送、PR 和手动执行时，检出工作流里固定的两个上游 Git 提交并执行发布检查。检查成功后上传 `verified-demo-pages`。主仓库的每日定时检查使用两个上游仓库的 `main` 分支，用于发现快照过期或适配器不兼容。

升级上游依赖时，先推送上游修改，在本地检出准备使用的上游提交，再运行 `npm run sync:demo-assets` 和 `npm run verify:demo-assets`。用各上游仓库 `git rev-parse HEAD` 的完整提交 SHA 更新工作流里的固定版本，将版本、生成的快照及需要的适配器改动提交到同一个 PR。

默认只检查和制备产物，不自动部署。需要发布时，在 Actions 手动运行此工作流并勾选 `publish`：部署 job 必须等待检查成功，只消费验证后的产物。仓库 Settings → Pages → Source 需使用 GitHub Actions；此代码修改不会擅自更改线上设置。若继续使用 GitHub 的“从分支部署”，它不会等待这个自定义检查，不能宣称已强制拦截旧的分支发布流程。

Pages 的本地校验回退默认使用 Demo 随附的同源工作台包；不再自动优先打开另一仓库的线上页面。显式 `MINDSPEED_DEMO_WORKBENCH_URL` 覆盖仍保留。连接真实 MCP 时使用本地 bridge 或远程服务，腾讯云服务版本仍需单独部署。

请从上游源文件更新 vendor 目录中的快照。约束卡片与工作台使用 Git 属性保存原始字节，msModeling 的文本资源统一按 LF 比对。是否同步以内容指纹为准。
