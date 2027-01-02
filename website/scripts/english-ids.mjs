// A translated page keeps the #section names of its English page, so one link fits every language.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Slugger from 'github-slugger';
import { languages } from '../site.config.mjs';

const docs = fileURLToPath(new URL('../src/content/docs/', import.meta.url));
const headings = (file) => [...readFileSync(file, 'utf8').matchAll(/^#{2,6} (.+)$/gm)].map(([, text]) => text);

export const englishIds = () => {
	let ids;
	let at = 0;
	return {
		name: 'english-ids',
		element: {
			filter: ['h2', 'h3', 'h4', 'h5', 'h6'],
			visit(node, ctx) {
				if (!ids) {
					const file = ctx.fileURL ? fileURLToPath(ctx.fileURL) : '';
					const [locale, ...rest] = file.startsWith(docs) ? file.slice(docs.length).split('/') : [];
					const english = docs + rest.join('/');
					ids = [];
					if (locale in languages && existsSync(english)) {
						const slugger = new Slugger();
						ids = headings(english).map((text) => slugger.slug(text));
						const own = headings(file).length;
						if (own !== ids.length) throw new Error(`${file} has ${own} headings, and the English page has ${ids.length}.`);
					}
				}
				const id = ids[at++];
				if (id) ctx.setProperty(node, 'id', id);
			},
		},
	};
};
