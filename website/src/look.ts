// The pictures of the site, and the steps of the journey.
import type { ImageMetadata } from 'astro';
import after from './look/art/after.jpg';
import before from './look/art/before.jpg';
import gm from './look/art/gm.png';
import hero from './look/art/hero.jpg';

const cuts = import.meta.glob<ImageMetadata>('./look/cut/*.jpg', { eager: true, import: 'default' });
const cut = (name: string) => Object.entries(cuts).find(([path]) => path.endsWith(`/${name}.jpg`))![1];

export const pictures = { after, before, gm, hero };

/** Screens of the app, taken from the real window with an example game, in dark and light. */
const app = import.meta.glob<ImageMetadata>('./look/app/*.webp', { eager: true, import: 'default' });
const SCREENS = ['start', 'question', 'picked', 'cost', 'studio', 'runs', 'roadmap', 'story', 'editor'] as const;
export type Screen = (typeof SCREENS)[number];
const shot = (screen: string, theme: string) => app[`./look/app/${screen}-${theme}.webp`]!;
export const screens = Object.fromEntries(
	SCREENS.map((name) => [name, { dark: shot(name, 'dark'), light: shot(name, 'light') }])
) as Record<Screen, { dark: ImageMetadata; light: ImageMetadata }>;

/** Small pixel pictures for what is in the studio. r red, y yellow, m mint, b blue, p pink, w paper. */
export const kit: { key: string; page?: string; rows: string[] }[] = [
	{ key: 'story', rows: ['........', 'bwwwwwwb', 'bwyywyyb', 'bwwwwwwb', 'bwyywywb', 'bwwwwwwb', 'bbbbbbbb', '...rr...'] },
	{ key: 'art', page: 'make/art-and-sound/', rows: ['..pppp..', '.prpppp.', 'pppppypp', 'pbpppppp', 'pppp..pp', 'pmppp.p.', '.ppppp..', '..ppp...'] },
	{ key: 'sound', page: 'make/art-and-sound/', rows: ['...bbbbb', '...bbbbb', '...b...b', '...b...b', '...b...b', '.bbb.bbb', 'bbbbbbbb', '.bb..bb.'] },
	{ key: 'systems', rows: ['yyy.....', 'ywy..mmm', 'yyyyymwm', '..y..mmm', '..y.....', '..yyyrrr', '.....rwr', '.....rrr'] },
	{ key: 'balance', page: 'learn/balance/', rows: ['...yy...', 'yyyyyyyy', 'y..yy..y', 'y..yy..y', 'rrryybbb', '.r.yy.b.', '...yy...', '..yyyy..'] },
	{ key: 'code', page: 'make/gm/', rows: ['........', '..m..m..', '.m....m.', 'm..ww..m', 'm..ww..m', '.m....m.', '..m..m..', '........'] },
	{ key: 'engine', page: 'make/engines/', rows: ['...bb...', '.b.bb.b.', '..bbbb..', 'bbb..bbb', 'bbb..bbb', '..bbbb..', '.b.bb.b.', '...bb...'] },
	{ key: 'online', rows: ['yy....yy', 'yy....yy', '........', 'yyyrryyy', 'yyyrryyy', '........', 'yy....yy', 'yy....yy'] },
	{ key: 'words', rows: ['rrrrr...', 'rwrwr...', 'rrrrr...', 'rwwrrbbb', 'rrrrrbwb', '.r..bbbb', '....bwwb', '....bbbb'] },
	{ key: 'tests', page: 'make/playtesting/', rows: ['........', '.mmmmmm.', 'mmwmmymm', 'mwwwmmrm', 'mmwmmmmm', 'mmmmmmmm', 'mm....mm', '........'] },
	{ key: 'players', page: 'learn/feedback/', rows: ['.pppppp.', 'pppppppp', 'ppwppwpp', 'pppppppp', 'ppwwwwpp', '.pppppp.', '..pp....', '..p.....'] },
	{ key: 'release', page: 'release/stores/', rows: ['...rr...', '..rrrr..', '..rwwr..', '..rwwr..', '.rrrrrr.', 'rrrrrrrr', 'r..yy..r', '...yy...'] },
];

/** The lessons on the home page: the question each one answers is in the words of the page. */
export const lessons = ['pillars', 'kinds-of-fun', 'will-it-work', 'what-to-leave-out', 'feedback', 'balance', 'parts-together', 'art-direction', 'stutter'];

/** The picture of each of the 8 steps: which cartridge of art/map.jpg it is, counted from 1. */
const stepArt = [2, 6, 9, 10, 7, 11, 12, 8];
/** The steps in order. `label` is the picture on the cartridge in src/stage/pixels.ts, counted from 0. */
export const steps = [
	'journey/try/#1-idea',
	'journey/try/#2-prototype',
	'journey/make/#3-plan',
	'journey/make/#4-build',
	'journey/make/#5-demo',
	'journey/make/#6-polish',
	'journey/release/#7-release',
	'journey/release/#8-new-game',
].map((page, i) => ({ page, label: stepArt[i] - 1, image: cut(`step-${stepArt[i]}`) }));

// Each page of the docs has its own small picture: a step of the map, or the GM.
const tiles: Record<string, number> = {
	'start/what-it-is': 1,
	'start/install': 10,
	'start/words': 5,
	'journey/levels': 8,
	'make/engines': 4,
	'make/art-and-sound': 3,
	'make/playtesting': 7,
	'make/costs': 9,
	'learn/pillars': 6,
	'learn/kinds-of-fun': 1,
	'learn/will-it-work': 9,
	'learn/what-to-leave-out': 10,
	'learn/feedback': 5,
	'learn/balance': 4,
	'learn/parts-together': 8,
	'learn/art-direction': 3,
	'learn/stutter': 7,
	'release/stores': 11,
	'release/itch': 2,
	'release/steam': 10,
	'release/epic': 9,
	'release/money': 12,
	'about/sources': 5,
	'about/credits': 8,
	'about/help-out': 3,
};
// The pages of the journey show the cartridges of their steps.
const parts: Record<string, [from: number, to: number]> = {
	journey: [0, 8],
	'journey/try': [0, 2],
	'journey/make': [2, 6],
	'journey/release': [6, 8],
};

export function pagePictures(id: string) {
	if (parts[id]) return { images: steps.slice(...parts[id]).map((s) => s.image), shape: 'wide' as const };
	if (tiles[id]) return { images: [cut(`step-${tiles[id]}`)], shape: 'tile' as const };
	return { images: [gm], shape: 'gm' as const };
}
