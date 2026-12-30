import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://lzzz.ink',
  output: 'static',
  trailingSlash: 'always',
  markdown: {
    shikiConfig: {
      theme: 'github-light',
    },
  },
});
