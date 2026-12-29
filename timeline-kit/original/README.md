# MindStudio Insight Timeline 26.0.0

这个目录保存 Windows 安装版 MindStudio Insight 26.0.0 的 `resources/profiler/frontend/plugins/Timeline`。本地启动器选择的同一套前端资源指纹为 `fbd64eb60edc1595`。构建产物按原样保留，Pages 的工作台通过 `postMessage` 与组件通信。可查阅 [MindStudio Insight 源码](https://gitcode.com/Ascend/msinsight) 和随附的 [许可证](LICENSE)。第三方许可证随原版资源保留在 `static/js/`。

## 导出四卡训练回放

在 Windows 上启动本地四卡训练预览，再从 InsightChat 根目录执行以下命令。导出器检查 Rank 0–3 是否齐全，逐条导出事件泳道和指标泳道，将主机名与本地路径替换为公开标识，并将绝对时间转换为同一时间原点下的相对时间。

```powershell
node timeline-kit/tools/export-training-replay.cjs http://127.0.0.1:8623/
```

导出器将 `capture.json`、`replay.json` 和 `details.json` 写到终端给出的临时目录。`details.json` 按 Rank 保存采集数据库的连接 ID、事件行号和全卡综合指标。检查导出内容后，将三个文件一起复制到 `timeline-kit/sample/`，再执行 `npm run package:demo`。Pages 提供这份采集的交互回放。导入本机采集、运行新的 Profiler 查询和跳转到桌面应用的其他模块需要本地服务。
