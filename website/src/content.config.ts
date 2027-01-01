import { defineCollection } from 'astro:content';
import { docsLoader, i18nLoader } from '@astrojs/starlight/loaders';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';
import { z } from 'astro/zod';
import english from './content/i18n/en.json';

export const collections = {
	docs: defineCollection({
		loader: docsLoader(),
		schema: docsSchema(),
	}),
	i18n: defineCollection({
		loader: i18nLoader(),
		// The English file decides which words exist. A word missing in another language shows in English.
		schema: i18nSchema({
			extend: z.object(Object.fromEntries(Object.keys(english).map((key) => [key, z.string().optional()]))),
		}),
	}),
};
