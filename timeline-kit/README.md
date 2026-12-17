# MindStudio Insight Timeline Kit

把完整的 Ascend Profiler 采集目录或单个 `trace_view.json` 交给本地启动器，在浏览器里使用原始 Timeline 和诊断全景。

## GitHub Pages

- [原始 Timeline](https://lovebearanddonkey.github.io/InsightChat/timeline-kit/index.html)
- [诊断全景](https://lovebearanddonkey.github.io/InsightChat/timeline-kit/diagnosis.html)

网页预览使用一份合成的双 Rank 训练采集，支持切换主题、查看诊断证据和回跳事件。示例数据由 `node timeline-kit/tools/build-sample.js` 生成，诊断结果使用本地工作台的规则计算。要打开自己的采集，请按下面的说明启动本地服务。

`npm run package:demo` 会把两个入口及示例数据纳入 Pages 发布包。

## 启动

在 Windows 上使用 Node.js 22.15 或更新版本，以及已安装的 MindStudio Insight。本机用 Insight 26.0.0 验证。无需安装 npm 依赖。以下命令从 InsightChat 仓库根目录执行。

```powershell
cd timeline-kit
node server.js --run 'D:\profiling\level2'
```

打开终端输出的 `http://127.0.0.1:<端口>/`。保持终端运行，按 `Ctrl+C` 关闭服务。传入 `trace_view.json` 文件路径可单独查看该文件。查看完整多卡数据时，传入共同的采集根目录。

也可以用 VS Code Live Server 打开 `index.html`。先运行上面的命令，等终端输出 Timeline 地址后，再刷新 Live Server 页面。页面会从 `timeline.local.json` 读取最近启动的 kit 地址并跳转过去。原生解析和查询由 kit 服务处理。

安装目录可通过 `--insight-root 'D:\MindStudio Insight'` 或环境变量 `MSINSIGHT_HOME` 指定。`--lang enUS` 使用英文界面。原始 Timeline 默认使用暗色主题，诊断全景默认使用追光主题。右上角的下拉框显示当前视图所用的主题，也可用来切换。

## 诊断全景

首次打开原始 Timeline 时，已加载的 Rank 0、1、2、3 默认展开到各自的一级泳道，底部面板默认收起。切换到诊断全景后再返回，保留原始泳道的展开状态。从诊断定位回原始 Timeline 时，保留底部面板的展开状态。

启动后默认打开原始 Timeline，同时在后台读取诊断数据。点击「智能诊断」，时间线会显示三秒的呼吸描边和分区错峰亮起的多色「+」网格，再打开诊断全景。点选标记后，右侧显示当前问题和原始证据。同一位置合并的多个问题可用「上一个」「下一个」依次查看。必要时选择证据并点右上角的「查看原始细节」，同一页会切回原始 Timeline 并定位。用同一位置的「返回诊断全景」继续查看刚才的选中项，筛选、主题和滚动位置在同一页内保留。关闭问题详情后，全景占满可用宽度。旧 `/diagnosis.html` 地址会打开工作台的诊断视图。

侧栏会在后台优先查找当前选中的原始事件。诊断结果来自本地规则。CANN 事件会核对 Trace 与 DB 的名称、时间及可用的关联 ID。点击「查看原始细节」时，如果精确匹配还在进行，Timeline 会先定位到相关泳道和时间范围。之后匹配到唯一事件时，会选中该事件。用户开始操作原始 Timeline 后，后台匹配结果保留给下次打开。

全景泳道高 18 px，灰色横条的深浅表示该像素时间窗的活动覆盖率。一个泳道有多种问题时，按类型拆成等高行，灰色活动横条在第一行显示。开关标注保留泳道结构、当前位置和已打开的问题详情。选择「全部」或指定类型可恢复标注。悬停标记可同时提亮同一问题的证据范围。跨 Rank 到达偏斜在悬停或选中时显示连线，Host 下发间隙在选中时显示连线。

全景顶部的「计算活跃 Rank」按时间窗统计同时有计算活动的平均 Rank 数。共用时间基准的多卡采集可汇总，有计算数据的单卡采集显示 0–1 Rank。右侧切换原始事件时，局部图表会突出选中的事件，并在它的开始时间画定位线。

```powershell
node server.js --run 'D:\Projects\ProfilingTest\level2' --aligned-clocks --keep-launch-url
```

`--keep-launch-url` 适用于并行实验，保留 Live Server 当前使用的启动地址。确认多卡使用共同时间基准之后再加 `--aligned-clocks`。缺少该参数时，每份 Trace 采用自己的时间原点，跨 Rank 到达偏斜检查关闭。

同时预览两份采集时，分别启动两个服务，给训练采集加 `--workload training`，给推理采集加 `--workload inference --keep-launch-url`。可分别用 `--port 8623` 和 `--port 5528` 保留常用地址。两份采集都就绪后，刷新工作台即可在顶部切换。同一个工作台里的「原始 Timeline」和「诊断全景」仍使用当前采集。

诊断后台读取采集目录中的 Ascend `trace_view.json` 和可选的 `communication.json`，单个 Trace 上限 256 MiB。没有可用文本 Trace 的卡从对应单卡 Profiler DB 读取轨道和未掩盖通信。泳道标题会注明 Trace 或 DB。推理请求级规则、快慢卡根因与 InsightChat 工作台接入见 [诊断规则](DIAGNOSIS-RULES.md)。

已用本机两份采集验证

| 采集 | 实验结果 |
| --- | --- |
| `D:\Projects\ProfilingTest\level2`，Step 13，Rank 0 / 2 来自文本 Trace，Rank 1 / 3 来自 DB | 40 个通信未掩盖区间，其中 18 个来自补入的 DB。文本 Trace 找到 10 个通信等待、5 个跨 Rank 到达偏斜候选和 219 个 Host 下发间隙候选。最大到达差 157.697 ms，对应 Rank 0 等待、Rank 2 晚到的一个 P2P 实例。 |
| `D:\Projects\ProfilingTest\eta_eager_l1` 的单文件 Trace，采集集的 `prompt.md` 将其列为推理任务 | 1,955 个 Host 下发间隙候选，最长 72.179 ms。选中即可核对 Free、同一 connection ID 的 launch 与下一 Device 任务。 |

诊断页使用 MS Tools Design System v0.1.4（`33310d8767589ceceb6501155d9d582983142ee0`）的主题 token、按钮和原生滚动条样式。验证了追光、计算、新无限、窄屏布局、键盘选中、筛选和证据跳转。

诊断类别色从设计系统的主题强调色和色板派生。描边、图例和填充共用类别色，详情标题和区间内数字在浅色主题用较深的同色文字，在追光主题用较亮的同色文字。

## 代码入口

| 文件 | 职责 |
| --- | --- |
| [index.html](index.html) | Timeline 工作台，包含原始与诊断视图。 |
| [src/render.js](src/render.js) | `mountTimeline()` 挂载原版 Timeline，提供页签需要的宿主消息。 |
| [server.js](server.js) | 复制当前安装版的 Timeline 资源到 `vendor/`，复制输入到临时目录，启动原生 `profiler_server.exe` 与本地 HTTP 服务。 |
| [src/profiler.js](src/profiler.js) | 维护原生 Profiler 的 WebSocket，转发查询并回放解析事件。浏览器刷新时复用同一次导入。 |
| [src/diagnosis.js](src/diagnosis.js) | 诊断全景与问题详情。 |
| [src/diagnosis-analysis.js](src/diagnosis-analysis.js) | 轨道提取、通信实例核对、标注生成，按同一启动会话缓存结果。 |

泳道树、时间轴、缩放与框选、搜索、连线和底部详情使用安装版的同一套组件。源码入口在 MindStudio Insight 上游的 `modules/timeline/src/pages/SessionPage.tsx` 和 `modules/timeline/src/components/ChartContainer/ChartContainer.tsx`。`vendor/` 是可重新生成的构建产物，原生后端从匹配的 Insight 安装目录加载。「在通信中查找」等跨页签操作仍需桌面应用。

目录识别、Trace 解析及 DB 查询沿用 Insight 后端。包含多卡 DB 与部分 Trace JSON 的目录按原生后端的选择规则处理。启动器使用采集目录的临时副本，复制 SQLite 的 WAL 内容，由 SQLite 自行生成 SHM。正常退出时删除临时副本。建议传入已经采集结束的落盘目录。
