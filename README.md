# Xarth · website

Personal portfolio and Markdown blog hosted as static assets on Cloudflare.

Visual direction: [Editorial Light × Sakura](DESIGN.md).

- `src/data/projects.ts`: curated project cards, with public URL as the only project identity
- `src/content/blog/*.md`: posts; frontmatter fields `title`, `description`, `published`, optional `developed` (development milestone), `tags`, optional `draft`
- `src/diagrams/*.mmd`: Mermaid diagram source; rendered SVGs in `public/diagrams/` (no browser-side diagram runtime).
- `src/pages/index.astro` and `src/pages/blog/[...id].astro`: the two primary views
- `wrangler.jsonc`: Cloudflare Workers static assets; an edge-only public chart proxy; no application server or database

```sh
npm ci
npm run build
npm run preview
```

Article tags are declared in the Markdown frontmatter. No global tag list, IDs or filter state are needed:

```yaml
tags:
  - Go
  - label: Docs
    href: https://go.dev/doc/
  - project: https://github.com/Xarth-Mai/Attachment-Gate
```

Use a string for a plain tag, a label/href object for a custom link, or a project URL to inherit the card's name and link. The site resolves project references from the same card definitions.

Cloudflare Workers Builds: production branch `website`, build command `npm run build`, deploy command `npx wrangler deploy`. Preview the output before attaching a custom domain.

The default `main` branch contains the GitHub profile README and statistics workflow; `profile-assets` contains generated SVG charts. The website serves them through two fixed same-origin Cloudflare routes using cached public assets, with static fallback snapshots. This branch contains the website source and articles.
