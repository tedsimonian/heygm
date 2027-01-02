// The pictures of the site, and the steps of the journey.
import type { ImageMetadata } from 'astro';
import after from './look/art/after.jpg';
import before from './look/art/before.jpg';
import gm from './look/art/gm.png';
import hero from './look/art/hero.jpg';

const cuts = import.meta.glob<ImageMetadata>('./look/cut/*.jpg', { eager: true, import: 'default' });
const cut = (name: string) => Object.entries(cuts).find(([path]) => path.endsWith(`/${name}.jpg`))![1];

export const pictures = { after, before, gm, hero };

/** Screens of the app, taken from the real window with an example game, in dark and light. `round` is drawn from the design. */
const app = import.meta.glob<ImageMetadata>('./look/app/*.webp', { eager: true, import: 'default' });
const SCREENS = [
	'start', 'question', 'picked', 'cost', 'studio', 'runs', 'roadmap', 'decisions', 'story', 'editor', 'judge', 'keep', 'round', 'players', 'players-today',
	'judge-card', 'judge-failed', 'judge-switch', 'places', 'said', 'said-card', 'connections',
] as const;
export type Screen = (typeof SCREENS)[number];
const shot = (screen: string, theme: string) => app[`./look/app/${screen}-${theme}.webp`]!;
export const screens = Object.fromEntries(
	SCREENS.map((name) => [name, { dark: shot(name, 'dark'), light: shot(name, 'light') }])
) as Record<Screen, { dark: ImageMetadata; light: ImageMetadata }>;

/** Small pixel pictures for what is in the studio. r red, y yellow, m mint, b blue, p pink, w paper. */
export const kit: { key: string; page?: string; rows: string[] }[] = [
	{ key: 'story', page: 'features/story/', rows: ['........', 'bwwwwwwb', 'bwyywyyb', 'bwwwwwwb', 'bwyywywb', 'bwwwwwwb', 'bbbbbbbb', '...rr...'] },
	{ key: 'art', page: 'features/art-and-sound/', rows: ['..pppp..', '.prpppp.', 'pppppypp', 'pbpppppp', 'pppp..pp', 'pmppp.p.', '.ppppp..', '..ppp...'] },
	{ key: 'sound', page: 'features/art-and-sound/', rows: ['...bbbbb', '...bbbbb', '...b...b', '...b...b', '...b...b', '.bbb.bbb', 'bbbbbbbb', '.bb..bb.'] },
	{ key: 'systems', page: 'features/editors/', rows: ['yyy.....', 'ywy..mmm', 'yyyyymwm', '..y..mmm', '..y.....', '..yyyrrr', '.....rwr', '.....rrr'] },
	{ key: 'balance', page: 'learn/balance/', rows: ['...yy...', 'yyyyyyyy', 'y..yy..y', 'y..yy..y', 'rrryybbb', '.r.yy.b.', '...yy...', '..yyyy..'] },
	{ key: 'code', page: 'features/studio/', rows: ['........', '..m..m..', '.m....m.', 'm..ww..m', 'm..ww..m', '.m....m.', '..m..m..', '........'] },
	{ key: 'engine', page: 'guides/engines/', rows: ['...bb...', '.b.bb.b.', '..bbbb..', 'bbb..bbb', 'bbb..bbb', '..bbbb..', '.b.bb.b.', '...bb...'] },
	{ key: 'online', page: 'guides/online-play/', rows: ['yy....yy', 'yy....yy', '........', 'yyyrryyy', 'yyyrryyy', '........', 'yy....yy', 'yy....yy'] },
	{ key: 'words', page: 'guides/languages/', rows: ['rrrrr...', 'rwrwr...', 'rrrrr...', 'rwwrrbbb', 'rrrrrbwb', '.r..bbbb', '....bwwb', '....bbbb'] },
	{ key: 'tests', page: 'features/playtesting/', rows: ['........', '.mmmmmm.', 'mmwmmymm', 'mwwwmmrm', 'mmwmmmmm', 'mmmmmmmm', 'mm....mm', '........'] },
	{ key: 'players', page: 'learn/feedback/', rows: ['.pppppp.', 'pppppppp', 'ppwppwpp', 'pppppppp', 'ppwwwwpp', '.pppppp.', '..pp....', '..p.....'] },
	{ key: 'release', page: 'guides/stores/', rows: ['...rr...', '..rrrr..', '..rwwr..', '..rwwr..', '.rrrrrr.', 'rrrrrrrr', 'r..yy..r', '...yy...'] },
];

/** The lessons on the home page: the question each one answers is in the words of the page. */
export const lessons = ['pillars', 'kinds-of-fun', 'will-it-work', 'what-to-leave-out', 'feedback', 'balance', 'parts-together', 'art-direction', 'stutter'];

/** The picture of each of the 8 steps: which cartridge of art/map.jpg it is, counted from 1. */
const stepArt = [2, 6, 9, 10, 7, 11, 12, 8];
/** The steps in order. `label` is the picture on the cartridge in src/stage/pixels.ts, counted from 0. */
export const steps = [
	'features/roadmap/#1-idea',
	'features/roadmap/#2-prototype',
	'features/roadmap/#3-plan',
	'features/roadmap/#4-build',
	'features/roadmap/#5-demo',
	'features/roadmap/#6-polish',
	'features/roadmap/#7-release',
	'features/roadmap/#8-new-game',
].map((page, i) => ({ page, label: stepArt[i] - 1, image: cut(`step-${stepArt[i]}`) }));

// Each page of the docs has its own small picture: a step of the map, or the GM.
const tiles: Record<string, number> = {
	'start/what-it-is': 1,
	'start/install': 10,
	'start/first-game': 6,
	'start/your-own-game': 8,
	'features/questions': 5,
	'features/keep-building': 9,
	'features/story': 2,
	'features/editors': 4,
	'features/one-record': 9,
	'features/playtesting': 7,
	'features/try-first': 6,
	'features/art-and-sound': 3,
	'features/game-tools': 10,
	'features/engine-setup': 4,
	'features/launch': 11,
	'features/after-launch': 12,
	'setup/ai': 1,
	'setup/computers': 8,
	'setup/plugins': 10,
	'setup/voice-and-shortcuts': 5,
	'setup/costs': 9,
	'guides/not-fun': 6,
	'guides/engines': 4,
	'guides/online-play': 7,
	'guides/languages': 5,
	'guides/stores': 11,
	'learn/pillars': 6,
	'learn/kinds-of-fun': 1,
	'learn/will-it-work': 9,
	'learn/what-to-leave-out': 10,
	'learn/feedback': 5,
	'learn/balance': 4,
	'learn/parts-together': 8,
	'learn/art-direction': 3,
	'learn/stutter': 7,
	'about/sources': 5,
	'about/credits': 8,
	'about/help-out': 3,
	'about/privacy': 7,
};
// The page of the Roadmap shows the cartridges of all its steps.
const parts: Record<string, [from: number, to: number]> = { 'features/roadmap': [0, 8] };

export function pagePictures(id: string) {
	if (parts[id]) return { images: steps.slice(...parts[id]).map((s) => s.image), shape: 'wide' as const };
	if (tiles[id]) return { images: [cut(`step-${tiles[id]}`)], shape: 'tile' as const };
	return { images: [gm], shape: 'gm' as const };
}
