---
title: "Aercast：基于 Rust 与 Wayland 的实时媒体系统"
description: "单次编码、多浏览器观看的 Linux Wayland 屏幕与应用级音频共享链路，以及一次反直觉的 iOS 缓冲 A/B 实验"
published: 2026-12-30
developed: 2026-08-26
seriesOrder: 5
tags:
  - project: https://github.com/Xarth-Mai/Aercast
  - Rust
  - Linux
  - Multimedia
---

Aercast 是我开源的 Linux Wayland 屏幕与音频共享工具（MPL-2.0，`v0.1.6`）。它解决一个非常具体且高频的桌面痛点：**在安全模型更严格的 Wayland 环境下选择一块屏幕或窗口，发一个链接给对方，对方直接用浏览器就能看；同时共享系统音频，却能精准排除语音软件的声音，而且不改变共享者自己耳机里的听感。**

围绕这个目标，Aercast 用 Rust Edition 2024 串联了 `Iced 0.14` 桌面端、`XDG Desktop Portal`、`PipeWire`、`GStreamer`、`Tokio / Axum` 与浏览器 `MSE`，走出了一条轻量、可复用、单次编码多端观看的媒体链路。

## 30 秒导读

- **核心链路**：`Wayland Portal → PipeWire → GStreamer (H.264 / AAC / fMP4) → HTTP → Browser MSE`
- **关键取舍**：面向可信局域网场景选择 HTTP/fMP4 + MSE，放弃自建完整 WebRTC 信令与 TURN 栈，天然实现单次编码、多浏览器零安装观看
- **iOS 缓冲实验**：2026 年 8 月 29 日 iOS（`1080p60 / 16 Mbps` VA-API）A/B 测试中，将延迟修正阈值压到 `1.8s` 反而导致帧率暴跌至 `< 1 FPS`；恢复至 `3.0s` 后恢复流畅（Host 报告延迟约 `1.3s`，主观感知约 `2s`）
- **工程验证**：`61` 项 Rust 自动化测试通过（另 `7` 项环境依赖用例跳过）、`13` 项 Viewer 恢复测试通过（`251` 断言）、AUR 软件包 `0.1.6-1` 完成本地构建与安装验证

## 一、Wayland 采集与应用级音频隔离

在Wayland 屏幕共享采用系统权限模型；Aercast 经由 **XDG Desktop Portal**（Aercast 通过 `ashpd` 与 D-Bus 通信）弹出系统选择器，由用户明确授权某块屏幕或某个窗口后，才能拿到对应的 **PipeWire** 媒体节点。

音频处理是另一道门槛。局域网分享游戏或视频时，最尴尬的问题是把语音软件里队友的声音一起回传过去。Aercast 借助 PipeWire 的图节点与音频流对象识别能力，在采集侧筛选并排除指定应用音频，同时保持本地正常播放路径。

## 二、媒体链路：一次编码，多端观看

[![工程流程示意图](/diagrams/aercast-rust-wayland-realtime-media-1.svg)](/diagrams/aercast-rust-wayland-realtime-media-1.svg)

各层职责清晰咬合：

- **XDG Desktop Portal（`ashpd` + D-Bus）**：负责授权弹窗、源选择与 Portal Session 生命周期清理
- **PipeWire**：同时承载视频采集与应用级音频流筛选，按需剔除指定应用声音
- **GStreamer（`gstreamer-app`）**：完成视频格式协商、H.264 编码（涵盖 x264 VBV 与 VA-API CPB、VA-memory 协商优化）、AAC 音频编码与分片 MP4（fMP4）封装，并管理 Pipeline 状态与错误恢复
- **Axum / Tokio HTTP Server**：把同一份 fMP4 编码流复用到所有在线观看端，复用单次编码结果
- **Browser MSE（Media Source Extensions）**：观看端无需安装任何客户端，直接通过浏览器追加初始化分片与媒体分片，完成缓冲管理、延迟追赶与断连自动恢复

## 三、架构取舍：HTTP/fMP4 + MSE 的取舍

WebRTC 适合公网低延迟交互。Aercast 面向可信局域网轻量桌面共享，在传输和分发架构上做了以下取舍：

| 对比维度 | HTTP/fMP4 + Browser MSE | 完整 WebRTC 方案 |
| --- | --- | --- |
| 观看端零安装 | 打开链接即看 | 支持，但信令交互更重 |
| 单编码多观看者 | 天然复用同一 fMP4 编码流 | 可使用多连接或 SFU 分发 |
| 延迟定位 | 秒级（流畅画质优先） | 亚秒级强互动优势明显 |
| 公网接入 | 外部 HTTPS 反向代理 | ICE / STUN / TURN |
| 部署与维护成本 | 单二进制桌面软件 | 信令与中继栈复杂度高 |

Aercast 主动把产品边界画在**可信局域网轻量分享**：不内置 NAT 穿透、云端中继、自动证书或隧道服务，把全部精力投入到画面质量、音频筛选、稳定恢复和桌面体验上。

## 四、iOS 缓冲与延迟修正实验

2026 年 8 月 29 日，在真实 iOS 设备上调试 `1080p60 / 16 Mbps`（VA-API 编码路径）观看链路时，我做了一次关于延迟修正阈值的 A/B 对比：

| 实验组 | 延迟修正阈值 | 实际播放表现 |
| --- | --- | --- |
| 激进组 | `1.8s` | 报告延迟确实更低，但 **播放帧率跌破 1 FPS**，观看严重卡顿 |
| 稳定组 | `3.0s` | **恢复流畅播放**，Host 报告延迟约 `1.3s`，iOS 端主观感知延迟约 `2s` |

这段实验揭示了浏览器 MSE 链路里很容易被直觉误导的机理：端到端观看体验是由 **编码帧间隔、传输抖动、播放器缓冲水位与硬件解码调度** 共同决定的。激进的修正阈值可能导致频繁追赶与缓冲欠载；实际观察的变化为后续联合研究网络、缓冲与解码调度提供了依据。

也正是基于这次实测，Aercast 把**播放流畅度**确立为延迟策略的首要约束。

## 五、安全默认与 Linux 桌面工程化

- **安全默认与凭据控制**：启动默认只绑定 `127.0.0.1`，由用户显式切换至局域网地址；分享链接携带 Bearer Credential，支持一键刷新链接让旧凭据立即失效；公网访问通过外部 HTTPS 反向代理接入
- **完整桌面生命周期**：使用 `Iced 0.14` 构建界面，集成 D-Bus 单实例激活、多实例独立配置、`ksni` 系统托盘、桌面通知、空闲休眠与 HTTP 唤醒，以及 Host 启停、Viewer 连接/断开/封禁、Pipeline 异常恢复与重共享
- **测试与发行**：
  - `61` 项 Rust 自动化测试通过（另有 `7` 项环境依赖用例跳过）
  - `13` 项 Viewer 恢复测试通过，共 `251` 个断言（使用浏览器 API 替身验证断线与恢复状态机）
  - 完成 `v0.1.6` 固定版本源码构建与 Arch Linux AUR `0.1.6-1` 本地安装验证，同时提供 Debian/Ubuntu 与通用 Linux 的发布包安装方式

## 六、演进方向

当前已有编码、音频筛选、多端复用及特定 iOS 播放的验证记录，下一阶段研究重点聚焦在三个方向：

1. **端到端 DMA-BUF / Zero-copy 链路**：减少采集与编码之间的内存拷贝，定量验证 CPU 与 GPU 占用下降幅度
2. **多浏览器延迟与缓冲画像**：补充桌面端与移动端更多浏览器内核的实测矩阵，把自适应缓冲做得更细腻
3. **传输抖动与解码协同**：在不牺牲流畅度的前提下继续压缩稳态观看延迟

## 关联阅读

- [PaperSite 纸网：从 Agent 任务执行到安全成果交付](/blog/papersite-agent-execution-to-secure-delivery/)
- 开源仓库：[Xarth-Mai/Aercast](https://github.com/Xarth-Mai/Aercast)
- 个人主页：[GitHub · Xarth-Mai](https://github.com/Xarth-Mai)
