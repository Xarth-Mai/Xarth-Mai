// Public, fixed-origin charts only. All other requests use static assets.
const files = new Set(['/profile/stats.svg', '/profile/top-langs.svg']);
const colors = { '#292d3e': '#191c23', '#e4e2e2': '#2b303b', '#c792ea': '#f0a9c8', '#a6accd': '#9ca5b5', '#89ddff': '#a5c8f5' };
const zh = {
  'Xarth&#39;s GitHub Stats': 'Xarth 的 GitHub 统计',
  'Total Stars Earned:': '收到的 Star：',
  'Total Commits (last year):': '提交（近一年）：',
  'Total PRs:': 'Pull Request：',
  'Total Issues:': 'Issue：',
  'Contributed to (last year):': '贡献仓库（近一年）：',
};
export function styleStats(svg, locale) {
  for (const [from, to] of Object.entries(colors)) svg = svg.replaceAll(from, to);
  if (locale === 'zh') for (const [from, to] of Object.entries(zh)) svg = svg.replaceAll(from, to);
  return svg.replace('</style>', '* { animation-duration: 0.001s !important; animation-delay: 0s !important; }</style>');
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (!files.has(pathname) || (request.method !== 'GET' && request.method !== 'HEAD')) return env.ASSETS.fetch(request);
    let image;
    try {
      const source = 'https://raw.githubusercontent.com/Xarth-Mai/Xarth-Mai/profile-assets/' + pathname.split('/').pop();
      const upstream = await fetch(source, {
        cf: { cacheEverything: true, cacheTtl: 3600 },
        redirect: 'error',
        signal: AbortSignal.timeout(4500),
      });
      if (upstream.ok && upstream.headers.get('content-type')?.includes('image/svg+xml')) image = upstream;
    } catch { /* Fall back to the public snapshot. */ }
    if (!image) {
      url.search = '';
      image = await env.ASSETS.fetch(new Request(url, {method: 'GET'}));
      if (!image.ok) return image;
    }
    const body = pathname.endsWith('/stats.svg') ? styleStats(await image.text(), new URL(request.url).searchParams.get('lang')) : image.body;
    return new Response(request.method === 'HEAD' ? null : body, {
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'public, max-age=900',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      },
    });
  },
};
