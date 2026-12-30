---
title: "NianYu 念屿：多租户 Agent 托管平台的架构设计"
description: "从单个 Agent Runtime 到长期在线、可计费、可恢复的多租户托管平台。"
published: 2026-12-30
tags:
  - project: https://lzzz.ink/blog/nianyu-multi-tenant-agent-architecture/
  - Rust
  - Agent Infrastructure
---

念屿是一款已经上线的长期 AI 陪伴服务。我需要解决的不是一次模型调用，而是如何让许多彼此独立的 Agent 长期运行：每个档案有自己的 SOUL、记忆、会话和通道凭据，外部网络、服务重启与异步任务晚到都不可避免。

## 30 秒导读

- **架构**：Rust 控制平面负责确定性业务，Hermes Agent Runtime 负责会话、记忆与工具执行。
- **可靠性**：档案独立准入、操作代次校验、持久化收件与投递证据，处理生命周期竞态和未知发送结果。
- **真实规模**：截至 2026 年 12 月 30 日下午 6 点，累计 493 个注册账户、346 个 Agent 档案、54,156 次模型请求，处理 38.29 亿 Tokens。

## 一、为什么拆成控制平面与 Agent Runtime

我选择 Rust、Axum、Tokio 与 SQLite 管理账户、托管资格、积分、支付、调度和模型代理；Hermes 继续承担 Session、Memory、Skills、对话推理及官方微信、QQ 通道适配。微信小程序与 Web 管理端则负责配置及运营，不重复实现 Agent。

[![工程流程示意图](/diagrams/nianyu-multi-tenant-agent-architecture-1.svg)](/diagrams/nianyu-multi-tenant-agent-architecture-1.svg)

这一分工保留上游框架的成熟能力，也把财务、身份和资源资格放在可测试的确定性系统内。容器与 Profile 的边界仍需要独立验证；流程分层本身不是安全认证。

## 二、多租户生命周期：不要让旧任务覆盖新档案

一个 Profile 要经历初始化、确认、准入、运行、暂停、恢复与清理。新档案尚未完成准备时保持停放，不应提前加入可信服务集合，也不应让它阻塞已经就绪的其他档案。

异步绑定中尤其容易出现经典竞态：用户取消一次扫码后立即重新发起，第一次的确认结果却晚于第二次返回。验收当前账户、Generation 与 Operation，比单纯检查“已绑定”更可靠。

下面是状态变更的不变量示意，**并非商业仓库原始代码**：

```text
begin transaction
  if current generation or operation differs:
      reject stale result
  else:
      commit the validated transition
end transaction
```

相同的思路也适用于删除后的遗留任务、暂停后的晚到结果、恢复中的身份变化。代次校验必须在提交副作用时再次发生，不能只发生在任务进入队列时。

## 三、双通道接入与投递证据

微信、QQ 对同一个 Agent 共享人格、记忆、模型配置与账务，但连接凭据、原生会话、投递资格各自维护。普通回复仍发往原来的窗口，添加第二通道不重复收取当日托管费用。

[![工程流程示意图](/diagrams/nianyu-multi-tenant-agent-architecture-2.svg)](/diagrams/nianyu-multi-tenant-agent-architecture-2.svg)

将符合条件的早期入站持久化，可以避免“通道已经收到消息、档案还在初始化”的竞态。不过接收记录并不证明 Agent 已经执行，实际放行仍需资格校验。

未知发送结果更值得认真处理：开始发送后网络断开，不能直接判断用户一定没有收到。系统区分未开始、明确拒绝、明确成功、结果未知与部分成功等语义。未知情况下不盲目跨通道重发；只有可核验的投递证据才应该影响之后的会话连续性。平台确认也不等同于手机端可见。

## 四、Agent 与确定性规则的边界

| 问题 | 责任归属 |
| --- | --- |
| 是否允许开启托管、付费、执行工具 | 控制平面 |
| 什么时候存在主动联系机会、频控与免扰 | 确定性调度与发送门禁 |
| 是否真的想开口、如何表达 | Agent |
| 记忆整理、共同经历与日记 | Agent Runtime |
| 账务、投递证据、故障后的恢复资格 | 确定性业务 |

每次定时触发并不意味着应该发消息。Agent 可以结合正在进行的交流、人格和记忆决定沉默；权限与费用则不能由 Prompt 绕过。

长期会话也采用分层状态：SOUL、USER、Memory、Story、Diary、Session 各有职责，消息连续性依赖经过确认的真实交流。历史方案中，长时间闲置后可新建会话，并继承有限的近期对话原文，避免工具输出、未送达消息或内部思考被当作共同经历。

## 五、生产数据与验证边界

下方为 2026 年 12 月 30 日下午 6 点生产数据库的实际统计，不是压测数据。

| 指标 | 实查 |
| --- | ---: |
| 注册账户 | 493 |
| Agent 档案 | 346 |
| 当前活跃托管档案 | 60 |
| 产生模型调用的账户 | 218 |
| 累计模型请求 | 54,156 |
| 累计处理 Tokens | 38.29 亿 |
| 充值订单 | 78 |

活跃托管是服务状态，不是 DAU；模型请求也不等同于独立聊天轮次。部署和恢复涉及独立 Runtime、数据库、配置与发布物核验，不能用单个健康接口代替全部真实客户端或资金验收。

下一篇：[从 Go 到 Rust：架构演进与性能治理](/blog/nianyu-go-to-rust-evolution/)。计费与并发细节见 [LLM Gateway 与计费系统](/blog/reliable-llm-gateway-and-billing/)。
