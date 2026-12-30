export const projects = [
  { href: 'https://lzzz.ink/blog/nianyu-multi-tenant-agent-architecture/', name: 'NianYu · 念屿', kind: 'commercial', description: { zh: '多用户 Agent 托管与陪伴服务。', en: 'Managed multi-tenant agents and companion experiences.' }, stack: ['Rust', 'Tokio'], accent: 'pink' },
  { href: 'https://lunwen.pro/', name: 'PaperSite · 纸网', kind: 'commercial', description: { zh: '面向文档工作流的商业 AI 应用。', en: 'A commercial AI application for document workflows.' }, stack: ['TypeScript', 'Bun'], accent: 'blue' },
  { name: 'Attachment Gate', kind: 'open', description: { zh: '轻量 Go CLI，将不可信上传转化为经策略检验、可审计的附件集合。', en: 'A lightweight Go CLI for policy-checked, auditable attachments.' }, stack: ['Go', 'Linux'], href: 'https://github.com/Xarth-Mai/Attachment-Gate', accent: 'teal' },
  { name: 'Aercast', kind: 'open', description: { zh: 'Linux Wayland 屏幕与音频共享，浏览器直接观看。', en: 'Share Wayland screens and audio directly in a browser.' }, stack: ['Rust', 'Wayland'], href: 'https://github.com/Xarth-Mai/Aercast', accent: 'purple' },
  { hidden: true, name: 'Nagi · 凪', kind: 'open', description: { zh: '面向 OpenWrt 的轻量、原生网络分流控制面。', en: 'A lightweight, native traffic-routing control plane for OpenWrt.' }, stack: ['OpenWrt', 'Linux'], href: 'https://github.com/Xarth-Mai/Nagi', accent: 'teal' },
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
