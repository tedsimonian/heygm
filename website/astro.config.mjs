import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { base, languages, look, name, repoUrl, site, tagline } from './site.config.mjs';

const lookFolder = new URL(`./src/looks/${look}/`, import.meta.url);
const { fonts } = JSON.parse(readFileSync(new URL('look.json', lookFolder), 'utf8'));

const wordsOf = (locale) => {
	const file = new URL(`./src/content/i18n/${locale}.json`, import.meta.url);
	return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
};
const english = wordsOf('en');

/** A menu heading in every language of the site. A language without the word shows English. */
function heading(key) {
	const others = Object.entries(languages)
		.filter(([locale]) => locale !== 'root')
		.map(([locale, { lang }]) => [lang ?? locale, wordsOf(locale)[key] ?? english[key]]);
	return { label: english[key], translations: Object.fromEntries(others) };
}

export default defineConfig({
	site,
	base: base || '/',
	trailingSlash: 'always',
	vite: { resolve: { alias: { '@look': fileURLToPath(lookFolder).replace(/\/$/, '') } } },
	integrations: [
		starlight({
			title: name,
			description: tagline,
			locales: languages,
			favicon: '/favicon.svg',
			customCss: [
				...fonts,
				`./src/looks/${look}/look.css`,
				'./src/styles/site.css',
			],
			components: {
				Hero: './src/components/Hero.astro',
				PageTitle: './src/components/PageTitle.astro',
				SiteTitle: './src/components/SiteTitle.astro',
				SocialIcons: './src/components/SiteLinks.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
			},
			sidebar: [
				{
					...heading('menu.start'),
					items: ['start/what-it-is', 'start/what-works-today', 'start/install', 'start/words'],
				},
				{
					...heading('menu.journey'),
					items: ['journey', 'journey/decide', 'journey/prove', 'journey/finish', 'journey/levels'],
				},
				{
					...heading('menu.make'),
					items: ['make/gm', 'make/engines', 'make/art-and-sound', 'make/playtesting', 'make/costs'],
				},
				{
					...heading('menu.release'),
					items: ['release/stores', 'release/itch', 'release/steam', 'release/epic', 'release/money'],
				},
				{ ...heading('menu.about'), items: ['about/sources', 'about/credits', 'about/help-out'] },
			],
		}),
	],
});
