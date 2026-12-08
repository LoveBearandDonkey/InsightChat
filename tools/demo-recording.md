# InsightChat Demo 录屏

通用 OBS 自动化工具和设置说明见 [demo-recording](../../demo-recording/README.md)。将两个仓库放在同一级目录下，或者用 `DEMO_RECORDING_ROOT` 指定公共工具仓库的位置。

```powershell
npm run record:demo -- "demo/index.html" --size 2880x1800
```

对 `demo/` 下的 HTML，入口使用 InsightChat 的预览服务同步并监听资源，再把预览 URL 交给 OBS。其他本地 HTML 和 HTTP(S) 链接直接交给公共工具。新视频使用公共工具的保存目录「视频」下的 `Demo Recordings`。

旧宣传片的素材参数和验收见 [PLAN.md](../PLAN.md#录屏作战手册)。
