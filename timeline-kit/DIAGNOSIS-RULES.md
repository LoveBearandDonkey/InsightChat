# 大模型 Timeline 诊断规则

审计对象为 `D:/Tools/msagent-upstream`，提交 `a6731534ed72657cf864e9b6f3060cc59d139c32`。以下规则以训练、推理执行时间线能还原的现象为范围。上游 Advisor 的功能表共有 **25 项**，包含 **21 项诊断能力**与总览、环境变量建议、Kernel 对比、API 对比四项辅助能力。Advisor 由独立的 `msprof-analyze` 执行。Skill 里既有可读的专家判据，也有脚本落实的分组、统计和取证逻辑。下表按能否定位和验证归并为 **25 个上游诊断模式**，与 Advisor 功能表的计数口径各自独立。

## 上游已有的规则

下表证据路径均相对于上游 `skills/profiler/`。标签可显示现象，根因需满足同一行的交叉证据。

| ID | 模式 | 上游判据与 Timeline 标法 | 上游位置 |
| --- | --- | --- | --- |
| A01 | 通信未掩盖 | 对齐同 Rank、同窗口的 Computing、Communication 和未掩盖通信，圈通信与计算不重叠的区间。用 step 拆解核对是否暴露到执行窗。 | `ascend-cluster-compare/SKILL.md` 阶段 1，`ascend-msprof-analyze-cli/SKILL.md` 集群分析 |
| A02 | Notify Wait | 画出通信 plane 上的等待。需要采集级别支持、有效 peer 字段和组内 Rank 映射，才能连到具体对端。 | `ascend-communication-analysis/SKILL.md` Wait Diagnosis |
| A03 | 跨 Rank 到达偏斜 | 同一通信实例出现开始分散、结束集中且早到方耗时更长的形态。高亮早到侧等待范围，在晚到侧落点。脚本 `strong_wait_like` 等标签提供时序证据。 | `ascend-communication-analysis/scripts/collect_wait_evidence.py`，同 Skill 的 Wait Diagnosis |
| A04 | Host 下发型慢卡（伪快卡） | 某卡 Free 占比 >10% 或远超均值、Compute/Communication 时间偏短，伙伴卡 Wait 长。圈该卡的 Free、launch/sync 与 peer 的 Wait，核对 CANN API 和慢卡汇总。 | `ascend-cluster-fast-slow-rank-detector/SKILL.md` §2–4，`scripts/compare_api_stats.py` |
| A05 | 计算型慢卡与负载不均 | Free 短且均匀，某卡计算明显偏长。相同 step/并行角色内，算子调用次数不同查负载切分，次数相近但单次变慢查动态 Shape、硬件和单算子效率。画同阶段计算尾部。 | `ascend-cluster-fast-slow-rank-detector/SKILL.md` §2–4，`scripts/compare_op_stats.py` |
| A06 | 慢链路 / 带宽异常 | 排除等待后，比同通信类型、组、包长与链路。链路矩阵和通信小任务给出端点、有效字节和传输区间。低带宽先结合小包、竞争和计数器审查。 | `ascend-communication-analysis/SKILL.md` Workflow / Fault-Mode Handbook，`ascend-cluster-fast-slow-rank-detector/SKILL.md` |
| A07 | 重传 | 异常长通信配合实例级 retry 计数，作业前后设备计数器增量可佐证。把重传落到该通信实例。 | `ascend-communication-analysis/SKILL.md` Hardware-related modes |
| A08 | 中转 | 使用实例级 relay 指标及通信矩阵核对路由，在对应传输区间附上路径。 | 同上 |
| A09 | 拥塞 / 反压 | 多个非小包通信持续掉带宽，排查 retry、relay 和小包后，用任务前后设备计数器确认。圈稳定出现的受影响传输窗。 | 同上 |
| A10 | 小包通信 | SDMA <16 MB 或 RDMA <1 MB 为上游常用量级。结合多次小传输和调度/建链占比，画重复短通信簇。 | `ascend-communication-analysis/SKILL.md` Non-hardware modes |
| A11 | 通算争带宽 | 同类同大小通信的带宽在与内存密集计算重叠时下降。高亮交叠区并和未重叠基线比较净收益。 | 同上 |
| A12 | 通信地址对齐嫌疑 | SDMA 非小包、带宽极低且大小无法被 512 整除。先标嫌疑，确认需实际地址。 | 同上 |
| A13 | Host 下发间隙 | 先分 preparation、step 内 Free、tail。step 内空窗结束紧贴下一次 launch/run，且能用同一 task/connection/flow 配对时，连空窗和 launch。队列已有工作时的 launch-to-run 延迟另行解释。 | `ascend-schedule-analysis/SKILL.md` Split Free Time / Interpret Dispatch Geometry |
| A14 | 下发线程 / 队列阻塞 | 同类 Enqueue、Dequeue、launch 的 P95/P99、最大值超出相邻 step 或对照 Rank，并与 Free 同窗。用 Host 切换和队列状态区分调用变慢、队列满和发射线程被干扰。launch 可能嵌在 Dequeue 内。 | `ascend-schedule-analysis/SKILL.md` Check Abnormally Slow APIs / CPU scheduling interference |
| A15 | 同步截断 | CANN stream/device sync 和空窗对齐，回看 `aten::item`、D2H、控制流或 SyncBatchNorm。标同步 API 与 Device 空窗，并检查它等待的设备工作。 | `ascend-schedule-analysis/SKILL.md` Synchronization breaks，`ascend-msprof-analyze-cli/SKILL.md` Advisor |
| A16 | CPU-only / DataLoader 供给不足 | 主下发线程长期处理取数、预处理、日志或 shape/control，Device 缺任务。圈 Host 处理段和对应 Free，比较其他 step/Rank。需 DataLoader 或 CPU trace。 | `ascend-schedule-analysis/SKILL.md` CPU-only work，`ascend-msprof-analyze-cli/SKILL.md` Slow Dataloader |
| A17 | GC / 锁 / 内存分配暂停 | 周期性 Free 和 GC、锁竞争或 allocator 事件对齐。关联 Host 阻塞线程与分配/释放活动，配合 profiler 计数判断。 | `ascend-schedule-analysis/SKILL.md` GC, locks, and allocator effects，`ascend-msprof-analyze-cli/SKILL.md` GC / Memory Operator Issues |
| A18 | 高频小算子 / 融合机会 | 重复短核、launch 耗时接近 kernel 耗时、Cast/TransData/Transpose 等序列与下发压力同时出现。圈簇并保留调用次数和 CPU/NPU 证据，融合收益需验证。 | `ascend-schedule-analysis/SKILL.md` Model-side dispatch pressure，`ascend-computation-analysis/references/fusion_rules.md` |
| A19 | AICPU 回退或热点 | 以 Task Type 和同名算子耗时识别 AICPU 热点，再查框架调用路径与支持情况。圈 AICPU 算子，不将编排用 AICPU 混入计算层回退。 | `ascend-computation-analysis/SKILL.md` Step 5，`ascend-msprof-analyze-cli/SKILL.md` AICPU Issues |
| A20 | 动态 Shape / 同算子变慢 | 对同名算子按输入 Shape、dtype、调用次数和硬件分组，标出超基线的实际事件。相同输入和频率才可继续查性能回退。 | `ascend-computation-analysis/SKILL.md` Step 4–5，`ascend-prof-compare/references/analysis_methodology.md` OperatorCompare |
| A21 | AI Core 热点与 No Bound | 从 Top 算子定位 MatMul/FA 等候选，结合 PMU、流水、内存指标识别受限资源。No Bound 是下钻入口。 | `ascend-computation-analysis/SKILL.md` Step 5，`ascend-msprof-analyze-cli/SKILL.md` AI Core Performance Analysis / Operator No Bound |
| A22 | Block Dim 可疑 | AI Core 活跃度或并行度不足时，将低利用窗口关联到候选 kernel 和 Block Dim，再查负载及核内证据。 | `ascend-computation-analysis/SKILL.md` Step 5，`ascend-msprof-analyze-cli/SKILL.md` Block Dim Issues |
| A23 | AI Core 频率下降 | 在同负载基线下将 AI Core Freq 下探与算子变慢对齐。区分降频相关性与实际根因。 | `ascend-computation-analysis/SKILL.md` Step 5，`ascend-msprof-analyze-cli/SKILL.md` AI Core Frequency Issues |
| A24 | Step / 层漂移和阶段失衡 | breakdown 规则给出的默认异常口径为超过 P50+3σ 或 P99，CV >0.20。校验阶段归属，归属缺口 >5% 需显式提示。cluster compare 的 Stage 偏离均值 10% 是另一口径。 | `msagent-profiler-breakdown/references/check-rules.md`、`scripts/decompose.py`，`ascend-cluster-compare/SKILL.md` |
| A25 | 内存峰值 / 扩容 / OOM | 按内存事件时序重放，展示峰值、峰值贡献分配与 Segment 扩容。OOM 结合 device_free 和 allocator 快照。单独参考时间域内存泳道。 | `ascend-npu-snapshot-analyzer/references/analysis_methodology.md` §4–8 |

`ascend-profiler-data-validation` 负责确认 Text 或 DB 采集齐全。环境变量建议、Affinity API 建议、算子替换和调优脚本可作为命中后的操作入口。规则统计保留采集级别、证据来源、可用 Rank 和缺失输入。上游的 10%、大小及延迟样例阈值都应随场景校准。

## 业界补充和训练 / 推理特有形态

| 模式 | 可执行判据与标注 | 复核与去混淆 | 依据 |
| --- | --- | --- | --- |
| 通算掩盖与关键路径 | 在同 Rank/window 取两类 event 的时间并集，计算 `Comm ∩ Compute` 与 `Comm − Compute`，重叠率用通信活跃时间作分母。对未掩盖区间再查是否延迟了消费方。 | 理想重叠仍可能有带宽抢占。通信区间也可能含 peer 等待。时间相交只描述同窗。 | [PyTorch HTA](https://docs.pytorch.org/tutorials/beginner/hta_intro_tutorial.html) |
| 集体通信拖尾 | 按 step、微批、group、collective sequence、类型与大小对齐，画早到等待带及最晚到达点，回看 late Rank 的前驱。 | 需要时钟对齐和可验证的实例身份。同名事件匹配不足。结束偏斜大时检查通信进度、慢链路或采集缺失。 | [PyTorch HTA](https://docs.pytorch.org/tutorials/beginner/hta_intro_tutorial.html)，[Nsight Systems](https://docs.nvidia.com/nsight-systems/UserGuide/) |
| Launch 饥饿、Host 同步与短核簇 | 先取设备空窗和第一个恢复事件，再按 correlation ID 反查 API、Host 线程、队列深度及同步。连续短核伴大量 API 时以簇为单位标注。 | 设备有积压时长 launch-to-start 可属正常。Host 线程可能等设备完成，需按依赖顺序判因。 | [Nsight Systems 采集后分析规则](https://docs.nvidia.com/nsight-systems/AnalysisGuide/)，[CUDA 开销与时延可视化](https://developer.nvidia.com/blog/understanding-the-visualization-of-overhead-and-latency-in-nvidia-nsight-systems/) |
| PP 气泡与 stage 失衡 | 按 stage、微批和 F/B 分组，给出预期填充/排空边界。圈稳态中反复出现的 stage 空槽及其上游 Send/Recv。 | 和同调度、同微批数基线比较。预期的首尾气泡单列。跨 stage 直接比 kernel 名不可靠。 | [Megatron-LM](https://arxiv.org/abs/2104.04473)，[Zero Bubble Pipeline Parallelism](https://arxiv.org/abs/2401.10241) |
| MoE 路由失衡 / EP 尾部 | 同层、同微批聚合 Rank 或 expert 的 routed token 数、dispatch/combine 字节、expert GEMM 时长。圈负载有偏的 expert 执行区和被延迟的 combine。 | 对比同 dtype/Shape 和同 token 数，拆分路由倾斜、链路偏斜、专家 kernel 劣化。 | [DeepSeek-V3 Technical Report](https://arxiv.org/abs/2412.19437) |
| 训练输入迟供给 | 按 step 对齐 DataLoader、CPU 预处理、H2D 和首个设备工作，定位上一步结束后设备等待数据的窗口。 | 需等待/准备打点或线程状态，排查同步、编译、checkpoint 和正常 step 边界。 | [PyTorch DataLoader 性能指南](https://docs.pytorch.org/tutorials/intermediate/intermediate_data_loading_tutorial.html) |
| 推理请求排队与 TTFT | 按 request ID 画 queued→scheduled。用同源首 token 与调度/Prefill 打点分解 TTFT，圈尾部请求和队列持续上涨区。 | 区分引擎队列、Prefill 开销、入口 tokenization/网络。跨进程时钟需要统一或显式映射。 | [vLLM Metrics Design](https://docs.vllm.ai/en/latest/design/metrics/) |
| Prefill 挤占 Decode / ITL 尖峰 | 同一请求逐 token 比较 ITL，关联同一个引擎迭代中的长 Prefill/chunk 和活跃 Decode 请求。圈尖峰并标注 Prefill 位置。 | 记录 batch/输入 token 数，比较 decode-only 或同负载基线，复核流式输出、调度与抢占。 | [Sarathi-Serve](https://www.usenix.org/conference/osdi24/presentation/agrawal)，[DistServe](https://www.usenix.org/conference/osdi24/presentation/zhong-yinmin) |
| KV 压力、抢占和重算 | 把 `PREEMPTED→SCHEDULED` 连到 request，并标记重复 Prefill、KV 驱逐、cache utilization 和 ITL/TTFT。 | 聚合 Prometheus 可以佐证全局趋势，定位单请求需要 engine 事件。 | [vLLM Metrics Design](https://docs.vllm.ai/en/latest/design/metrics/)，[vLLM Production Metrics](https://docs.vllm.ai/en/latest/usage/metrics/) |
| Prefill–Decode 分离交接 | 画源端 Prefill 结束、KV 传输、目标端 admission 到首个 Decode step，测量 transfer 和调度等待。 | 比同等 KV 字节、链路和请求档位。区分传输、目标队列空窗和跨机时钟误差。 | [DistServe](https://www.usenix.org/conference/osdi24/presentation/zhong-yinmin)，[vLLM Disaggregated Prefilling](https://docs.vllm.ai/en/v0.19.1/features/disagg_prefill/) |

## 实验与向 InsightChat 接入

- [Timeline 工作台](index.html)包含原始与诊断视图。参考 Device Perf Lane 的视觉层级，按 Rank 折叠设备、计算、通信、CANN、框架队列。灰条亮度表示像素内的活动覆盖，原始间隔用于计算。彩色实线标出问题范围和证据关系。悬停时同一问题的证据一起提亮，选择后在侧栏查看局部范围和原始事件。范围结构参考 Perfetto 的时间区间和轨道集合。 [Perfetto UI](https://perfetto.dev/docs/visualization/perfetto-ui)，[Perfetto Timeline Overlays](https://perfetto.dev/docs/contributing/ui-plugins#timeline-overlays)
- 实验自动找 A01 ≥ 0.5 ms、A02 ≥ 1 ms、A03 到达差 ≥ 1 ms、A13/A15 空窗 ≥ 50 µs。A03 需要同一次通信报告里的 step、类型、实例+组 ID、显式启用已对齐时钟、结束偏差 ≤ 0.5 ms 且 ≤ 到达差 20%、早到方 Notify_Wait 覆盖至少一半的到达差。若只采集部分 Rank，证据只覆盖出现的 Rank。A13 需要 Free 结束与后一 Device 任务对齐、唯一 `connection_id`、launch 开始落在空窗内且设备开始与 launch 结束相差 ≤ 30 µs。A15 需要直接 Host 同步 API 覆盖 Free 至少一半。以上为实验过滤阈值。
- 新 Agent 结果复用相同的标注结构。每项配 `rule`、`confidence`、证据说明与 `ranges[]`，每个 range 提供稳定轨道 ID、开始/结束时间、事件名及可用的 PID/TID/connection ID。晚到锚点用零宽区间和 `point` 表达，跨卡关联附可核验的通信实例身份。时间是相对于对应 `traces[].originUs` 的微秒。当前实验由本地确定性规则生成该结构。
- InsightChat 的 `app/pages/timeline.html` 现有时间栏可以增加一个诊断视图入口，接收同一采集的轨道和标注结构。现有交互由 `app/workbench.js` 渲染，Demo 数据含示意事件。正式接入以解析器生成的稳定事件 ID 和真实轨道为输入，用现有事件选择和滚动逻辑承接“定位”，按同一时间变换重绘标注。Kit 在同一页保留两个视图。打开问题详情时会预先匹配原始事件，用户点击「查看原始细节」后再切回原始视图并调用 `locateUnit`。部分 DB 下发轨事件命名不同，此时页面定位到相关泳道的时间范围。
- 混合采集优先读取每张卡的文本 Trace，缺少 Trace 时从单卡 Profiler DB 读取 `OVERLAP_ANALYSIS`、`TASK`、`CANN_API` 与框架队列，保留同一时间基准。DB 轨目前参与全景和未掩盖通信检查。跨 Rank 到达、Notify 等待与下发诊断仍取文本 Trace 中的实例和关联证据。补充这些规则的 DB 证据需要 `STEP_TIME`、CANN 与 Device 的关联，以及 `COMMUNICATION_OP` / `COMMUNICATION_TASK_INFO`。推理请求级规则需 vLLM / SGLang 的 request/iteration 打点。
