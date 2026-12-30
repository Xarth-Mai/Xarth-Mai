---
title: "Attachment Gate：不可信附件的入口验证"
description: "从上传清单、文件识别到只读验证结果的一条轻量文件处理链路。"
published: 2026-12-30
developed: 2026-08-01
tags:
  - project: https://github.com/Xarth-Mai/Attachment-Gate
  - Go
---

附件进入下游文件解析器之前，先经过独立的文件级验证流程，是减少意外输入风险的一种办法。

[Attachment Gate](https://github.com/Xarth-Mai/Attachment-Gate) 将这项职责集中在一个小型 Go CLI。以下是对该公开项目设计的简要介绍。

## 验证流程

1. 核验输入批次清单和文件的声明尺寸、哈希。
2. 通过 libmagic 识别实际文件类型，而不是只相信文件后缀。
3. 使用 ClamAV 进行文件扫描，并对 ZIP 展开实施受约束的处理。
4. 生成只读的通过验证文件集合与可审计的 JSON manifest，供后续受控流程使用。

## 边界

文件通过验证，代表它满足配置的文件级策略。它不等于该文件对每一种解析器都安全，也不代表文件中的内容可信，更不意味着可以执行文件。

将验证与下游业务分开，可以让策略效果、拒绝原因和处理结果有明确的边界。

## 源码和验证

项目公开提供 CLI、测试与输入输出约定。开发与测试命令请参阅[仓库 README](https://github.com/Xarth-Mai/Attachment-Gate)。

```sh
go build -o attachment-gate ./cmd/attachment-gate
go test ./...
```
