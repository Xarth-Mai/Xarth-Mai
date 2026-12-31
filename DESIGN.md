# Editorial Light × Sakura

A warm-paper, ink-and-blush engineering journal with a matching night-sakura theme. The static Astro site uses system fonts, local CSS and a small set of inline SVG accents. Article content, links and data remain unchanged.

## Tokens

- Background `#f7f5f0`, surface `#fcfbf8`, hover `#fffdfd`, code `#efece6`.
- Borders `#e5e0d8` / `#d5cec2`; ink `#18181b`, body `#3f3d39`, muted `#66635e`.
- Sakura selection `#f6dde7`, wash `#fbf1f5`, decorative line `#eab8cc`, readable accent `#af4671` (slightly deeper than the initial palette so it meets AA on the warm paper, hover wash and code surface).
- System serif headings; system sans UI/prose; monospace code, dates and stack metadata. Base 16px; article prose 1.85 line height, max 65ch. Radius 6px.

- Dark: background `#111318`, surface `#191c23`, code `#1b1f28`, text `#ecedf1`, accent `#f0a9c8`; muted text and borders use the same semantic roles.
- Pure CSS `prefers-color-scheme` selects the theme before paint and follows live system changes. No theme switch, script or stored choice. Media-specific theme-color metadata and the SVG favicon follow the same preference.
- Shiki emits both GitHub Light and GitHub Dark colors at build time. Mermaid remains pre-rendered; the night theme uses the page's own background for diagram plates.

## Layout

- Sticky paper header with a small sakura mark, navigation and single-click bilingual switch. The hero contains only the fixed English greeting “Hey, I'm Xarth.” and a restrained static sakura branch. The header provides section navigation, and the project heading links to GitHub.
- Four projects in one row in landscape viewports from 640px wide; widths follow a geometric progression with adjacent ratio q = φ^(1/4), where φ = (1 + √5) / 2. From highest priority to lowest: q³:q²:q:1 ≈ 1.434633:1.272020:1.127838:1 (29.67%, 26.31%, 23.33%, 20.68% of the available track width). This gentle golden-root hierarchy gives NianYu and PaperSite priority without abruptly narrowing the supporting projects; two columns in portrait or narrower layouts. Source data and canonical links come from `src/data/projects.ts`; hidden projects stay hidden. Cards use plain visibility labels and tech stacks.
- Date-ordered blog rows with the existing project-linked and plain tags, without filtering or a tag registry. Article bodies stay Chinese; interface labels follow language preference and the browser locale.
- Articles keep desktop sticky TOC, copy-code controls, theme-aware code blocks and Shiki highlighting, with dark plates in the light theme for existing pre-rendered Mermaid diagrams. Small screens hide the TOC and decorative hero art, retaining horizontal scroll for wide code and tables.
- Footer, 404, focus styles, selections and interaction colors use shared tokens. Controls share small inline SVG icons. Interaction motion uses 180ms ease-out transitions and a small brand-icon rotation; respects reduced motion.

## Sakura depth and motion

- The shared layout mounts a single fixed, non-interactive Canvas 2D layer. It draws up to 10 petals on desktop and 6 on narrow viewports. A shuffled set of horizontal strata with random in-stratum positions spreads each group across the viewport while retaining the 65% side-margin bias. Initial and recycled arrivals share jittered 0.55–1.15s minimum spacing so petals appear at varied but distributed times. Dual-frequency wind, pitch-linked drag and pseudo-3D rotation keep the movement subtle.
- Layer 0: even cards, even blog rows, even paragraphs and normal lists. Layer 1: the canvas. Layer 2: odd cards and rows, headings, odd paragraphs, code, tables, diagrams (including their Markdown paragraph wrappers), summary callouts, sticky TOC and footer. The sticky header remains at 30.
- Keep main, hero, sections, grids, blog list, article shell and prose free of stacking-context-creating properties so the layers can interleave.
- The canvas never receives pointer input. Fine-pointer motion gently disturbs nearby petals; scrolling adds limited parallax. Background tabs, BFCache suspension and reduced-motion preferences stop the animation loop, including changes to the preference while the page is open. DPR is capped at 2. The fixed object pool is reused. Petal palette follows the system color scheme without per-frame CSS reads.

No external font CDNs, animation libraries, browser-side diagram runtime or new dependencies.
