---
title: "PaperSite：从 Agent 任务执行到安全成果交付"
description: "拆分 Web 与后台执行、持久化长任务，并用独立的附件准入组件建立清晰的文件处理边界。"
published: 2026-12-30
tags:
  - project: https://lunwen.pro/
  - project: https://github.com/Xarth-Mai/Attachment-Gate
  - TypeScript
  - Durable Execution
---

PaperSite 是我参与研发并持续维护的商业 AI 文档应用。相比普通问答，长任务最大的区别是执行可能跨越多个模型调用、工具与文件处理阶段；浏览器连接随时断开，最终文档也必须真正可交付。

## 30 秒导读

- Web Runtime 和 Background Runtime 独立，任务状态持久化；浏览器 SSE 只是观察状态，不承担执行生命周期。
- OpenCode SDK 负责文档 Agent 任务，Hermes Manager 负责维护与运维任务。
- 开源 Go 工具 Attachment Gate 对不可信附件做独立验证，Agent 执行完成后仍需成果检查与发布。
- 实查生产数据：截至 2026 年 12 月 30 日下午 6 点，42 个注册账户、1,130 个任务、1,068 个完成，累计处理 446.6 亿 Tokens。

## 一、把长任务从 HTTP 请求中解耦

技术栈包括 TypeScript、Bun、React 19、SQLite、OpenCode SDK、Hermes、MCP 和 Linux 容器化工具链。

Bun Workspace 按前端、Web 层、Background 层、共享业务契约、数据库、存储与执行适配组织。Web 接收请求、读取状态与提供成果；Background 负责调度、恢复、扫描及交付。两个入口不依赖同一条长生命周期 HTTP 连接。

[![工程流程示意图](/diagrams/papersite-agent-execution-to-secure-delivery-1.svg)](/diagrams/papersite-agent-execution-to-secure-delivery-1.svg)

这里的 PaperAgent 与 Hermes Manager 不承担同一职责：前者执行文档任务，后者用于运维巡检与维护通知。

## 二、任务状态是真源，SSE 是投影

围绕持久任务模型，系统处理排队、运行、等待资源、取消、失败、完成与续跑等状态。任务领取需要有可核验的执行身份和所有权，恢复过程不得让旧执行结果覆盖新的任务尝试。

创建任务时保存请求快照。源码中确有持久化的请求快照及附件引用、价格和状态信息，后续执行据此恢复，而不是每次刷新网页就创建新任务。下面是只表达设计意图的结构示意：

```text
Task:
  stable task identity
  persisted request snapshot
  current execution attempt
  durable status and delivery evidence
```

SSE 用来展示最新进度。当用户关闭页面，Background 仍可以推进任务；用户重连时读取数据库中的真实状态。不能用浏览器仍能看到日志，判断任务一定成功。

## 三、不可信附件：安全从进入解析器之前开始

附件处理组件 [Attachment Gate](https://github.com/Xarth-Mai/Attachment-Gate) 是独立开源的 Go CLI。其公开契约支持声明的文件尺寸和哈希核验、libmagic 类型检测、ClamAV 扫描及受限 ZIP 展开，输出只读的通过文件和可审计 JSON manifest。

[![工程流程示意图](/diagrams/papersite-agent-execution-to-secure-delivery-2.svg)](/diagrams/papersite-agent-execution-to-secure-delivery-2.svg)

生产扫描器与普通业务服务建立独立进程权限与网络边界；请求仅传递受约束的批次身份，而不是任意宿主文件路径或命令。ClamAV 使用字节流扫描，ZIP 解压拒绝危险路径、链接与超限输入。发布时同时验证二进制、策略与数据契约。

工具的退出状态与文件级业务判断也要区分：正常退出不意味着所有文件通过，最终准入由 manifest 表达。通过策略亦不意味着文件内容真实、能够无风险交给任何解析器，或者可以执行。

**安全保证边界**：调用方复核摘要能确认收到的字节与证据绑定，不能证明被破坏的扫描器仍诚实执行了所有检测。扫描器隔离与 Agent 任务工作区的组织是不同的层次，不能把后者等同于完整的跨任务操作系统隔离。本文仅讨论这些工程边界，不对整个商业系统作安全认证。

## 四、从执行结束到真正交付

Agent 退出成功并不代表产物完整、安全或符合下载资格。Background 的最后阶段需要发现与校验成果、根据任务当前尝试身份发布、保护文件访问、清理临时工作区。生产故障恢复与独立交付烟测应覆盖异常输出、取消后的晚到结果、执行器中断、扫描失败等情况。

项目的工程检查包括类型检查、单元及契约测试、隔离交付 smoke 与真实任务 eval；这些验证的环境、候选发布物与结论分别记录。单元通过与实际生产交付是不同证据。

## 五、运行记录

截至 2026 年 12 月 30 日下午 6 点的生产库快照：

| 指标 | 实查 |
| --- | ---: |
| 注册账户 | 42 |
| 累计任务 | 1,130 |
| 完成状态任务 | 1,068 |
| 完成状态占全部任务比例 | 94.5% |
| 累计处理 Tokens | 446.6 亿 |

94.5% 是统计时点完成状态数占全部累计任务数，不等同于独立批次的成功概率或承诺的 SLA。任务耗时的 P50/P95 暂无适合公开的统一口径，本篇不填估算值。

进一步阅读：[Attachment Gate 公开实现](https://github.com/Xarth-Mai/Attachment-Gate) · [不可信附件的入口验证](/blog/attachment-gate/)。
