# MindStudio Insight Timeline Kit

在 GitHub Pages 上体验时间线和诊断全景，或用本地启动器查看自己的 Ascend Profiler 采集目录或 `trace_view.json`。

## GitHub Pages

- [原始 Timeline](https://lovebearanddonkey.github.io/InsightChat/timeline-kit/index.html)
- [诊断全景](https://lovebearanddonkey.github.io/InsightChat/timeline-kit/diagnosis.html)

打开链接即可体验。Pages 加载与本地 MindStudio Insight 26.0.0 相同的 [原版 Timeline 前端](original/README.md)，回放本地训练页的实际四卡采集。Rank 0–3 全部保留，共 **207,095 个时间线事件、532 条指标泳道和 274 条诊断标注**。采集保留原始泳道结构、事件时长和相对时序，主机名、本地路径及绝对时间已脱敏。在 Timeline 点击「智能诊断」，或直接打开诊断全景。点选标注后，用「定位原始细节」跳回对应事件。

原始视图和诊断视图共用右上角的主题选块。默认「浅色」对应计算主题，「暗色」对应追光主题，也可选「新无限」。切换视图时沿用当前主题。要查看自己的采集，请使用下文的本地启动方式。

点击算子可查看采集记录中的调用连线。在 [InsightChat 工作台](../app/pages/chat.html) 选择 `level2` 后，底栏与 `profile_dir` 共用详情栏和调用链图。点击图中节点会定位到对应泳道。框选一段时间后，可在「选中列表」查看耗时统计和每次调用的明细。静态回放的「系统视图」提供各卡全程综合指标，其他 Profiler 查询需要本地服务。独立打开 Timeline 时保留原版详情栏。

在工作台直接点击算子时，时间线展开当前调用链各端点所在的泳道，并补偿上方泳道的高度变化，让选中块保持原位。若下方空间不足以显示详情栏，底栏保持收起，可点击「调用链」手动展开。拖动时间线、滚动或主动定位后以新位置为准。

调用链节点沿用时间线上对应事件的颜色。没有关联记录的事件显示为单节点。将鼠标移至底栏右侧，点击右上角的「分析调用链」可将当前事件和调用关系填入对话框。框选后，在「选中列表」点击「置入输入框」可按当前排序插入筛选后的全部算子标签。两种操作都保留已有草稿，手动发送后播放 `profile_dir` 的性能诊断演示。

仓库的 Pages 从 `main` 根目录发布。`npm run package:demo` 也会打包两个入口、原版前端、[诊断结果](sample/capture.json)、[泳道回放数据](sample/replay.json)和[调用关系与综合指标](sample/details.json)。使用 [原版前端说明](original/README.md) 中的命令可以重新生成示例。

## 本地启动

在 Windows 上使用 Node.js 22.15 或更新版本，以及已安装的 MindStudio Insight。本机用 Insight 26.0.0 验证。无需安装 npm 依赖。以下命令从 InsightChat 仓库根目录执行。

```powershell
cd timeline-kit
node server.js --run 'D:\profiling\level2'
```

打开终端输出的 `http://127.0.0.1:<端口>/`。保持终端运行，按 `Ctrl+C` 关闭服务。传入 `trace_view.json` 文件路径可单独查看该文件。查看完整多卡数据时，传入共同的采集根目录。

也可以用 VS Code Live Server 打开 `index.html`。启动本地服务后，页面会从 `timeline.local.json` 读取最近的启动地址并跳转过去。如果启动文件不存在，页面会打开与 GitHub Pages 相同的四卡回放。

安装目录可通过 `--insight-root 'D:\MindStudio Insight'` 或环境变量 `MSINSIGHT_HOME` 指定。`--lang enUS` 将内嵌的原版 Timeline 切换为英文。

## 诊断全景

首次打开原始 Timeline 时，已加载的 Rank 0、1、2、3 默认展开到各自的一级泳道，底部详情栏默认收起。点击详情页签可展开，右侧按钮可展开或收起详情栏。切换到诊断全景后再返回，保留原始泳道的展开状态。从诊断定位回原始 Timeline 时，保留底部详情栏的展开状态。

启动后默认打开原始 Timeline，同时在后台读取诊断数据。点击泳道工具栏右侧的「智能诊断」，泳道区会显示四秒的呼吸描边和分区错峰亮起的多色「+」网格，再打开诊断全景。诊断后可用左侧的「原始视图」和「诊断视图」切换。点选标记后，右侧显示当前问题和原始证据。同一位置合并的多个问题可用「上一个」「下一个」依次查看。点击问题详情底部的「定位原始细节」可切回原始视图并定位，再用「诊断视图」继续查看刚才的选中项。筛选、主题和滚动位置在同一页内保留。关闭问题详情后，全景占满可用宽度。旧 `/diagnosis.html` 地址会打开工作台的诊断视图。

侧栏会在后台优先查找当前选中的原始事件。诊断结果来自本地规则。CANN 事件会核对 Trace 与 DB 的名称、时间及可用的关联 ID。点击「定位原始细节」时，如果精确匹配还在进行，Timeline 会先定位到相关泳道和时间范围。匹配到唯一事件后，会高亮它并尽量将它滚到泳道视口中间。滚动范围不足时停在顶部或底部。用户开始操作原始 Timeline 后，后台匹配结果保留给下次打开。

全景泳道高 18 px，灰色横条的深浅表示该像素时间窗的活动覆盖率。一个泳道有多种问题时，按类型拆成等高行，灰色活动横条在第一行显示。再次点击已选中的「全部」或诊断类型会隐藏标注，保留泳道结构、当前位置和已打开的问题详情。悬停标记可同时提亮同一问题的证据范围。跨 Rank 到达偏斜在悬停或选中时显示连线，Host 下发间隙在选中时显示连线。

全景顶部的「计算活跃 Rank」按时间窗统计同时有计算活动的平均 Rank 数。共用时间基准的多卡采集可汇总，有计算数据的单卡采集显示 0–1 Rank。右侧切换原始事件时，局部图表会突出选中的事件，并在它的开始时间画定位线。

```powershell
node server.js --run 'D:\Projects\ProfilingTest\level2' --aligned-clocks --keep-launch-url
```

`--keep-launch-url` 适用于并行实验，保留 Live Server 当前使用的启动地址。确认多卡使用共同时间基准之后再加 `--aligned-clocks`。缺少该参数时，每份 Trace 采用自己的时间原点，跨 Rank 到达偏斜检查关闭。

同时预览两份采集时，分别启动两个服务，给训练采集加 `--workload training`，给推理采集加 `--workload inference --keep-launch-url`。可分别用 `--port 8623` 和 `--port 5528` 保留常用地址。两份采集都就绪后，刷新工作台即可在顶部切换。同一个工作台里的「原始 Timeline」和「诊断全景」仍使用当前采集。

诊断后台读取采集目录中的 Ascend `trace_view.json` 和可选的 `communication.json`，单个 Trace 上限 256 MiB。没有可用文本 Trace 的卡从对应单卡 Profiler DB 读取轨道和未掩盖通信。泳道标题会注明 Trace 或 DB。

## Timeline 诊断模式

[规则文档](DIAGNOSIS-RULES.md) 共列出 **35 项诊断模式**，包括 25 项上游模式和 10 项业界及训练、推理场景补充。其中 5 项已在 Kit 中实现自动标注。完整证据、复核方法和上游来源见规则文档。

当前分析器主要读取计算、通信、设备空窗、CANN 调用和队列事件。已实现的 5 项可以通过现有事件和关联字段，把命中结果落到具体泳道和时间范围。其余模式要视采集情况补齐证据，并为 Kit 实现对应的数据解析、跨轨道关联和基线比较。例如，区分重传、中转和拥塞要读取通信任务及链路计数器，判断 AICPU 或 AI Core 热点要结合算子属性和 PMU，定位推理请求排队要有引擎的请求级打点。部分模式已有上游分析工具可用，详细入口见[规则文档](DIAGNOSIS-RULES.md)。

下表标为「Kit」的数值是当前自动标注的筛选阈值。「上游参考」来自各自的分析场景，应按链路、工作负载和采集条件校准。采用相对比较的条目给出了所需证据和对照基线。

### 已实现的自动标注

| 编号 | 标注 | 触发条件摘要 |
| --- | --- | --- |
| A01 | 通信未掩盖 | 同 Rank 有通算数据，未掩盖通信区间达到 0.5 ms。支持文本 Trace 和 Profiler DB。 |
| A02 | 通信等待 | 文本 Trace 中的 `Notify_Wait` 达到 1 ms。 |
| A03 | 跨 Rank 到达偏斜 | 启用 `--aligned-clocks` 后，通过 `communication.json` 匹配同一通信实例。到达差 ≥ 1 ms，结束时间差 ≤ 0.5 ms 且 ≤ 到达差的 20%，早到侧的 `Notify_Wait` 覆盖至少一半到达差。 |
| A13 | Host 下发间隙 | 设备空窗 ≥ 50 µs，空窗结束与下一设备任务开始相差 ≤ 2 µs。通过 `connection_id` 匹配空窗内唯一的 `Node@launch`，任务开始与 launch 结束相差 ≤ 30 µs。 |
| A15 | Host 同步与空窗 | 设备空窗 ≥ 50 µs，空窗结束与下一设备任务开始相差 ≤ 2 µs，直接 Host 同步 API 覆盖空窗的至少一半。 |

### 上游模式目录（25 项）

| 编号 | 模式 | 检查判据与阈值 |
| --- | --- | --- |
| A01 | 通信未掩盖 | 对齐同 Rank、同窗口的计算和通信，找出未被计算覆盖的通信区间。Kit 标注持续 ≥ 0.5 ms 的区间。 |
| A02 | Notify Wait | 查通信泳道的 `Notify_Wait`。Kit 标注持续 ≥ 1 ms 的等待。定位对端需要有效的 peer 字段和组内 Rank 映射。 |
| A03 | 跨 Rank 到达偏斜 | 同一通信实例早到侧有等待，晚到侧开始更晚且结束接近。Kit 要求时钟对齐、到达差 ≥ 1 ms、结束差 ≤ 0.5 ms 且 ≤ 到达差的 20%、等待覆盖 ≥ 50% 的到达差。 |
| A04 | Host 下发型慢卡（伪快卡） | 上游参考为 Free 占比 > 10% 或远超同组均值，同时本卡计算和通信偏短、对端 Wait 偏长。交叉核对 launch、同步 API 和对端等待。 |
| A05 | 计算型慢卡与负载不均 | 同 step、同并行角色的 Free 短且接近，某 Rank 的计算明显更长。对比算子调用次数和单次耗时，区分负载不均和同算子变慢。 |
| A06 | 慢链路 / 带宽异常 | 排除等待后，比较同通信类型、同组、同包长和同链路的有效带宽。结合链路矩阵及设备计数器复核持续低带宽。 |
| A07 | 重传 | 异常长通信同时出现实例级 `retry` 计数 > 0。大通信耗时约 4 s 以上是上游排查线索，可用作业前后的设备重传计数增量佐证。 |
| A08 | 中转 | 通信实例的 `relay` 指标 > 0，结合通信矩阵核对实际转发路径。作业期间的设备中转计数增量可佐证。 |
| A09 | 拥塞 / 反压 | 多个非小包通信持续明显低于同链路带宽基线。排查重传、中转和小包后，结合设备计数器增量确认。 |
| A10 | 小包通信 | 上游参考为 SDMA < 16 MB 或 RDMA < 1 MB，并核对多次短传输中调度、建链的耗时占比。 |
| A11 | 通算争带宽 | 比较同类型、同包长通信在与内存密集算子重叠和独立运行时的带宽，再核对重叠是否缩短了整体完成时间。 |
| A12 | 通信地址对齐嫌疑 | 非小包 SDMA 带宽极低，传输大小不是 512 字节的整数倍。确认地址未对齐需要实际地址字段。 |
| A13 | Host 下发间隙 | 找空窗后的首个设备任务，再关联同一个 launch。Kit 要求空窗 ≥ 50 µs、空窗结束与任务开始相差 ≤ 2 µs、唯一 `connection_id`、launch 结束与任务开始相差 ≤ 30 µs。 |
| A14 | 下发线程 / 队列阻塞 | 同类 Enqueue、Dequeue 或 launch 的 P95、P99 或最大耗时高于相邻 step 或对照 Rank，并与设备 Free 同窗。结合线程调度和队列状态区分原因。 |
| A15 | 同步截断 | 核对 CANN stream/device 同步与设备空窗的重合部分。Kit 要求空窗 ≥ 50 µs、空窗结束与下一任务开始相差 ≤ 2 µs、同步覆盖空窗 ≥ 50%。 |
| A16 | CPU-only / DataLoader 供给不足 | DataLoader、预处理或其他 Host 工作比对照 step 或 Rank 更久，并与设备缺任务同窗。用 CPU Trace 或框架打点复核。 |
| A17 | GC / 锁 / 内存分配暂停 | 周期性设备 Free 与同一 Host 线程上的 GC、锁等待或分配暂停对齐。核对线程状态、分配事件和计数器。 |
| A18 | 高频小算子 / 融合机会 | 查高频重复短核、接近 kernel 耗时的 launch，或反复出现的 Cast、TransData、Transpose 序列。按调用次数、CPU 下发和设备耗时评估。 |
| A19 | AICPU 回退或热点 | 按 `Task Type` 找 AICPU 算子，与同名算子的耗时、调用频次及支持情况比较。用框架调用链区分计算回退和编排任务。 |
| A20 | 动态 Shape / 同算子变慢 | 以算子名、输入 Shape、dtype、硬件和调用次数分组。与同组耗时基线比较，并核对设备频率。 |
| A21 | AI Core 热点与 No Bound | 先按耗时找 Top 算子，再结合 PMU、流水和内存指标判断受限资源，适用基线随硬件及算子而变。 |
| A22 | Block Dim 可疑 | 把低 AI Core 活跃度或低并行度的区间关联到 kernel 的 Block Dim，比较同类 kernel 在相同负载下的利用率。 |
| A23 | AI Core 频率下降 | 在相同负载基线下，将 AI Core 频率下探与同类算子变慢对齐，结合设备利用率和功耗等证据复核。 |
| A24 | Step / 层漂移和阶段失衡 | Breakdown 上游默认用耗时 > P50 + 3σ 或 > P99 筛异常，CV > 0.20 告警，时间归属缺口 > 5% 另报。集群阶段对比使用偏离 Rank 均值 > 10% 的参考口径。 |
| A25 | 内存峰值 / 扩容 / OOM | 重放分配与释放事件，定位峰值贡献和 Segment 扩容。OOM 结合请求分配量、`device_free` 和 allocator 快照检查。 |

### 业界及训练、推理补充模式（10 项）

| 模式 | 检查判据与阈值 |
| --- | --- |
| 通算掩盖与关键路径 | 在同 Rank、同窗口求计算与通信的重叠时长，除以通信活跃总时长得到覆盖率。沿依赖检查未覆盖通信是否推迟消费方。 |
| 集体通信拖尾 | 按 step、微批、通信组、序号、类型和包长对齐同一次通信。在已对齐时钟下比较最早和最晚 Rank 的到达差、等待时长和结束差，再回看晚到 Rank 的前驱事件。 |
| Launch 饥饿、Host 同步与短核簇 | 从设备空窗和首个恢复任务按 correlation ID 回查 launch、同步、Host 线程和队列深度。用同类 step 的短核频次与 API 耗时作为基线。 |
| PP 气泡与 stage 失衡 | 按 stage、微批和前向/反向阶段对齐，圈出稳态中反复出现的空槽并核对上游 Send/Recv。按同一调度及微批数比较，首尾填充和排空单独统计。 |
| MoE 路由失衡 / EP 尾部 | 按同层、同微批聚合各 Rank 或 expert 的 token 数、dispatch/combine 字节和 GEMM 时长。用同 dtype、Shape 和 token 数的基线区分负载偏斜、链路拖尾和计算变慢。 |
| 训练输入迟供给 | 按 step 对齐 DataLoader、CPU 预处理、H2D 和首个设备事件。把等待数据的空窗与相邻稳态 step 比较，并复核同步、编译和 checkpoint 活动。 |
| 推理请求排队与 TTFT | 按 request ID 计算 `scheduled − queued` 和首 token 延迟（TTFT）。按服务延迟目标或同负载基线找尾部请求，再拆解排队、Prefill 和入口开销。 |
| Prefill 挤占 Decode / ITL 尖峰 | 按 request ID 计算相邻 token 间隔（ITL），把尖峰对齐到同一次引擎迭代里的长 Prefill 或 chunk。与仅 Decode 或同负载、同批次的基线比较。 |
| KV 压力、抢占和重算 | 用请求级事件关联 `PREEMPTED → SCHEDULED`、KV 驱逐、重复 Prefill 和 ITL/TTFT 上升。KV 缓存占用率用于判断整体压力，定位单请求需要引擎打点。 |
| Prefill–Decode 分离交接 | 按请求对齐源端 Prefill 结束、KV 传输、目标端接纳和首个 Decode step。分开计量传输与目标端排队，用相同 KV 字节数、链路和请求档位的基线比较。 |

## 本地采集验证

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
| [diagnosis.html](diagnosis.html) | 直接进入诊断全景。 |
| [src/render.js](src/render.js) | `mountTimeline()` 挂载原版 Timeline，提供页签需要的宿主消息。 |
| [src/replay.js](src/replay.js) | 根据样例的 Profiler 导出数据响应原版组件的泳道、搜索和事件详情查询。 |
| [server.js](server.js) | 复制当前安装版的 Timeline 资源到 `vendor/`，复制输入到临时目录，启动原生 `profiler_server.exe` 与本地 HTTP 服务。 |
| [src/profiler.js](src/profiler.js) | 维护原生 Profiler 的 WebSocket，转发查询并回放解析事件。浏览器刷新时复用同一次导入。 |
| [src/diagnosis.js](src/diagnosis.js) | 诊断全景与问题详情。 |
| [src/diagnosis-analysis.js](src/diagnosis-analysis.js) | 轨道提取、通信实例核对、标注生成，按同一启动会话缓存结果。 |

泳道树、时间轴、缩放与框选、搜索、连线和底部详情使用安装版的同一套组件。源码入口在 MindStudio Insight 上游的 `modules/timeline/src/pages/SessionPage.tsx` 和 `modules/timeline/src/components/ChartContainer/ChartContainer.tsx`。`vendor/` 是可重新生成的构建产物，原生后端从匹配的 Insight 安装目录加载。「在通信中查找」等跨页签操作仍需桌面应用。

目录识别、Trace 解析及 DB 查询沿用 Insight 后端。包含多卡 DB 与部分 Trace JSON 的目录按原生后端的选择规则处理。启动器使用采集目录的临时副本，复制 SQLite 的 WAL 内容，由 SQLite 自行生成 SHM。正常退出时删除临时副本。建议传入已经采集结束的落盘目录。
