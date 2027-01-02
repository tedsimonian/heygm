import { existsSync, readFileSync } from 'node:fs';
import { defineConfig } from 'astro/config';
import { satteri } from '@astrojs/markdown-satteri';
import starlight from '@astrojs/starlight';
import { englishIds } from './scripts/english-ids.mjs';
import { base, languages, name, repoUrl, site, tagline } from './site.config.mjs';
import counting from './src/counting/index.mjs';

const wordsOf = (lang) => {
	const file = new URL(`./src/content/i18n/${lang}.json`, import.meta.url);
	return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
};
const english = wordsOf('en');

/** A menu heading in every language of the site. A language without the word shows English. */
function heading(key) {
	const others = Object.entries(languages)
		.filter(([locale]) => locale !== 'root')
		.map(([, { lang }]) => [lang, wordsOf(lang)[key] ?? english[key]]);
	return { label: english[key], translations: Object.fromEntries(others) };
}

export default defineConfig({
	site,
	base: base || '/',
	trailingSlash: 'always',
	markdown: { processor: satteri({ hastPlugins: [englishIds] }) },
	// Old addresses of pages that moved
	redirects: {
		'/start/what-works-today/': '/start/what-it-is/',
		'/start/words/': '/start/what-it-is/',
		'/journey/': '/features/roadmap/',
		'/journey/try/': '/features/roadmap/',
		'/journey/make/': '/features/roadmap/',
		'/journey/release/': '/features/roadmap/',
		'/journey/levels/': '/features/roadmap/',
		'/journey/decide/': '/features/roadmap/',
		'/journey/prove/': '/features/roadmap/',
		'/journey/finish/': '/features/roadmap/',
		'/make/gm/': '/features/studio/',
		'/make/engines/': '/guides/engines/',
		'/make/art-and-sound/': '/features/art-and-sound/',
		'/make/playtesting/': '/features/playtesting/',
		'/make/costs/': '/setup/costs/',
		'/release/stores/': '/guides/stores/',
		'/release/itch/': '/guides/stores/',
		'/release/steam/': '/guides/stores/',
		'/release/epic/': '/guides/stores/',
		'/release/money/': '/guides/stores/',
	},
	integrations: [
		counting(),
		starlight({
			title: name,
			description: tagline,
			locales: languages,
			favicon: '/favicon.svg',
			customCss: [
				'@fontsource-variable/onest',
				'@fontsource/pixelify-sans/600.css',
				'@fontsource/handjet/vietnamese-600.css',
				'@fontsource/handjet/latin-600.css',
				'@fontsource/handjet/latin-ext-600.css',
				'./src/look/look.css',
				'./src/styles/site.css',
			],
			components: {
				LanguageSelect: './src/components/LanguageSelect.astro',
				Hero: './src/components/Hero.astro',
				PageTitle: './src/components/PageTitle.astro',
				SiteTitle: './src/components/SiteTitle.astro',
				SocialIcons: './src/components/SiteLinks.astro',
				ThemeSelect: './src/components/ThemeSelect.astro',
			},
			sidebar: [
				{
					...heading('menu.start'),
					items: [
						'start/what-it-is',
						'start/install',
						'start/first-game',
						'start/your-own-game',
					],
				},
				{
					...heading('menu.features'),
					items: [
						'features/studio',
						'features/questions',
						'features/roadmap',
						'features/keep-building',
						'features/story',
						'features/editors',
						'features/one-record',
						'features/playtesting',
						'features/try-first',
						'features/art-and-sound',
						'features/game-tools',
						'features/engine-setup',
						'features/launch',
						'features/after-launch',
					],
				},
				{
					...heading('menu.setup'),
					items: [
						'setup/ai',
						'setup/computers',
						'setup/plugins',
						'setup/voice-and-shortcuts',
						'setup/costs',
					],
				},
				{
					...heading('menu.guides'),
					items: [
						'guides/not-fun',
						'guides/engines',
						'guides/online-play',
						'guides/languages',
						'guides/stores',
					],
				},
				{
					...heading('menu.learn'),
					items: [
						'learn',
						'learn/pillars',
						'learn/kinds-of-fun',
						'learn/will-it-work',
						'learn/what-to-leave-out',
						'learn/feedback',
						'learn/balance',
						'learn/parts-together',
						'learn/art-direction',
						'learn/stutter',
					],
				},
				{
					...heading('menu.about'),
					items: [
						'about/sources',
						'about/credits',
						'about/help-out',
						'about/privacy',
					],
				},
			],
		}),
	],
});
