---
title: "Aercast：基于 Rust 与 Wayland 的实时媒体系统"
description: "单次编码、多浏览器观看的屏幕与音频共享链路，以及 iOS 播放实验中的缓冲取舍。"
published: 2026-12-30
tags:
  - project: https://github.com/Xarth-Mai/Aercast
  - Rust
  - Linux
  - Multimedia
---

[Aercast](https://github.com/Xarth-Mai/Aercast) 是我开发的开源 Linux 桌面屏幕共享工具。目标很实际：Wayland 环境选择一块屏幕或窗口，通过浏览器分享给其他设备，同时能排除语音软件的声音而不改变自己的本地听感。

## 30 秒导读

- **媒体链路**：XDG Desktop Portal → PipeWire → GStreamer H.264/AAC/fMP4 → HTTP → Browser MSE。
- **取舍**：以可信局域网、单次编码、多观看者和观看端零安装为目标，不自行构建公网信令、中继与 NAT 穿透系统。
- **真实观察**：在一次 iOS 实验中，将延迟修正阈值从 3.0 秒降到 1.8 秒，播放反而降到不足 1 FPS；恢复原阈值后重新流畅。
- **验证**：v0.1.6 的 61 项 Rust 测试、13 项 Viewer 恢复测试通过，AUR 0.1.6-1 安装有记录。

## 一、Wayland 和音频选择

与传统 X11 不同，Wayland 屏幕共享通常通过 XDG Desktop Portal 请求明确授权，再取得对应的 PipeWire 媒体流。Aercast 复用标准系统选择窗口和 Portal Session，避免自建不必要的截屏机制。

声音也需要独立处理：局域网分享不一定希望把队友语音回传给观看者。PipeWire 让应用级音频筛选成为可能，且不必改变本机正常播放。

## 二、媒体链路：一次编码，多端观看

[![工程流程示意图](/diagrams/aercast-rust-wayland-realtime-media-1.svg)](/diagrams/aercast-rust-wayland-realtime-media-1.svg)

GStreamer 负责媒体格式协商、软硬件编码及分片封装；服务端复用编码结果，让多个观看端消费同一份媒体流。Viewer 需要处理初始化片段、缓冲水位、断线与媒体流替换，而不是简单把视频当作静态文件下载。

WebRTC 对低延迟交互、公网连通等场景有优势，但信令与连接管理也带来工程复杂度；多观看者还需选择合适的分发机制。Aercast 选择适合自身局域网共享场景的 HTTP/fMP4 与 MSE，明确不内置公网中继、自动证书或 NAT 穿透。

## 三、一个反直觉的实验

2026 年 8 月 29 日，在使用 1080p60、16 Mbps VA-API 编码的实际 iOS 观看实验中：

| 延迟修正阈值 | 观察 |
| --- | --- |
| 1.8 秒 | 报告延迟下降，但播放严重卡顿至不足 1 FPS |
| 3.0 秒 | 恢复流畅，Host 报告延迟约 1.3 秒，主观感知约 2 秒 |

1.8 与 3.0 秒是修正参数，不是两组最终端到端实测延迟。设备观察说明超激进追赶可能损害流畅度；具体是网络、解码、播放缓冲还是修正策略的哪部分造成变化，还不能由一次观察独立归因。当前也没有完整的不同设备、浏览器、网络条件下受控数据，更不应将观察写成跨平台低延迟认证。

## 四、桌面工程与安全默认

Rust 项目采用 Iced 0.14、ashpd、PipeWire、GStreamer、Axum/Tokio，并实现 D-Bus 单实例、托盘、通知、设置持久化及共享生命周期管理。

默认监听 127.0.0.1。用户显式选择可信局域网监听地址后才分享，链接包含私有访问凭据，刷新后旧链接失效。纯 HTTP 限于可信局域网，公网需外部 HTTPS 反向代理；浏览器 Viewer 无须另装应用。

## 五、验证与边界

v0.1.6 为 MPL-2.0 许可的开源版本。项目验证记录包含：

- 61 项 Rust 自动化测试通过，另有 7 项环境依赖用例忽略。
- 13 项 Viewer 恢复测试通过，共 251 个断言；其中使用浏览器 API 替身测试的路径不能直接当作实际设备验收。
- AUR 0.1.6-1 构建及本地安装验证。
- 完整真实 Host/Viewer 验证仍以此前 niri 与 Zen/Chromium 的记录为准；单次 iOS 实验不证明所有设备兼容。

DMA-BUF/Zero-copy、CPU/GPU 降幅和广泛浏览器低延迟测试仍待进一步验证。

公开依据：[源码仓库](https://github.com/Xarth-Mai/Aercast) · [工程设计](https://github.com/Xarth-Mai/Aercast/blob/main/docs/development.md) · [完整验证记录](https://github.com/Xarth-Mai/Aercast/blob/main/docs/verification.md)。
