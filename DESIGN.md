# Editorial Light × Sakura

A warm-paper, ink-and-blush engineering journal. The static Astro site uses system fonts, local CSS and a small set of inline SVG accents. Article content, links and data remain unchanged.

## Tokens

- Background `#f7f5f0`, surface `#fcfbf8`, hover `#fffdfd`, code `#efece6`.
- Borders `#e5e0d8` / `#d5cec2`; ink `#18181b`, body `#3f3d39`, muted `#66635e`.
- Sakura selection `#f6dde7`, wash `#fbf1f5`, decorative line `#eab8cc`, readable accent `#af4671` (slightly deeper than the initial palette so it meets AA on the warm paper, hover wash and code surface).
- System serif headings; system sans UI/prose; monospace code, dates and stack metadata. Base 16px; article prose 1.85 line height, max 65ch. Radius 6px.

## Layout

- Sticky paper header with a small sakura mark, navigation and single-click bilingual switch. The hero retains the fixed English greeting “Hey, I'm Xarth.” and uses a restrained static sakura branch instead of statistics or a language chart.
- Four projects in one row, with width ratio 10:9:8:8, in landscape viewports from 640px wide; two columns in portrait or narrower layouts. Source data and canonical links come from `src/data/projects.ts`; hidden projects stay hidden. Cards use plain visibility labels and tech stacks.
- Date-ordered blog rows with the existing project-linked and plain tags, without filtering or a tag registry. Article bodies stay Chinese; interface labels follow language preference and the browser locale.
- Articles keep desktop sticky TOC, copy-code controls, warm code blocks with light Shiki highlighting and dark plates for existing pre-rendered Mermaid diagrams. Small screens hide the TOC and decorative hero art, retaining horizontal scroll for wide code and tables.
- Footer, 404, focus styles, selections and interaction colors use shared tokens. Motion is limited to 180ms ease-out interaction transitions and a small brand-icon rotation; respects reduced motion.

No external font CDNs, animation libraries, additional client runtimes, particle effects, or new dependencies.
