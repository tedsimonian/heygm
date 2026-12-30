// The film "From one line to a game": six short scenes, 256 by 144.
import { C, CROSS, HERO_INK, HOUSE, KINDS, TICK, type Rect, cartridge, clamp, ease, fall, gm, hero, mix, noise, part, run, sprite, world } from './px.ts';

export const W = 256;
export const H = 144;

const room = (r: Rect) => {
	r(C.room, 0, 0, W, H);
	r('#2b2230', 0, 112, W, 32);
	r('#372c3b', 0, 112, W, 1);
};

function idea(r: Rect, t: number) {
	room(r);
	const gone = ease(part(t, 3.6, 4.3));
	const nod = t > 4.3 ? Math.round(Math.abs(Math.sin((t - 4.3) * 7)) * -3) : 0;
	gm(r, 82, 80 + nod, 2, t > 4.2 ? 'happy' : 'calm', t);
	const open = ease(part(t, 0.2, 0.7));
	const w = Math.round(mix(176 * open, 16, gone));
	const h = Math.round(mix(44 * open, 10, gone));
	const x = Math.round(128 - w / 2);
	const y = Math.round(mix(18, 84, gone));
	if (gone < 1 && w > 6) {
		r(C.paper, x + 2, y, w - 4, h);
		r(C.paper, x, y + 2, w, h - 4);
		if (gone === 0 && open === 1) {
			r(C.paper, 122, y + h, 12, 4);
			r(C.paper, 126, y + h + 4, 6, 4);
		}
	}
	if (gone > 0 || open < 1) return;
	if (t > 0.9) sprite(r, HERO_INK, 54, 31, 3);
	for (let i = 0; i < 4; i++) if (t > 1.3 + i * 0.12) r(C.pale, 82 + i * 8, 39, 4, 3);
	if (t > 1.9) sprite(r, HOUSE, 118, 27, 3);
	if (t > 1.9) r(C.ink, 120, 51, 20, 1);
	if (t > 2.6) {
		r(C.night, 158, 24, 44, 32);
		r(C.yellow, 172, 24 + Math.round(part(t, 2.7, 3.5) * 14), 12, 12);
		r(C.hill, 158, 48, 44, 8);
	}
	if (t % 0.6 < 0.3 && t < 3.4) r(C.ink, 206, 30, 2, 20);
}

const SEATS: [x: number, y: number][] = KINDS.map((_, i) => [22 + (i % 5) * 50, i < 5 ? 16 : 100]);
function board(r: Rect) {
	r(C.room, 0, 0, W, H);
	r('#2d2221', 6, 8, 244, 132);
	r(C.board, 6, 6, 244, 130);
	r('#54413d', 6, 6, 244, 1);
	for (const y of [46, 49, 92, 95]) r(C.trace, 16, y, 224, 1);
	for (const [x, y] of SEATS) {
		r(C.trace, x + 5, y < 50 ? y + 20 : 92, 1, y < 50 ? 49 - y - 20 : y - 92);
		r(C.trace, x + 8, y < 50 ? y + 20 : 92, 1, y < 50 ? 49 - y - 20 : y - 92);
		r('#2f2423', x - 6, y + 14, 26, 9);
		r(C.slot, x - 6, y + 12, 26, 8);
		r(C.ink, x, y + 15, 14, 2);
	}
	for (const x of [122, 125, 131, 134]) r(C.trace, x, 46, 1, 50);
}
function split(r: Rect, t: number) {
	board(r);
	const order = [2, 7, 5, 1, 3, 6, 8, 0, 4, 9];
	order.forEach((seat, n) => {
		const at = 0.5 + n * 0.34;
		const [x, y] = SEATS[seat]!;
		const go = part(t, at, at + 0.45);
		if (go > 0 && go < 1) {
			const rail = y < 50 ? 47 : 93;
			const a = part(go, 0, 0.3);
			const b = part(go, 0.3, 0.8);
			const px = mix(128, x + 6, b);
			const py = go < 0.8 ? mix(70, rail, a) : mix(rail, y + 16, part(go, 0.8, 1));
			r(C.yellow, px - 1, py - 1, 4, 4);
			r(C.paper, px, py, 2, 2);
		}
		const land = part(t, at + 0.45, at + 0.7);
		if (land > 0) {
			const lift = Math.round((1 - ease(land)) * -14);
			const working = land === 1 && (t * 2 + seat * 0.37) % 1 < 0.5;
			cartridge(r, KINDS[seat]!, x + 1, y + 1 + lift, 1, working ? 1 : 0);
		}
	});
	gm(r, 105, 58, 1, t < 0.5 ? 'talk' : 'think', t);
}

const CELLS: [x: number, y: number, far: number][] = [];
for (let y = 0; y < 9; y++)
	for (let x = 0; x < 17; x++) {
		const px = 2 + x * 15;
		const py = 3 + y * 16;
		if (px > 82 && px < 162 && py > 42 && py < 92) continue;
		CELLS.push([px, py, Math.hypot(px - 122, (py - 66) * 1.5)]);
	}
CELLS.sort((a, b) => a[2] - b[2]);
/** Cartridges fill the board from the middle. `much` goes from 0 to 1. */
export function crowd(r: Rect, t: number, much: number) {
	r(C.board, 0, 0, W, H);
	for (let y = 0; y < 9; y++) r(C.trace, 0, 17 + y * 16, W, 1);
	for (const x of [104, 124, 131, 151]) r(C.trace, x, 0, 1, H);
	const count = Math.round(3 + (CELLS.length - 3) * much);
	CELLS.forEach(([x, y], i) => {
		if (i < count) {
			const fresh = clamp(count - i, 0, 3) < 2 && much > 0 && much < 1;
			cartridge(r, KINDS[Math.floor(noise(i) * 10)]!, x, y - (fresh ? 3 : 0), 1, (t * 1.4 + noise(i + 90)) % 1 < 0.35 ? 1 : 0);
		} else {
			r(C.slot, x, y + 7, 11, 5);
			r(C.ink, x + 2, y + 9, 7, 1);
		}
	});
	gm(r, 105, 58, 1, 'think', t);
}
const many = (r: Rect, t: number) => crowd(r, t, ease(part(t, 0.4, 4.4)) ** 1.6);

const BUILD: [key: 'sky' | 'hills' | 'ground' | 'trees' | 'moon' | 'flag', at: number, kind: string, x: number, y: number][] = [
	['ground', 0.6, 'levels', 30, 96],
	['sky', 1.2, 'art', 60, 14],
	['hills', 1.8, 'art', 128, 62],
	['moon', 2.4, 'design', 196, 34],
	['trees', 3, 'animation', 8, 74],
	['flag', 3.5, 'code', 206, 56],
];
function build(r: Rect, t: number) {
	const o = Object.fromEntries(BUILD.map(([key, at]) => [key, t > at + 0.35 ? 1 : 0]));
	world(r, 0, 0, 2, { ...o, coins: t > 3.8, step: false });
	for (const [, at, kind, x, y] of BUILD) {
		const near = part(t, at - 0.35, at);
		const away = part(t, at + 0.6, at + 0.95);
		if (near === 0 || away === 1) continue;
		const from = x < 128 ? -30 : 270;
		cartridge(r, kind, mix(mix(from, x, ease(near)), from, away * away), y + Math.sin(t * 9) * 2, 2, 1);
		if (near === 1 && away === 0) for (let i = 0; i < 6; i++) r(i % 2 ? C.yellow : C.paper, x + 11 + Math.cos(i + t * 5) * 22, y + 13 + Math.sin(i + t * 5) * 20, 2, 2);
	}
	if (t > 4.1) hero(r, 0, 0, 2, 10, -Math.abs(Math.sin((t - 4.1) * 8)) * 4);
}

function play(r: Rect, t: number) {
	const fixed = t > 3.3;
	world(r, 0, 0, 2, { step: fixed });
	r(C.ink, 6, 6, 27, 13);
	r(C.stop, 10, 10, 5, 5);
	for (let i = 0; i < 3; i++) r(t * 3 % 3 > i ? C.mint : C.grey, 19 + i * 4, 11, 2, 3);
	if (t < 2) {
		const [x, y] = fall(part(t, 0.2, 1.9));
		if (y < 26) hero(r, 0, 0, 2, x, y);
	}
	if (t > 1.6 && t < 3) sprite(r, CROSS, 118, 60, 4);
	if (t > 2.3 && t < 4) {
		const x = mix(mix(270, 118, ease(part(t, 2.3, 3))), 270, part(t, 3.5, 4) ** 2);
		cartridge(r, 'levels', x, 76, 2, 1);
	}
	if (t > 3.9) {
		const [x, y] = run(clamp((t - 3.9) / 2.6, 0, 0.999));
		hero(r, 0, 0, 2, x, y);
	}
	if (t > 5.9) {
		const k = ease(part(t, 5.9, 6.2)) > 0.5 ? 4 : 2;
		sprite(r, TICK, 176 - k, 44, k);
	}
}

function done(r: Rect, t: number) {
	room(r);
	const y = 12 + Math.round((1 - ease(part(t, 0, 0.6))) * 40);
	const b = (c: string, i: number, j: number, w: number, h: number) => r(c, 24 + i, y + j, w, h);
	b(C.red, 2, 0, 204, 112);
	b(C.red, 0, 2, 208, 108);
	b(C.deep, 2, 106, 204, 6);
	b('#ff7a66', 4, 2, 200, 2);
	b(C.ink, 34, 14, 140, 84);
	b(C.ink, 14, 34, 6, 22);
	b(C.ink, 6, 42, 22, 6);
	b(C.yellow, 188, 30, 8, 8);
	b(C.mint, 196, 42, 8, 8);
	b(C.blue, 188, 54, 8, 8);
	b(C.paper, 180, 42, 8, 8);
	world(r, 64, y + 20, 1);
	const [hx, hy] = run((t % 2.8) / 2.8);
	hero(r, 64, y + 20, 1, hx, hy);
	if (t > 0.6)
		for (let i = 0; i < 46; i++) {
			const fallen = ((t - 0.6) * (26 + noise(i) * 30) + noise(i + 50) * 150) % 160;
			const x = noise(i + 9) * W + Math.sin(t * 3 + i) * 4;
			if (i % 3 && x > 22 && x < 234 && fallen > y - 4) continue;
			r([C.yellow, C.mint, C.pink, C.blue][i % 4]!, x, fallen - 8, 3, 3);
		}
}

export const SCENES: { seconds: number; draw: (r: Rect, t: number) => void; still: number }[] = [
	{ seconds: 5.4, draw: idea, still: 3.55 },
	{ seconds: 5, draw: split, still: 4.8 },
	{ seconds: 5.4, draw: many, still: 5 },
	{ seconds: 5.6, draw: build, still: 5 },
	{ seconds: 7, draw: play, still: 6.8 },
	{ seconds: 6, draw: done, still: 2.2 },
];
