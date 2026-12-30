export const projects = [
  { id: 'nianyu', name: 'NianYu · 念屿', kind: 'commercial', description: '多用户 Agent 托管与陪伴服务。', tags: ['Rust', 'Tokio', 'Hermes'], accent: 'pink' },
  { id: 'papersite', name: 'PaperSite', kind: 'commercial', description: '面向文档工作流的商业 AI 应用。', tags: ['TypeScript', 'Bun', 'Agent'], accent: 'blue' },
  { id: 'attachment-gate', name: 'Attachment Gate', kind: 'open', description: '轻量 Go CLI，将不可信上传转化为经策略检验、可审计的附件集合。', tags: ['Go', 'Linux', 'Security'], href: 'https://github.com/Xarth-Mai/Attachment-Gate', accent: 'teal' },
  { id: 'aercast', name: 'Aercast', kind: 'open', description: 'Linux Wayland 屏幕与音频共享，浏览器直接观看。', tags: ['Rust', 'Wayland', 'WebRTC'], href: 'https://github.com/Xarth-Mai/Aercast', accent: 'purple' },
  { id: 'lively', name: 'Hermes Lively', kind: 'open', description: '基于 Hermes 原生能力的轻量主动联系与表情包插件。', tags: ['Python', 'Hermes', 'Agent'], href: 'https://github.com/Xarth-Mai/Hermes-Plugin-Lively', accent: 'pink' },
  { id: 'goshop', name: 'GoShop', kind: 'open', description: 'Go 与 Vue 的完整电商交易系统，覆盖下单、支付、退款与运营。', tags: ['Go', 'PostgreSQL', 'Vue'], href: 'https://github.com/Xarth-Mai/GoShop', accent: 'blue' },
  { id: 'nagi', name: 'Nagi · 凪', kind: 'open', description: '面向 OpenWrt 的轻量、原生网络分流控制面。', tags: ['OpenWrt', 'Linux', 'Networking'], href: 'https://github.com/Xarth-Mai/Nagi', accent: 'teal' },
] as const;
export type ProjectId = typeof projects[number]['id'];
