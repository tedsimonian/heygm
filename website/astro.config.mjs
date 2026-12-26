import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { base, name, repoUrl, site, tagline } from './site.config.mjs';

export default defineConfig({
	site,
	base: base || '/',
	trailingSlash: 'always',
	integrations: [
		starlight({
			title: name,
			description: tagline,
			favicon: '/favicon.svg',
			social: [{ icon: 'github', label: 'GitHub', href: repoUrl }],
			customCss: [
				'@fontsource-variable/gabarito',
				'@fontsource-variable/nunito-sans',
				'./src/styles/overworld.css',
			],
			components: {
				Hero: './src/components/Hero.astro',
				PageTitle: './src/components/PageTitle.astro',
			},
			sidebar: [
				{
					label: 'Start here',
					items: ['start/what-it-is', 'start/what-works-today', 'start/install', 'start/words'],
				},
				{
					label: 'The journey',
					items: ['journey', 'journey/decide', 'journey/prove', 'journey/finish', 'journey/levels'],
				},
				{
					label: 'Making the game',
					items: ['make/director', 'make/engines', 'make/art-and-sound', 'make/playtesting', 'make/costs'],
				},
				{
					label: 'Releasing the game',
					items: ['release/stores', 'release/itch', 'release/steam', 'release/epic', 'release/money'],
				},
				{ label: 'About', items: ['about/sources', 'about/credits', 'about/help-out'] },
			],
		}),
	],
});
