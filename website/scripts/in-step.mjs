// Is the website still in step with the app? It compares the app now with the app at the
// last check, `upTo` in in-step.json, and lists what a person has to look at. It uses no AI.
//   node website/scripts/in-step.mjs          lists the work, and ends with 1 if there is some
//   node website/scripts/in-step.mjs --done   remembers that the site matches main as it is now
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DOCS = 'website/src/content/docs';
const WORDS = 'website/src/content/i18n';
const CATALOG = 'src/shared/i18n/messages/en';

/** The names of buttons and screens that a page shows in bold. */
export const boldNames = (text) =>
	[...text.matchAll(/\*\*(.+?)\*\*|<b>(.+?)<\/b>/g)].flatMap((m) => (m[1] ?? m[2]).split(' > ')).map((name) => name.trim().replace(/[.:,]$/, ''));

/** Each list is work of one kind. Every list empty means that the site is in step. */
export function inStep(root) {
	const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
	const read = (file) => readFileSync(join(root, file), 'utf8');
	const { upTo, pictures } = JSON.parse(read('website/in-step.json'));
	const before = (file) => {
		try {
			return execFileSync('git', ['show', `${upTo}:${file}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
		} catch {
			return undefined;
		}
	};
	const changed = git('diff', '--name-only', upTo, '--').split('\n').filter(Boolean);
	const has = new Set(changed);
	const catalog = (at) => {
		const files = at ? git('ls-tree', '--name-only', at, `${CATALOG}/`).split('\n').filter(Boolean) : readdirSync(join(root, CATALOG)).map((name) => `${CATALOG}/${name}`);
		return new Set(files.filter((file) => file.endsWith('.json')).flatMap((file) => Object.values(JSON.parse(at ? before(file) : read(file))).filter((word) => typeof word === 'string')).map((word) => word.replace(/\.$/, '')));
	};

	const languages = readdirSync(join(root, WORDS)).map((name) => name.replace('.json', '')).filter((tag) => tag !== 'en');
	const folders = new Set(languages.map((tag) => tag.toLowerCase()));
	const isEnglish = (file) => file.startsWith(`${DOCS}/`) && !folders.has(file.slice(DOCS.length + 1).split('/')[0]);
	const pages = readdirSync(join(root, DOCS), { recursive: true }).map((name) => `${DOCS}/${name.replaceAll('\\', '/')}`).filter((file) => /\.mdx?$/.test(file) && isEnglish(file));

	// What people can see that is new. The note of each change says it in a few words. Repairs are left out.
	const news = changed.filter((file) => file.startsWith('release-notes/changes/') && existsSync(join(root, file))).flatMap((file) => {
		const old = new Set((JSON.parse(before(file) ?? '{}').entries ?? []).map((entry) => JSON.stringify(entry)));
		return (JSON.parse(read(file)).entries ?? []).filter((entry) => entry.kind !== 'fix' && !old.has(JSON.stringify(entry))).map((entry) => `${entry.kind}: ${entry.title}. ${entry.body ?? ''} (${file})`);
	});

	const oldPictures = Object.entries(pictures).flatMap(([name, sources]) => {
		const moved = changed.filter((file) => !/\.test\.|TestKit/.test(file) && sources.some((source) => file.startsWith(source)));
		const retaken = ['dark', 'light'].every((theme) => has.has(`website/src/look/app/${name}-${theme}.webp`));
		return moved.length && !retaken ? [`${name}: ${moved.join(', ')}`] : [];
	});

	// A name in bold that the app had at the last check and has no more.
	const [was, now] = [catalog(upTo), catalog()];
	const goneNames = ['README.md', ...pages].flatMap((file) => [...new Set(boldNames(read(file)))].filter((name) => was.has(name) && !now.has(name)).map((name) => `"${name}" in ${file}`));
	// A picture's source that moved away would never report a change again.
	const goneSources = Object.entries(pictures).flatMap(([name, sources]) => sources.filter((source) => !existsSync(join(root, source))).map((source) => `${name}: ${source}`));

	const untranslated = [];
	const english = JSON.parse(read(`${WORDS}/en.json`));
	const oldEnglish = JSON.parse(before(`${WORDS}/en.json`) ?? '{}');
	for (const tag of languages) {
		const words = JSON.parse(read(`${WORDS}/${tag}.json`));
		const oldWords = JSON.parse(before(`${WORDS}/${tag}.json`) ?? '{}');
		for (const key of Object.keys(english)) {
			if (!(key in words)) untranslated.push(`${tag}: ${key} is missing`);
			else if (english[key] !== oldEnglish[key] && words[key] === oldWords[key] && words[key] !== english[key]) untranslated.push(`${tag}: ${key} still says the old words`);
		}
		for (const file of pages) {
			const twin = file.replace(DOCS, `${DOCS}/${tag.toLowerCase()}`);
			if (!existsSync(join(root, twin))) untranslated.push(`${tag}: ${twin} is missing`);
			else if (has.has(file) && !has.has(twin)) untranslated.push(`${tag}: ${twin} did not change with the English page`);
		}
		if (has.has('README.md') && !has.has(`docs/readme/${tag}.md`)) untranslated.push(`${tag}: docs/readme/${tag}.md did not change with README.md`);
	}
	return { news, oldPictures, goneNames, goneSources, untranslated };
}

const TITLES = {
	news: 'New in the app. Does a page or the home page need it?',
	oldPictures: 'Pictures whose screen changed. Take them again, or look and leave them',
	goneNames: 'Names on a page that the app no longer uses',
	goneSources: 'Sources in in-step.json that are gone. Name the new place',
	untranslated: 'Not in every language yet',
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
	if (process.argv.includes('--done')) {
		const file = join(root, 'website/in-step.json');
		const main = execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim().slice(0, 9);
		writeFileSync(file, readFileSync(file, 'utf8').replace(/"upTo": "\w+"/, `"upTo": "${main}"`));
		console.log(`In step with ${main}.`);
	} else {
		const work = Object.entries(inStep(root)).filter(([, list]) => list.length);
		for (const [kind, list] of work) console.log(`\n${TITLES[kind]} (${list.length}):\n${list.map((line) => `- ${line}`).join('\n')}`);
		console.log(work.length ? '' : 'The website is in step with the app.');
		process.exitCode = work.length ? 1 : 0;
	}
}
