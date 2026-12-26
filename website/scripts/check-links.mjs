// Checks every link and picture inside the built site: the page must exist, and so must the #section.
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { base, site } from '../site.config.mjs';

const dist = new URL('../dist', import.meta.url).pathname;
const pages = readdirSync(dist, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
const html = new Map(pages.map((f) => [f, readFileSync(join(dist, f), 'utf8')]));
const problems = [];
let checked = 0;

for (const [file, text] of html) {
	if (file === '404.html') continue;
	const from = new URL(`${base}/${file.replace(/index\.html$/, '')}`, site);
	for (const [, raw] of text.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
		const url = new URL(raw.replaceAll('&amp;', '&'), from);
		if (url.origin !== site) continue;
		checked++;
		if (!`${url.pathname}/`.startsWith(`${base}/`)) {
			problems.push(`${file}: ${raw} leaves the site folder`);
			continue;
		}
		let target = decodeURIComponent(url.pathname.slice(base.length + 1));
		if (target === '' || target.endsWith('/')) target += 'index.html';
		if (!existsSync(join(dist, target))) problems.push(`${file}: ${raw} goes to a missing page`);
		else if (url.hash && !html.get(relative('.', target))?.includes(`id="${decodeURIComponent(url.hash.slice(1))}"`))
			problems.push(`${file}: ${raw} goes to a missing section`);
	}
}

if (problems.length) {
	console.error(problems.join('\n'));
	process.exit(1);
}
console.log(`Checked ${checked} links on ${pages.length} pages. All good.`);
