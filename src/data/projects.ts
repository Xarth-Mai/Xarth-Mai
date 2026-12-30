export const projects = [
  { href: 'https://lzzz.ink/blog/nianyu-multi-tenant-agent-architecture/', name: 'NianYu · 念屿', kind: 'commercial', description: { zh: '微信与 QQ 双通道的多租户陪伴 Agent 托管平台，支持长期记忆、主动联系与独立计费', en: 'Multi-tenant companion agents on WeChat and QQ, with persistent memory, proactive messaging and metered billing' }, stack: ['Rust', 'Tokio'] },
  { href: 'https://lunwen.pro/', name: 'PaperSite · 纸网', kind: 'commercial', description: { zh: '面向复杂文档的商业 Agent 平台，支持长任务持久化执行、断点恢复与安全成果交付', en: 'A commercial agent platform for complex documents, with durable execution, recovery and secure delivery' }, stack: ['TypeScript', 'Bun'] },
  { name: 'Attachment Gate', kind: 'open', description: { zh: '轻量 Go CLI，将不可信上传转化为经策略检验、可审计的附件集合', en: 'A lightweight Go CLI for policy-checked, auditable attachments' }, stack: ['Go', 'Linux'], href: 'https://github.com/Xarth-Mai/Attachment-Gate' },
  { name: 'Aercast', kind: 'open', description: { zh: 'Linux Wayland 屏幕与音频共享，浏览器直接观看', en: 'Share Wayland screens and audio directly in a browser' }, stack: ['Rust', 'Wayland'], href: 'https://github.com/Xarth-Mai/Aercast' },
  { hidden: true, name: 'Nagi · 凪', kind: 'open', description: { zh: '面向 OpenWrt 的轻量、原生网络分流控制面', en: 'A lightweight, native traffic-routing control plane for OpenWrt' }, stack: ['OpenWrt', 'Linux'], href: 'https://github.com/Xarth-Mai/Nagi' },
] as const;
export const featuredProjects = projects.filter(project => !('hidden' in project && project.hidden));
// A project's public URL is its identity; there is no separate project/tag ID.
export function projectLink(value: string) {
  const url = new URL(value);
  const path = url.pathname.replace(/\/+$/, '');
  return url.origin + (url.hostname === 'github.com' ? path.toLowerCase() : path) + url.search + url.hash;
}
export function findProject(href: string) {
  return projects.find(project => projectLink(project.href) === projectLink(href));
}
