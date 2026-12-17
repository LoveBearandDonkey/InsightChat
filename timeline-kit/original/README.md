# MindStudio Insight Timeline 26.0.0

这个目录保存 Windows 安装版 MindStudio Insight 26.0.0 的 `resources/profiler/frontend/plugins/Timeline`。本地启动器选择的同一套前端资源指纹为 `fbd64eb60edc1595`。构建产物按原样保留，Pages 的工作台通过 `postMessage` 与组件通信。可查阅 [MindStudio Insight 源码](https://gitcode.com/Ascend/msinsight) 和随附的 [许可证](LICENSE)。第三方许可证随原版资源保留在 `static/js/`。

## 重建合成采集的回放数据

在 Windows 上从 InsightChat 根目录启动一个独立的本地 Profiler 会话。`--keep-launch-url` 保留其他 Live Server 会话的启动地址。

```powershell
$fixture = Join-Path $env:TEMP ('insight-public-trace-' + [Guid]::NewGuid().ToString('N'))
node timeline-kit/tools/build-sample.js $fixture
node timeline-kit/server.js --run $fixture --keep-launch-url --aligned-clocks --port 57484
```

看到 Timeline 地址后，在另一终端导出。导出器会核对采集是否与合成示例一致，并将本地路径替换为公开的示例标识。

```powershell
node timeline-kit/tools/export-sample-replay.js http://127.0.0.1:57484/
npm run package:demo
```

Pages 提供这份采集的交互回放。导入本机采集、运行新的 Profiler 查询和跳转到桌面应用的其他模块需要本地服务。
