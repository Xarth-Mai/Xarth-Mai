// Public, fixed-origin charts only. All other requests use static assets.
const files = new Set(['/profile/stats.svg', '/profile/top-langs.svg']);

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!files.has(pathname) || (request.method !== 'GET' && request.method !== 'HEAD')) {
      return env.ASSETS.fetch(request);
    }
    try {
      const source = 'https://raw.githubusercontent.com/Xarth-Mai/Xarth-Mai/profile-assets/' + pathname.split('/').pop();
      const upstream = await fetch(source, {
        cf: { cacheEverything: true, cacheTtl: 3600 },
        redirect: 'error',
        signal: AbortSignal.timeout(4500),
      });
      if (upstream.ok && upstream.headers.get('content-type')?.includes('image/svg+xml')) {
        return new Response(request.method === 'HEAD' ? null : upstream.body, {
          headers: {
            'Content-Type': 'image/svg+xml',
            'Cache-Control': 'public, max-age=900',
            'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          },
        });
      }
    } catch {
      // The checked-in public snapshot keeps the charts visible during upstream outages.
    }
    return env.ASSETS.fetch(request);
  },
};
