# Xarth · website

Personal portfolio and Markdown blog hosted as static assets on Cloudflare.

- `src/data/projects.ts`: project cards and stable project IDs
- `src/content/blog/*.md`: posts; frontmatter fields `title`, `description`, `published`, `projects`, `tags`, optional `draft`
- `src/pages/index.astro` and `src/pages/blog/[...id].astro`: the two primary views
- `wrangler.jsonc`: Cloudflare Workers static assets; no runtime script or database

```sh
npm ci
npm run build
npm run preview
```

Cloudflare Workers Builds: production branch `website`, build command `npm run build`, deploy command `npx wrangler deploy`. Preview the output before attaching a custom domain.

The default `main` branch contains the GitHub profile README and statistics workflow; `profile-assets` contains generated SVG charts. This branch contains the website source and articles.
