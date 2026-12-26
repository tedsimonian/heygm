import { defineCollection } from 'astro:content';
import { docsLoader } from '@astrojs/starlight/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { z } from 'astro/zod';

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		schema: docsSchema({
			extend: z.object({
				// Shown as a badge under the page title. Leave it out for pages that are plain facts.
				status: z.enum(['works', 'testing', 'planned']).optional(),
			}),
		}),
	}),
};
