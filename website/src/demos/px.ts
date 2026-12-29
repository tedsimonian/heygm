// Small pixel pictures that move. Every picture is made of rectangles, so it stays sharp at any size.
export type Rect = (color: string, x: number, y: number, w: number, h: number) => void;

export const C = {
	ink: '#2a1018', paper: '#fff6e6', red: '#e8432f', deep: '#b5301f', yellow: '#ffc83d', mint: '#7fd8b5', leaf: '#4fc79f',
	blue: '#5b8def', pink: '#ff8fa8', night: '#3b2a66', hill: '#5b3f94', star: '#8f7ac0', earth: '#b5562f',
	room: '#221b26', board: '#42322f', slot: '#5d4845', trace: '#8a5f3a', gold: '#e0a24a', grey: '#6d6374', pale: '#a79db0', stop: '#ff6a55',
};
const LETTERS: Record<string, string> = {
	k: C.ink, w: C.paper, r: C.red, y: C.yellow, m: C.mint, g: C.leaf, b: C.blue, p: C.pink, h: C.hill, e: C.earth, a: C.pale, d: C.grey, s: C.stop,
};

export const clamp = (v: number, from = 0, to = 1) => Math.min(to, Math.max(from, v));
/** How far `t` is between two moments, from 0 to 1. */
export const part = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
export const ease = (k: number) => 1 - (1 - k) ** 3;
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The same "random" number for the same input, so a picture never flickers. */
export const noise = (n: number) => {
	const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
	return v - Math.floor(v);
};

export function sprite(r: Rect, rows: string[], x: number, y: number, k = 1, only?: string) {
	rows.forEach((row, j) => {
		for (let i = 0; i < row.length; i++) if (row[i] !== '.') r(only ?? LETTERS[row[i]]!, Math.round(x) + i * k, Math.round(y) + j * k, k, k);
	});
}

export const HERO = ['.wwww.', 'wwwwww', 'wwkkkw', 'wwkwkw', 'wwwwww', '.w..w.'];
/** The hero in purple, for light paper. */
export const HERO_INK = HERO.map((row) => row.replace(/[wk]/g, (c) => (c === 'w' ? 'h' : 'w')));
export const TREE = ['...g...', '..ggg..', '.ggggg.', '..ggg..', '.ggggg.', 'ggggggg', '...e...'];
export const HOUSE = ['...ss...', '..ssss..', '.ssssss.', 'ssssssss', '.eeeeee.', '.ekeeye.', '.ekeeye.', '.ekeeee.'];
export const OWL = ['e....e', 'eeeeee', 'ywkywk', 'eeyyee', 'eaaaae', '.eaae.', '.y..y.'];
export const LAMP = ['..y..', '.kkk.', 'kywyk', 'kywyk', '.kkk.'];
export const TICK = ['......m', '.....mm', 'm...mm.', 'mm.mm..', '.mmm...', '..m....'];
export const CROSS = ['s....s', 'ss..ss', '.ssss.', '.ssss.', 'ss..ss', 's....s'];
export const COIN = ['.yy.', 'yyyy', 'yyyy', '.yy.'];
export const CHEST = ['.eeeeee.', 'eeeeeeee', 'yyyyyyyy', 'eeekkeee', 'eeeyyeee', 'eeeeeeee'];
export const FISH = ['.bbb..b', 'bbbbbbb', 'bkbbbbb', '.bbb..b'];
export const SWORD = ['.....w', '....ww', '...ww.', 'y.ww..', '.yy...', 'e.y...'];

/** The little pictures on the cartridges, one for each kind of guy. */
export const ICONS: Record<string, [color: string, rows: string[]]> = {
	design: [C.yellow, ['.rrr.', 'r...r', 'r.y.r', '.rrr.']],
	story: [C.yellow, ['bbbbb', 'b.b.b', 'bbbbb', '..b..']],
	levels: [C.yellow, ['....e', '...ee', '.eeee', 'eeeee']],
	ui: [C.blue, ['kkkkk', 'k.y.k', 'k.m.k', 'kkkkk']],
	sound: [C.blue, ['....k', '..k.k', 'k.k.k', 'k.k.k']],
	art: [C.pink, ['.pp..', 'pppp.', 'pr.b.', '.pp..']],
	animation: [C.pink, ['r....', '.r..r', '..rr.', '.....']],
	code: [C.leaf, ['gg.gg', '.....', 'g.ggg', 'ggg..']],
	tests: [C.leaf, ['....g', 'g..gg', 'gggg.', '.gg..']],
	release: [C.red, ['.r...', '.rrr.', '.rr..', '.k...']],
};
export const KINDS = Object.keys(ICONS);

/** A cartridge, 11 by 13 at size 1. `glow` lights its edge while it works. */
export function cartridge(r: Rect, kind: string, x: number, y: number, k = 1, glow = 0) {
	const [color, icon] = ICONS[kind]!;
	x = Math.round(x);
	y = Math.round(y);
	if (glow > 0.5) r(C.paper, x - k, y - k, 13 * k, 15 * k);
	r(color, x, y, 11 * k, 12 * k);
	r(C.ink, x + k, y + k, 9 * k, k);
	r(C.paper, x + 2 * k, y + 3 * k, 7 * k, 7 * k);
	sprite(r, icon, x + 3 * k, y + 5 * k, k);
	for (let i = 0; i < 4; i++) r(C.gold, x + (2 + i * 2) * k, y + 12 * k, k, k);
}

export type Mood = 'calm' | 'happy' | 'think' | 'talk';
/** The GM: a red handheld with a face, 46 by 26 at size 1. */
export function gm(r: Rect, x: number, y: number, k = 1, mood: Mood = 'calm', t = 0) {
	x = Math.round(x);
	y = Math.round(y);
	const b = (c: string, i: number, j: number, w: number, h: number) => r(c, x + i * k, y + j * k, w * k, h * k);
	b(C.red, 1, 0, 44, 26);
	b(C.red, 0, 1, 46, 24);
	b(C.deep, 1, 24, 44, 2);
	b('#ff7a66', 2, 1, 42, 1);
	b(C.ink, 12, 3, 22, 19);
	b(C.ink, 5, 7, 2, 6);
	b(C.ink, 3, 9, 6, 2);
	b(C.yellow, 40, 6, 2, 2);
	b(C.mint, 42, 9, 2, 2);
	b(C.blue, 40, 12, 2, 2);
	b(C.paper, 38, 9, 2, 2);
	face(b, mood, t);
}
function face(b: Rect, mood: Mood, t: number) {
	const blink = t % 3.4 > 3.25;
	if (mood === 'happy') {
		for (const i of [16, 26]) {
			b(C.paper, i, 9, 1, 2);
			b(C.paper, i + 1, 8, 2, 1);
			b(C.paper, i + 3, 9, 1, 2);
		}
		b(C.yellow, 19, 15, 8, 1);
		b(C.yellow, 20, 16, 6, 2);
		return;
	}
	const look = mood === 'think' ? Math.round(Math.sin(t * 2.5) * 2) : 0;
	for (const i of [16, 26]) b(C.paper, i + look, blink ? 10 : 8, 4, blink ? 1 : 4);
	if (mood === 'talk' && t % 0.4 < 0.2) b(C.yellow, 20, 15, 6, 3);
	else b(C.yellow, 20, 16, 6, 1);
}

export interface World {
	/** 0 is plain grey shapes, 1 is finished art. Each part can be ahead of the others. */
	sky?: number;
	hills?: number;
	ground?: number;
	trees?: number;
	moon?: number;
	flag?: number;
	step?: boolean;
	coins?: boolean;
	/** Only draw the finished art left of this line, and grey shapes right of it. */
	wipe?: number;
}
/** The example game, Moon Hop: 128 by 72 at size 1. */
export function world(r: Rect, ox: number, oy: number, k: number, o: World = {}) {
	const at = (c: string, x: number, y: number, w: number, h: number) => r(c, ox + x * k, oy + y * k, w * k, h * k);
	const { sky = 1, hills = 1, ground = 1, trees = 1, moon = 1, flag = 1, step = true, coins = true, wipe } = o;
	const plain = (v: number, x: number) => (wipe === undefined ? v < 1 : x >= wipe);
	const box = (v: number, c: string, grey: string, x: number, y: number, w: number, h: number) => {
		if (wipe === undefined || x + w <= wipe || x >= wipe) return at(plain(v, x) ? grey : c, x, y, w, h);
		at(c, x, y, wipe - x, h);
		at(grey, wipe, y, x + w - wipe, h);
	};
	box(sky, C.night, '#332c39', 0, 0, 128, 72);
	for (let i = 0; i < 30; i++) if (!plain(sky, (i * 37) % 128)) at(i % 3 ? C.star : C.paper, (i * 37) % 128, (i * 23) % 38, 1, 1);
	box(moon, C.paper, C.pale, 100, 8, 9, 9);
	for (let x = 0; x < 128; x += 4) {
		const h = plain(hills, x) ? 12 : 11 + 7 * Math.sin(x / 11) + 4 * Math.sin(x / 5);
		const top = Math.round(54 - h);
		box(hills, C.hill, '#443b4c', x, top, 4, Math.min(30, 72 - top));
	}
	const land: [number, number, number][] = [[0, 44, 54], [84, 44, 54]];
	if (step) land.push([59, 11, 56]);
	for (const [x, w, y] of land) {
		box(ground, C.earth, C.grey, x, y, w, 72 - y);
		box(ground, C.mint, C.pale, x, y, w, w === 11 ? 3 : 4);
	}
	for (const x of [5, 116]) {
		if (plain(trees, x)) at(C.pale, x + 1, 47, 5, 7);
		else for (const [j, row] of TREE.entries()) for (let i = 0; i < 7; i++) if (row[i] !== '.') at(row[i] === 'e' ? '#7a3a20' : C.leaf, x + i, 47 + j, 1, 1);
	}
	box(flag, C.paper, C.pale, 106, 39, 1, 15);
	if (!plain(flag, 107)) at(C.stop, 107, 39, 6, 4);
	if (coins) for (let i = 0; i < 5; i++) {
		const x = 30 + i * 17;
		box(flag, C.yellow, C.pale, x, 28 + ((i * 7) % 9) - (i % 2) * 4, 2, 2);
	}
}

const arc = (from: number, to: number, up: number, k: number): [number, number] => [mix(from, to, k), -up * 4 * k * (1 - k)];
/** Where the hero is in one run over the step, for `p` from 0 to 1. */
export function run(p: number): [x: number, y: number] {
	if (p < 0.25) return [8 + p * 112, 0];
	if (p < 0.45) return arc(36, 61, 15, (p - 0.25) / 0.2);
	if (p < 0.5) return [61, 2];
	if (p < 0.7) return arc(61, 88, 15, (p - 0.5) / 0.2);
	if (p < 0.8) return [88 + (p - 0.7) * 70, 0];
	return [95, -Math.abs(Math.sin((p - 0.8) * 47)) * 5];
}
/** The same run with no step in the middle: the jump is too short, and the hero falls. */
export function fall(p: number): [x: number, y: number] {
	if (p < 0.4) return [8 + p * 70, 0];
	const k = (p - 0.4) / 0.35;
	return [36 + k * 32, -60 * k + 78 * k * k];
}
export function hero(r: Rect, ox: number, oy: number, k: number, x: number, y: number, color?: string) {
	sprite(r, HERO, ox + Math.round(x) * k, oy + Math.round(48 + y) * k, k, color);
}
