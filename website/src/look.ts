// The pictures and places of the look this site is built with. site.config.mjs picks the look.
import type { ImageMetadata } from 'astro';
import settings from '@look/look.json';
import after from '@look/art/after.jpg';
import before from '@look/art/before.jpg';
import gm from '@look/art/gm.png';
import hero from '@look/art/hero.jpg';
import map from '@look/cut/map.jpg';

const cuts = import.meta.glob<ImageMetadata>('@look/cut/*.jpg', { eager: true, import: 'default' });
const cut = (name: string) => Object.entries(cuts).find(([path]) => path.endsWith(`/${name}.jpg`))![1];

export const pictures = { after, before, gm, hero, map };
export const logo = settings.logo;

/** Where each step's label sits on the map picture, in percent. */
export const stops = settings.stops.map(([x, y]) => ({
	x: (100 * (x - settings.map.left)) / settings.map.width,
	y: (100 * (y - settings.map.top)) / settings.map.height,
}));

// Each page of the docs has its own small picture: a step of the map, or the GM.
const steps: Record<string, number> = {
	'start/what-it-is': 1,
	'start/what-works-today': 6,
	'start/install': 10,
	'start/words': 5,
	'journey/levels': 8,
	'make/engines': 4,
	'make/art-and-sound': 3,
	'make/playtesting': 7,
	'make/costs': 9,
	'release/stores': 11,
	'release/itch': 2,
	'release/steam': 10,
	'release/epic': 9,
	'release/money': 12,
	'about/sources': 5,
	'about/credits': 8,
	'about/help-out': 3,
};
// The pages of the journey show a whole row of the map.
const parts: Record<string, string> = {
	journey: 'map',
	'journey/decide': 'part-1',
	'journey/prove': 'part-2',
	'journey/finish': 'part-3',
};

export function pagePicture(id: string) {
	if (parts[id]) return { image: cut(parts[id]), shape: 'wide' as const };
	if (steps[id]) return { image: cut(`step-${steps[id]}`), shape: 'tile' as const };
	return { image: gm, shape: 'gm' as const };
}
