---
title: "PaperSite 纸网：从 Agent 任务执行到安全成果交付"
description: "拆分 Web 与后台长任务运行时，以配置冻结、独立进程隔离的附件准入组件与成果封存机制，把不确定 Agent 执行转化为可靠交付"
published: 2026-12-30
developed: 2026-07-28
seriesOrder: 4
tags:
  - project: https://lunwen.pro/
  - project: https://github.com/Xarth-Mai/Attachment-Gate
  - TypeScript
  - Durable Execution
---

PaperSite（纸网）是我参与研发并持续维护的一款已上线的商业 AI 文档与研究处理平台，覆盖文档生成、改写、翻译与资料处理等工作流。技术栈围绕 TypeScript、Bun、React 19、SQLite、OpenCode SDK、Hermes Agent、MCP、CamoFox 和 Linux 容器化工具链构建。

和普通问答不同，文档型 Agent 任务具有三个天然棘手的工程特征：**执行时间长**（跨越数分钟和多轮工具调用）、**输入不可信**（用户随时会上传结构复杂的 PDF、Office 文档或 ZIP 压缩包）、**成果需要验收**（Agent 执行结束后仍要验证文件与交付资格）。PaperSite 的架构就是围绕这三个特征拆开的。

## 30 秒导读

- **工程结构**：Bun Workspace Monorepo 清晰隔离前端、Web 层、Background 层、领域层（`domain`）、协议契约（`contracts`）、存储、执行引擎与运维 CLI
- **长任务韧性**：Web Runtime 与 Background Runtime 解耦；统一 `Paper Task` 模型配合 `WorkPool / Claim / Continuation` 与持久化请求快照与续跑，浏览器断连时后台仍继续推进
- **文件安全边界**：将不可信附件扫描抽离为独立 Go 开源组件 [Attachment Gate](https://github.com/Xarth-Mai/Attachment-Gate)，以独立 UID、Mount/Network Namespace、`ClamAV INSTREAM` 与受限 ZIP 解析守住入口
- **交付闭环**：串联输入冻结、质量 Gate、成果封存、下载 Lease 与工作区清理
- **生产快照（2026-12-30 下午 6 点）**：42 个注册账户，累计执行 **1,130** 个长耗时 AI 任务（**1,068** 个完成，完成状态比例 **94.5%**），累计处理 **446.6 亿 Tokens**

## 一、Bun Workspace Monorepo 与职责拆分

项目通过 Bun Workspace 按职责分层组织：

| 路径 | 职责边界 |
| --- | --- |
| `apps/frontend` | 用户站与管理后台（React 19 / React Router / TanStack Query / Zustand / Three.js） |
| `apps/server/src/web` | 短生命周期 HTTP、认证、路由、请求验证与 SSE 实时推送 |
| `apps/server/src/background` | 长任务执行、恢复、附件扫描调度与成果交付 |
| `packages/domain` | 任务、积分、定价、支付、退款等核心业务规则 |
| `packages/contracts` | 跨层共享协议与版本常量 |
| `packages/database` & `storage` | SQLite 增量迁移、文件存储、任务工作区与归档 |
| `packages/opencode` | OpenCode SDK Client，承担实际任务执行 |
| `packages/hermes` & `manager-mcp` | Hermes Manager 运维巡检、心跳、维护通知与 MCP 桥接 |
| `packages/cli` & `containers/paperagent` | 运维 CLI、备份更新与容器化工具镜像 |
| `evals` & `scripts` | 真实任务评估、构建发布与跨层契约测试 |

这里刻意划清了两个 Agent 组件的职责：**PaperAgent（基于 OpenCode SDK）负责执行用户任务，Hermes Manager 负责运维巡检、心跳与维护通知**，各自保持明确职责。

## 二、Web 与 Background 解耦：任务状态是真源，SSE 是投影

[![工程流程示意图](/diagrams/papersite-agent-execution-to-secure-delivery-1.svg)](/diagrams/papersite-agent-execution-to-secure-delivery-1.svg)

把 Web Runtime 和 Background Runtime 拆成两个职责独立的运行时后，浏览器刷新、标签页关闭、移动网络切换都只是断开了一条投影通道，真正驱动执行的是持久化在 SQLite 里的 `Paper Task`。

### 统一任务模型与三个关键机制

论文生成、改写、翻译等业务统一建模为 `Paper Task`，涵盖排队、执行、资源等待、人工介入、取消、失败、完成与续跑（Continuation）等状态。为了扛住并发、外部限流和进程重启，后台运行时落实了三项硬机制：

1. **WorkPool 与任务 Claim**：通过显式 Claim 确认任务执行归属，配合超时监测和 Claim 丢失恢复，约束任务执行归属，并在 Claim 丢失后恢复
2. **持久化请求快照**：任务保存请求参数、附件引用、价格与状态信息；后续执行、恢复与续跑依据已持久化的上下文
3. **SSE 重连追帧**：前端重连后直接从 SQLite 状态真源恢复当前阶段与历史日志，再无缝接入增量事件流

任务恢复的核心结构：

```text
Task:
  stable task identity
  persisted request snapshot
  current execution attempt
  durable status and delivery evidence
```

## 三、不可信附件：在进入解析器之前建立隔离边界

AI 文档平台必须直面用户上传的 PDF、Office 文档和 ZIP 压缩包。如果在主进程里直接解压或解析这些文件，底层解析器漏洞可能扩大至主服务权限与业务数据，因此扫描工作需要独立权限边界。

为此，PaperSite 把文件检测与受限解压抽离为独立的 Go 开源组件 **[Attachment Gate](https://github.com/Xarth-Mai/Attachment-Gate)**，并放在收紧权限的 Linux 进程边界中运行：

[![工程流程示意图](/diagrams/papersite-agent-execution-to-secure-delivery-2.svg)](/diagrams/papersite-agent-execution-to-secure-delivery-2.svg)

这一安全链路抓住了四个核心工程点：

- **操作系统级最小权限**：Scanner 以独立 Linux UID/Group 运行，处于独立 Mount Namespace 与 Private Network Namespace，并受 CPU、内存、任务数与文件描述符硬上限约束；向 ClamAV 传文件统一走 `INSTREAM` 字节流，通过独立 IPC 边界减少宿主路径暴露
- **真实类型判定与受限解压**：通过 `libmagic` 识别真实文件类型；ZIP 解析硬性限制路径深度、Entry 数量、解压总量、压缩率与处理时间，拒绝符号链接和特殊文件；对特定 DOCX 图片 CRC 缺失场景，仅在明确条件下修复批准副本并重新执行完整扫描，原有策略保持生效
- **原子发布与清晰契约**：通过 `O_EXCL` 独占创建和 Atomic Rename 发布只读 `approved/` 目录与 JSON Manifest，防止下游读到半成品。CLI 退出码（`0` 流程正常、`2` 参数/配置错误、`3` 输入无效、`4` 扫描器不可用、`5` 输出失败、`6` 取消/超时、`70` 内部错误）严格区分“进程执行结果”与“业务准入结论”，扫描器不可用时 Fail-closed
- **边界验证**：摘要用于绑定审核证据和文件字节；独立扫描权限、Fail-closed、后续校验与成果封存分别降低风险。执行任务的数据组织与扫描器的操作系统权限隔离分别验证

## 四、从“执行结束”到“安全交付”的最后一公里

PaperAgent 在任务工作区跑完所有工具调用后，系统并不会直接把临时目录丢给用户下载，而是继续执行一条完整的交付流水线：

1. **输入冻结与路径约束**：核对任务实际读取的输入文件摘要与审核准入时一致，消除检查与执行之间的替换窗口
2. **成果发现与质量 Gate**：从工作区提取候选产物，执行完整性校验、格式检查与质量门禁
3. **成果封存与下载保护**：对通过校验的产物执行封存，结合下载资格与访问校验管理成果访问
4. **工作区回收与归档**：清理中间过程文件，保留完整、可追溯的交付与用量记录

商业化层面，任务定价、积分消费、订单、退款和价格快照由独立业务模块维护。

## 五、分层验证与生产运行快照

仓库维护了从代码到生产的完整验证阶梯，通过统一入口执行：

```bash
bun run check            # Typecheck + 基础测试
bun run check:full       # 完整回归与契约验证
bun run smoke:delivery   # 成果交付链路冒烟
bun run smoke:offline    # 离线任务与发布能力冒烟
```

结合真实 Agent 任务 `Eval` 与视觉渲染检查，确保源码改动、候选发布物和生产交付各自拥有清晰的验证证据。

截至 **2026 年 12 月 30 日下午 6 点** 的生产库快照：

| 指标 | 数值 |
| --- | --- |
| 注册账户 | 42 |
| 累计任务数 | 1,130 |
| 完成状态任务数 | 1,068 |
| 完成状态比例 | **94.5%**（完成任务数 / 累计任务数） |
| 累计处理 Token | **446.6 亿** |

在已经跑通高完成率长任务交付的基础上，下一阶段工程重点是细化单任务执行耗时分布（P50 / P95）、沉淀自动化故障恢复基线，并持续打磨 `Attachment Gate` 的独立复用能力。

## 关联阅读

- [NianYu 念屿：可靠的 LLM Gateway 与计费系统](/blog/reliable-llm-gateway-and-billing/)
- [Aercast：基于 Rust 与 Wayland 的实时媒体系统](/blog/aercast-rust-wayland-realtime-media/)
- 开源安全组件：[Xarth-Mai/Attachment-Gate](https://github.com/Xarth-Mai/Attachment-Gate)
