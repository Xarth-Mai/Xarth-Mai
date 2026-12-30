---
title: "Lzzz-Home：个人主页与技术博客"
description: "用 Astro、Markdown、GitHub Actions 和 Cloudflare 实现可持续维护的轻量个人作品集"
published: 2026-12-30
developed: 2026-12-30
tags: ["Astro", "TypeScript", "Cloudflare", "GitHub Actions"]
---

## 30 秒导读

- 目标：将分散的项目与开发记录聚合为一个入口。
- 方案：Astro 静态生成、Markdown 内容、独立统计资产与 Cloudflare 边缘托管。
- 交互：固定的两种页面、响应式项目卡片、中英文界面、项目与文章统一关联。
- 部署：Git 提交驱动构建，全部基础设施复用现有 Cloudflare 与 GitHub。

## 1. 从 GitHub 主页延伸到工程作品集

GitHub 个人主页适合展示仓库和贡献记录。随着独立开发项目增加，我还希望提供一个能解释真实工程决策的入口：项目解决了什么问题，架构为什么这样设计，性能瓶颈如何定位，以及经过验证之后有哪些改进。

因此，Lzzz-Home 保持非常小的产品范围。主页由 Hero、项目卡片与文章列表组成；文章页负责长文阅读、目录、代码与图示。项目本身仍留在原有产品或 GitHub 仓库中。

内容围绕工程实践展开，覆盖念屿的 Runtime 与计费、纸网的后台执行和附件处理，以及 Aercast 的实时媒体工程。

## 2. 内容与页面构建

站点使用 Astro 内容集合管理 Markdown。每篇文章通过 YAML frontmatter 描述标题、摘要、实际发布日期、开发里程碑与标签。

```yaml
title: "Attachment Gate：不可信附件的入口验证"
published: 2026-12-30
developed: 2026-08-01
tags:
  - project: https://github.com/Xarth-Mai/Attachment-Gate
  - Go
```

开发里程碑与写作发布日期分开保存，主页按开发时间倒序展示。后来补写的文章仍然能反映项目实际发展的时间线。

构建阶段读取内容集合，生成首页索引与每篇文章的 HTML。文章页提取 Markdown 标题形成目录，代码块提供复制入口。工程架构图以 Mermaid 源文件维护并预先渲染为 SVG；浏览时直接加载静态图像。

文章发布就是普通 Git 提交。构建前可以通过 Astro 的类型和内容 Schema 检查发现错误字段。

## 3. 项目链接作为唯一身份

项目卡片和开发文章之间使用项目公开 URL 关联。卡片展示名称、简介、技术栈和跳转链接，项目引用标签直接复用相同定义。

```text
Project definition
  ├── Public URL
  ├── Display name
  ├── Chinese / English description
  └── Technology stack
        │
        ├── Project card
        └── Article project tag
```

文章可以声明关联项目，也可以附加普通文本标签或自行定义具有链接的标签。

这一方式让项目名称和链接更新集中在一个位置。文章与卡片共享目标 URL，已有内容无需重复维护额外的标签映射表。

## 4. GitHub 统计与主题演进

GitHub 贡献统计具有周期更新需求，但页面本身并不需要动态应用服务器。初版将统计数据的生成、存储和呈现分开：

```text
GitHub Actions
    ↓
Generate two SVG cards
    ↓
profile-assets branch
    ↓
Cloudflare edge cache
    ↓
Hero + language distribution
```

Actions 每天定时生成个人统计和语言比例两张 SVG，加入 0–15 分钟随机延迟，并支持手动触发。生成阶段检查图像是否完整以及是否为错误卡片，发布阶段仅更新统计资产分支。

统计接口所需的只读访问凭据由 GitHub Actions Secrets 管理，生成的公开资产仅包含卡片上的聚合数字。实际是否纳入全部私有贡献取决于统计服务及授权范围。

初版前端把 GitHub Stats 放在 Hero 的右侧，将语言图数据转换为下面的比例彩条。语言名称、百分比与颜色均从现有 SVG 提取，保持统计来源一致。

初版通过 Cloudflare Worker 为两条图像路由提供缓存和静态快照兜底。主题改为 Editorial Light × Sakura 后，网页专注项目与长文，移除首页统计组件及其代理；GitHub 个人主页继续独立使用自动生成的统计资产。

## 5. 仓库分支与部署生命周期

整个站点复用 [Xarth-Mai/Xarth-Mai](https://github.com/Xarth-Mai/Xarth-Mai) 仓库，不需要新增常驻服务器。

| 分支 | 职责 |
| --- | --- |
| main | GitHub 个人 README、统计生成工作流 |
| profile-assets | 自动生成的统计 SVG |
| website | Astro 源码、Markdown 文章与部署配置 |

统计资产更新与网站代码变更分别维护，减少自动提交对网站源代码历史的干扰。

Cloudflare Workers Builds 跟踪 website 分支，执行 npm run build 后将 dist 目录部署为静态资源。自定义域名 lzzz.ink 绑定该 Worker。站点现在完全由构建产物提供，无需自定义 Worker 脚本。

本地构建入口：

```sh
npm ci
npm run check
npm run build
npm run preview
```

## 6. 响应式与语言体验

主页英文问候语固定，主要导航、卡片简介和操作文案根据浏览器语言切换，右上角支持单击选择中文或英文并保存偏好。文章保持中文，避免技术内容的额外翻译维护。

横屏项目卡片采用黄金比例四次方根的等比递减布局，相邻宽度比为 φ^(1/4) ≈ 1.12784，四张卡片比例约为 1.43463:1.27202:1.12784:1；竖屏保持双列。文章页使用随正文标题生成的目录；窄屏时优先保留阅读区域，不让旁侧导航挤占正文。代码块、宽表格和 SVG 图示可独立阅读，适应移动端版式。

初版已对 320 至 1600 像素宽度进行布局验证，并检查文章路由、图像资源和构建结果。后续新增工程记录只需提交 Markdown 与必要的静态资源。

这个主页的价值在于让长期开发留下可回顾的工程记录，同时保持内容更新与部署足够轻量。

[查看网站源码](https://github.com/Xarth-Mai/Xarth-Mai/tree/website)
