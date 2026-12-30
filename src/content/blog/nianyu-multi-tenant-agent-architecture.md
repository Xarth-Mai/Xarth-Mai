---
title: "NianYu 念屿：多租户 AI Agent 托管平台的架构设计"
description: "将单机 Agent Runtime 演进为长期在线、多租户隔离、微信/QQ 双通道可靠收发且可商业化运营的托管平台"
published: 2026-12-30
developed: 2026-10-10
seriesOrder: 1
tags:
  - project: https://lzzz.ink/blog/nianyu-multi-tenant-agent-architecture/
  - Rust
  - Agent Infrastructure
---

念屿（NianYu）是一款已经上线运营的长期 AI 陪伴与 Agent 托管服务。用户通过微信小程序管理角色、记忆、模型与账单，通过微信和 QQ 与自己的专属 Agent 持续对话。

从工程视角看，核心挑战在于让**大量彼此独立的 Agent 长期稳定运行**：每个档案都有独立的 SOUL、长期记忆、共同经历、日记、Skills 与通道凭据，而外部网络抖动、服务重启、并发操作和晚到的异步任务都是常态。围绕这些约束，我构建了一套由 **Rust 控制平面、Hermes Agent Runtime、双通道持久化消息链路与分层记忆系统**组成的完整商业平台。

## 30 秒导读

- **架构主线**：Rust Control Plane（Axum 0.8 / Tokio / SQLx / SQLite）与 Hermes Agent Runtime 分层协作，前者负责确定性业务与生产控制，后者专注 Agent 原生推理与工具能力
- **核心机制**：`Park / Admit` 多租户准入、`Generation / Operation` 代次隔离、`Durable Inbox` 持久化收件箱与 `Delivery Ledger` 投递账本
- **长期能力**：分层记忆（SOUL / USER / Memory / Story / Diary / Session）配合会话轮换、上下文压缩、共享 Cache Warm 周期与后台“小憩 / Dreaming”整理
- **生产快照（2026-12-30 下午 6 点）**：493 个注册账户、218 个实际调用账户、346 个独立 Agent 档案（60 个当前活跃托管）、54,156 次模型请求（38.29 亿 Tokens）、78 笔充值订单
- **系列衔接**：本文聚焦全局架构、多租户生命周期与双通道消息可靠性；迁移与性能见[架构演进](/blog/nianyu-go-to-rust-evolution/)，并发与账务见[网关与计费](/blog/reliable-llm-gateway-and-billing/)

## 一、控制平面与 Agent Runtime 分层

项目初期，我将业务控制与 Agent 原生能力拆成两个明确的层次：**Rust 负责确定性控制平面，Hermes 负责 Agent Runtime**。

[![工程流程示意图](/diagrams/nianyu-multi-tenant-agent-architecture-1.svg)](/diagrams/nianyu-multi-tenant-agent-architecture-1.svg)

这种拆分带来的收益非常直接：

- **复用成熟能力，控制研发重心**：Hermes 已经把 Session、Memory、Skills、Tool Calling 和官方微信/QQ 通道适配做得相当扎实，控制平面无需重复造轮子
- **收敛强一致性边界**：账户认证、托管资格、积分账本、支付回调、持久化任务、模型代理和进程控制全部留在 Rust 层，借助类型系统、编译期检查和严格事务边界保障稳定性
- **缩小故障影响范围**：通过 Profile 归属、受限工具执行与业务鉴权，约束异常工具调用、插件报错及供应商波动的影响范围

小程序前端采用微信原生技术栈结合 Skyline 与 Glass-Easel 渲染，管理后台使用 Vue 3 + Vite + Bun，两者都只与 Rust 控制平面交互，把状态真源收敛到单一入口。

## 二、多租户生命周期与代次隔离

每个账户对应一个独立 Agent Profile，由共享 Gateway 统一托管；档案资料和凭据独立，工具执行采用 Rootless Podman Sandbox 与资源约束。完整的生命周期覆盖：

`Provisioning（初始化）→ Admit（准入）→ Running（运行与调度）→ Pause / Resume（暂停与恢复）→ Export / Delete & GC（导出、删除与资源回收）→ Cold Start Recovery（冷启动批量恢复）`

### 1. Park 与独立 Admit 准入

多租户托管里最容易引发级联阻塞的场景，是新用户初始化环境、拉起容器或等待扫码绑定时拖慢整个共享 Gateway。念屿的处理方式是**将未就绪的 Profile 保持停放（Park）状态**，准备完成后再进入可信运行集合。

Profile 准备完成并通过相应的资格、配置与归属校验后，经独立 Admit 进入可信运行集合。通道收发还要按当前绑定与服务资格单独放行。

### 2. Generation 与 Operation 隔离过期异步操作

在长期在线的异步系统里，最隐蔽的故障往往来自“旧任务覆盖新状态”。举一个典型的时序推演：

1. 用户在当前 Profile 代次 `g` 发起微信扫码绑定，创建身份为 `op_a` 的持久化 Binding Job
2. 用户中途取消，立刻重新发起绑定，活动操作身份变为 `op_b`
3. 此前发出的旧轮询或迟到扫码确认（`op_a`）在网络恢复后抵达控制平面

如果没有代次校验，旧结果会直接覆盖当前等待中的新绑定，甚至把已取消的任务重新激活。同样的风险也存在于已删除 Profile 的后台定时任务、以及服务重启后恢复的旧调度器里。

念屿采用类似于 Fencing Token / Epoch 的模式，在绑定、任务与运行态中核对关联 Profile 的持久化代次与当前操作身份：

- 迟到的扫码确认无法激活已取消或过期的绑定任务
- 旧绑定结果无法覆盖新一代绑定状态
- 已删除 Profile 的遗留后台任务无法继续产生外部副作用
- 服务重启后的任务恢复必须对齐当前运行代次，防止重复投递

状态变更伪代码：

```rust
fn apply_binding_result(
    state: &mut BindingState,
    result: BindingResult,
) -> Result<(), StateError> {
    if result.generation != state.current_generation
        || result.operation_id != state.active_operation_id
    {
        return Err(StateError::StaleOperationIgnored);
    }
    state.transition_to_confirmed(result.credentials)
}
```

## 三、微信与 QQ 双通道接入和投递账本

同一个 Agent 可以同时接入 **微信 iLink** 与 **QQ Bot** 两个官方通道，共享人格、记忆、Skills、模型配置和账务状态；两个平台各自独立维护绑定凭据、会话身份、连接健康度与投递资格，单端解绑互不影响，双端共享一次托管收费。

[![工程流程示意图](/diagrams/nianyu-multi-tenant-agent-architecture-2.svg)](/diagrams/nianyu-multi-tenant-agent-architecture-2.svg)

### 1. 绑定事务与约束

扫码绑定采用持久化 Binding Job，关联有效期限、操作身份及账户归属校验。QQ Bot 的 AppID 跨账户保持唯一。绑定与托管资格分别管理，首次成功开通托管按规则收费，追加第二通道不重复收费。

### 2. Durable Inbox：解耦“消息到达”与“环境就绪”

很多用户扫完码后会立刻发第一句话，而此时对应 Profile 的初始化和 Admit 流程可能仍在收尾。如果消息接收强依赖 Agent 在线，就会出现首条消息丢失。

`Durable Inbox` 将符合条件的消息先持久化落盘，等对应 Profile 完成准入后再按顺序放行。重启恢复时继续依据持久化入站证据和当前资格推进，把消息入口与运行态解耦。

### 3. Delivery Ledger：正面处理“结果未知”

面向第三方聊天平台发送消息时，网络超时或连接断开在 HTTP 请求发出后可能意味着对方**已经收到消息**。盲目重试只会制造重复回复，严重破坏对话体验。

念屿通过 `Delivery Ledger` 将发送生命周期拆成五类明确语义：

| 投递状态 | 语义说明 | 处理策略 |
| --- | --- | --- |
| 未开始 | 尚未开始 HTTP 请求 | 可按原发送身份继续执行 |
| 明确拒绝 | 平台明确拒绝 | 按错误类型决定恢复、降级或终止 |
| 结果未知 | HTTP 已发出但连接中断/超时 | **停留在未知态，保持未知状态并避免自动重复投递** |
| 明确成功 | 平台返回明确成功确认 | 写入成功证据，供后续会话连续性引用 |
| 部分成功 | 多段气泡或媒体仅部分成功 | 保留已发与未发段边界，只处理未开始部分 |

此外，在平台适配层把微信主动发送时间窗口、QQ 被动回复消息 ID 与额度、文本分段、Markdown/图片/GIF 格式及平台限流封装在各自 Adapter 内，使上层业务保持统一语义。

## 四、确定性规则与 Agent 自主决策的边界

念屿按“是否允许语义弹性”划分职责：

| 能力域 | 归属 | 工程原因 |
| --- | --- | --- |
| 托管资格、余额检查、扣费与退款 | Rust 控制平面 | 业务与财务硬不变量 |
| 主动联系窗口、免扰时段、冷却与频率上限 | Rust 控制平面 | 防止骚扰用户或失控消耗推理预算 |
| 代次校验、防重发、跨端目的地资格 | Rust 控制平面 | 外部副作用与状态一致性 |
| 结合关系、记忆与时机决定“说不说、说什么” | Hermes Agent | 发挥语义理解与表达自然度 |
| 对话生成、记忆整理、Story 与日记撰写 | Hermes Agent | 需要上下文连贯与个性化 |

这套原则也直接体现在**主动联系与 Cron 恢复**上：调度器只判定“现在是否有资格醒来”，最终是否发言由 Agent 自己决定。服务停机后恢复时，调度器按语义区分“错过的明确提醒”、“普通主动联系机会”与“未来周期任务”，选择汇总提醒、重新排期或直接跳过过期机会，避免服务刚重启就把停机期间积累的任务倾泻到用户手机上。

## 五、分层记忆、成本控制与行为工程

长期陪伴的上下文会随时间不断膨胀，同时不同模型供应商的缓存有效期差异显著。念屿按生命周期将信息拆成多层：

| 层级 | 核心职责 |
| --- | --- |
| `SOUL` | Agent 的人格、价值观与表达边界 |
| `USER` | 用户的稳定资料与长期偏好 |
| `Memory` | 值得跨会话保留的关键事实与经历 |
| `Story / Diary` | 共同经历脉络与 Agent 日常记录 |
| `Session` | 当前活跃会话的短期上下文 |
| `Delivery Ledger` | 经过核验的真实投递证据 |

在会话与成本治理上，系统落地了三项关键机制：

- **会话轮换**：闲置 24 小时后新建会话，继承最近最多 16 轮可核验的真实对话正文，把工具输出、内部思考和未送达消息排除在共同经历之外
- **上下文压缩迭代**：围绕长聊 Token 成本与缓存命中效果，先后将压缩阈值从 `512K` 迭代至 `256K`、`128K`
- **共享 Cache Warm 周期**：按真实私聊周期限制保活次数，并在微信与 QQ 间共享周期资格，消除跨端重复保活开销

在此之上，后台“小憩 / Dreaming”任务在独立全局并发槽位运行，趁用户空闲完成记忆整理、历史回顾与日记生成，与实时聊天共享账户级限制，并使用独立的全局模型槽位。

## 六、网络出口与部署运维

针对微信长连接、代理容量与连接稳定性，控制平面维护独立于业务账户身份的出口管理机制：支持 SOCKS5 / Shadowsocks 多出口绑定、直连兜底、周期性健康检查、容量限制、试迁验证与批量限速迁移，避免单个出口抖动触发大规模连接同时重连。

生产部署采用 Rust 控制平面与 Hermes Gateway 独立更新、Rootless Podman Sandbox、systemd 服务托管、显式增量数据库迁移（从 V4 基线演进至 V33（开发版））、WAL 模式与表达式索引优化，以及发布前完整备份验收。

## 七、线上快照与架构演进

截至 **2026 年 12 月 30 日下午 6 点** 的生产库快照：

- **注册账户**：493（其中 218 个账户产生实际模型调用）
- **Agent 档案**：346（当前 60 个处于活跃托管状态）
- **累计模型请求**：54,156 次，累计处理 **38.29 亿 Tokens**
- **充值订单**：78 笔

单机 SQLite（WAL）配合严密的锁和迁移纪律，在当前业务量级下兼顾维护成本与业务一致性。扩展优先测量真实瓶颈，再确定存储演进方向；近期的性能治理重点是减少随托管 Profile 数量增长的后台巡检开销。

## 关联阅读

- [NianYu 念屿：从 Go 到 Rust 的架构演进与性能治理](/blog/nianyu-go-to-rust-evolution/)
- [NianYu 念屿：可靠的 LLM Gateway 与计费系统](/blog/reliable-llm-gateway-and-billing/)
- 开源组件：[Hermes-Plugin-Lively](https://github.com/Xarth-Mai/Hermes-Plugin-Lively) · [GitHub 主页](https://github.com/Xarth-Mai)
