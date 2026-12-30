---
title: "Aercast：基于 Rust 与 Wayland 的实时媒体系统"
description: "单次编码、多浏览器观看的屏幕与音频共享链路，以及 iOS 播放实验中的缓冲取舍。"
published: 2026-12-30
seriesOrder: 5
tags:
  - project: https://github.com/Xarth-Mai/Aercast
  - Rust
  - Linux
  - Multimedia
---

[Aercast](https://github.com/Xarth-Mai/Aercast) 是我开发的开源 Linux 桌面屏幕共享工具。目标很实际：Wayland 环境选择一块屏幕或窗口，通过浏览器分享给其他设备，同时保留本地听感，并支持排除指定应用音频。

## 30 秒导读

- **媒体链路**：XDG Desktop Portal → PipeWire → GStreamer H.264/AAC/fMP4 → HTTP → Browser MSE。
- **取舍**：面向可信局域网，采用单次编码、多观看者与浏览器零安装的共享方案。
- **iOS 实验**：将延迟修正阈值从 3.0 秒降到 1.8 秒，播放反而降到不足 1 FPS；恢复原阈值后重新流畅。
- **验证**：v0.1.6 的 61 项 Rust 测试、13 项 Viewer 恢复测试通过，AUR 0.1.6-1 安装有记录。

## 一、Wayland 和音频选择

Wayland 屏幕共享通常通过 XDG Desktop Portal 请求授权，取得对应的 PipeWire 媒体流。Aercast 复用标准系统选择窗口与 Portal Session。

音频也独立处理：使用 PipeWire 实现应用级筛选，分享系统声音时可以排除队友语音，并保持本机正常播放。

## 二、媒体链路：一次编码，多端观看

[![工程流程示意图](/diagrams/aercast-rust-wayland-realtime-media-1.svg)](/diagrams/aercast-rust-wayland-realtime-media-1.svg)

GStreamer 负责媒体格式协商、软硬件编码及分片封装；服务端复用编码结果，让多个观看端消费同一份媒体流。Viewer 负责初始化片段、缓冲水位、断线恢复和媒体流替换。

WebRTC 对低延迟交互、公网连通等场景有优势，但信令与连接管理也带来工程复杂度；多观看者还需选择合适的分发机制。Aercast 选择适合自身局域网共享场景的 HTTP/fMP4 与 MSE，公网中继、证书与 NAT 穿透交由外部基础设施处理。

## 三、一个反直觉的实验

2026 年 8 月 29 日，在使用 1080p60、16 Mbps VA-API 编码的实际 iOS 观看实验中：

| 延迟修正阈值 | 观察 |
| --- | --- |
| 1.8 秒 | 报告延迟下降，但播放严重卡顿至不足 1 FPS |
| 3.0 秒 | 恢复流畅，Host 报告延迟约 1.3 秒，主观感知约 2 秒 |

这次实验让播放流畅度成为调节延迟策略的首要依据。后续优化关注传输抖动、解码与播放器缓冲。

## 四、桌面工程与安全默认

Rust 项目采用 Iced 0.14、ashpd、PipeWire、GStreamer、Axum/Tokio，并实现 D-Bus 单实例、托盘、通知、设置持久化及共享生命周期管理。

默认监听 127.0.0.1。用户显式选择可信局域网监听地址后才分享，链接包含私有访问凭据，刷新后旧链接失效。纯 HTTP 限于可信局域网，公网需外部 HTTPS 反向代理；浏览器 Viewer 无须另装应用。

## 五、验证记录

v0.1.6 为 MPL-2.0 许可的开源版本。项目验证记录包含：

- 61 项 Rust 自动化测试通过，另有 7 项环境依赖用例忽略。
- 13 项 Viewer 恢复测试通过，共 251 个断言；使用浏览器 API 替身验证恢复逻辑。
- AUR 0.1.6-1 构建及本地安装验证。
- 完整 Host/Viewer 验证覆盖 niri、Zen 与 Chromium。

后续研究重点：DMA-BUF/Zero-copy、CPU/GPU 资源消耗及更多浏览器的延迟表现。

公开依据：[源码仓库](https://github.com/Xarth-Mai/Aercast) · [工程设计](https://github.com/Xarth-Mai/Aercast/blob/main/docs/development.md) · [完整验证记录](https://github.com/Xarth-Mai/Aercast/blob/main/docs/verification.md)。
