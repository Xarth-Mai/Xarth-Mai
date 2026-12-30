import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
const webLink = z.url({ protocol: /^https?$/ });
const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    published: z.coerce.date(),
    developed: z.coerce.date().optional(),
    seriesOrder: z.number().int().positive().optional(),
    tags: z.array(z.union([
      z.string().min(1),
      z.object({ project: webLink }),
      z.object({
        label: z.string().min(1),
        href: z.string().refine(value => /^https?:\/\//i.test(value) || /^\/(?![\/\\])/.test(value), 'Tag link must be HTTP(S) or a local path'),
      }),
    ])).default([]),
    draft: z.boolean().default(false),
  }),
});
export const collections = { blog };
