// The small pictures a reader can play with. `v` holds what the buttons and sliders say, `t` the seconds since the last change.
import {
	C, CHEST, COIN, CROSS, FISH, HERO_INK, HOUSE, KINDS, LAMP, OWL, SWORD, TICK, TREE, type Rect,
	cartridge, clamp, ease, fall, gm, hero, mix, noise, part, run, sprite, world,
} from './px.ts';
import { crowd } from './story.ts';

export type Values = Record<string, number>;
export interface Scene {
	w: number;
	h: number;
	draw: (r: Rect, t: number, v: Values) => void;
	/** One line under the picture: what just happened. */
	say?: (v: Values) => string;
	/** The moment to show when a reader wants less motion. */
	still: number;
	/** Seconds until the picture stops moving. Without it, the picture loops. */
	ends?: number;
}

const dots = (r: Rect, at: (k: number) => [number, number]) => {
	for (let k = 0; k <= 1; k += 0.07) {
		const [x, y] = at(k);
		r(C.yellow, x + 2, 50 + y, 2, 1);
	}
};
const hop = (from: number, to: number, up: number) => (k: number): [number, number] => [mix(from, to, k), -up * 4 * k * (1 - k)];
const JUMPS: ((k: number) => [number, number])[] = [
	hop(36, 88, 24),
	(k) => {
		const u = (k * 2) % 1;
		return [mix(36, 88, k), k < 0.5 ? -(40 * u - 28 * u * u) : k === 1 ? 0 : -(12 + 44 * u - 56 * u * u)];
	},
	(k) => [mix(36, 88, k), k < 0.25 ? -28 * Math.sin((k / 0.25) * (Math.PI / 2)) : -28 * (1 - (k - 0.25) / 0.75)],
];

const jump: Scene = {
	w: 128,
	h: 72,
	still: 1.1,
	draw(r, t, v) {
		world(r, 0, 0, 1, { step: false, coins: false });
		const path = JUMPS[v.kind!]!;
		dots(r, path);
		const long = v.kind === 2 ? 3 : 2.1;
		const p = (t % long) / long;
		const [x, y] = p < 0.2 ? [8 + p * 140, 0] : p < 0.8 ? path((p - 0.2) / 0.6) : [88 + (p - 0.8) * 60, 0];
		if (v.kind === 2 && p > 0.33 && p < 0.8) {
			r(C.pink, x - 2, 44 + y, 10, 1);
			r(C.pink, x, 42 + y, 6, 2);
			r(C.paper, x + 2, 45 + y, 1, 3);
		}
		hero(r, 0, 0, 1, x, y);
	},
	say: (v) => ['One button, and every jump counts.', 'A second chance in the air, so players can be braver.', 'Slow and dreamy, with time to look around.'][v.kind!]!,
};

const fleet: Scene = {
	w: 256,
	h: 144,
	still: 1,
	draw: (r, t, v) => crowd(r, t, (v.much! / 100) ** 1.5 * ease(part(t, 0, 0.5))),
	say: (v) => (v.much! < 20 ? '"Make the jump a bit longer." A small job needs a small crew.' : v.much! < 65 ? '"Build the second world." Levels, art, music and code all move at once.' : '"Get the whole demo ready." Your GM fills the studio.'),
};

const playtest: Scene = {
	w: 128,
	h: 72,
	still: 2.6,
	draw(r, t, v) {
		world(r, 0, 0, 1, { step: v.step === 1 });
		r(C.ink, 3, 3, 15, 7);
		r(C.stop, 5, 5, 3, 3);
		for (let i = 0; i < 3; i++) r((t * 3) % 3 > i ? C.mint : C.grey, 10 + i * 2, 6, 1, 1);
		const p = (t % 3.2) / 2.6;
		if (v.step === 1) {
			hero(r, 0, 0, 1, ...run(Math.min(p, 0.999)));
			if (p > 0.72) sprite(r, TICK, 86, 24, 2);
			return;
		}
		const [x, y] = fall(Math.min(p, 1));
		if (y < 24) hero(r, 0, 0, 1, x, y);
		if (p > 0.72) sprite(r, CROSS, 58, 30, 2);
	},
	say: (v) => (v.step ? 'It gets across every time. This build can go to you.' : "It falls every time. This build goes back to the levels guy, with the pictures."),
};

const swap: Scene = {
	w: 128,
	h: 72,
	still: 1,
	draw(r, t, v) {
		world(r, 0, 0, 1, { wipe: Math.round(v.wipe! * 1.28) });
		const line = Math.round(v.wipe! * 1.28);
		const [x, y] = run((t % 2.8) / 2.8);
		if (x < line) hero(r, 0, 0, 1, x, y);
		else r(C.pale, x, 48 + y, 6, 6);
		r(C.yellow, line - 1, 0, 1, 72);
		r(C.yellow, line - 3, 32, 5, 8);
	},
};

const loot: Scene = {
	w: 192,
	h: 84,
	still: 9,
	ends: 1.4,
	draw(r, t, v) {
		r(C.night, 0, 0, 192, 84);
		r(C.hill, 0, 64, 192, 20);
		for (let i = 0; i < 60; i++) {
			const x = 6 + (i % 15) * 12;
			const y = 8 + Math.floor(i / 15) * 18;
			const open = part(t, i * 0.012, i * 0.012 + 0.2);
			const win = noise(i + 3) * 100 < v.chance!;
			if (open === 1 && win) {
				r('#5a4a86', x - 1, y - 5, 10, 16);
				sprite(r, LAMP, x + 1.5, y - 4);
			}
			sprite(r, CHEST, x, y + (open > 0 && open < 1 ? 1 : 2), 1, open === 1 && !win ? '#4c3a78' : undefined);
		}
	},
	say(v) {
		const lit = Math.round((1 - (1 - v.chance! / 100) ** 5) * 100);
		return `Open five chests, and ${lit} players in 100 reach the bridge with a lamp. ${lit < 60 ? 'That will feel unfair.' : lit > 97 ? 'Nobody has to go looking.' : 'Most make it, and finding one still feels good.'}`;
	},
};

const clash: Scene = {
	w: 192,
	h: 84,
	still: 9,
	ends: 1.6,
	draw(r, t, v) {
		r(C.night, 0, 0, 192, 84);
		r(C.leaf, 0, 50, 192, 34);
		r(C.mint, 0, 50, 192, 2);
		r(C.blue, 0, 54, 34, 30);
		r('#8fb2f5', 0, 54, 34, 2);
		sprite(r, FISH, 6 + Math.sin(t) * 3, 60, 2, '#bcd2ff');
		sprite(r, FISH, 18 - Math.sin(t) * 3, 76, 1, '#bcd2ff');
		for (const [i, x] of [170, 180].entries()) {
			const y = 54 + i * 12 - Math.round(Math.abs(Math.sin(t * 3 + i)) * 2);
			r(C.stop, x, y, 8, 6);
			r(C.ink, x + 1, y + 1, 2, 2);
			r(C.ink, x + 5, y + 1, 2, 2);
		}
		const share = 1 / (1 + Math.exp(-(v.fish! - 10) / 1.6));
		for (let i = 0; i < 24; i++) {
			const fishing = (i + 0.5) / 24 < share;
			const slot = fishing ? i : 23 - i;
			const to = fishing ? 38 + (slot % 8) * 7 : 160 - (slot % 8) * 7;
			const x = mix(96 + (noise(i) - 0.5) * 40, to, ease(part(t, noise(i + 5) * 0.4, 1.3)));
			hero(r, 0, 2 + Math.floor(slot / 8) * 9, 1, x, -Math.abs(Math.sin(part(t, 0, 1.3) * 12 + i)) * 2);
		}
		sprite(r, FISH, 40, 12, 2);
		sprite(r, SWORD, 140, 10, 2);
		for (let i = 0; i < Math.round(v.fish! / 2); i++) sprite(r, COIN, 57 - 17 + i * 5, 28);
		for (let i = 0; i < 5; i++) sprite(r, COIN, 134 + i * 5, 28);
		if (Math.abs(v.fish! - 10) > 3 && t > 1) {
			r(C.yellow, 90, 8, 12, 22);
			r(C.ink, 94, 11, 4, 10);
			r(C.ink, 94, 23, 4, 4);
		}
	},
	say: (v) => (v.fish! > 13 ? 'Fishing pays so well that nobody fights. That systems clash is worth catching early.' : v.fish! < 7 ? 'Fishing barely pays, so the pond stays empty.' : 'Both are worth doing, so players pick what they enjoy.'),
};

const ripple: Scene = {
	w: 192,
	h: 84,
	still: 9,
	ends: 2.6,
	draw(r, t, v) {
		r(C.board, 0, 0, 192, 84);
		const seats: [string, number, number][] = [['levels', 18, 10], ['story', 18, 48], ['code', 152, 10], ['tests', 152, 48]];
		for (const [, x, y] of seats) {
			const left = x < 96;
			r(C.trace, left ? x + 22 : 122, y + 12, left ? 74 - x - 26 : x - 122, 1);
			r(C.trace, left ? x + 22 : 122, y + 15, left ? 74 - x - 26 : x - 122, 1);
		}
		r(C.paper, 70, 8, 52, 68);
		r(C.stop, 70, 8, 5, 68);
		for (let i = 0; i < 4; i++) r('#d8cdbd', 80, 48 + i * 6, 34 - (i % 2) * 10, 2);
		sprite(r, HERO_INK, 80, 28);
		const long = 6 + v.long! * 2.4;
		for (let k = 0; k <= 1; k += 0.1) r(C.stop, 86 + k * long, 32 - 12 * 4 * k * (1 - k), 1, 1);
		r(C.hill, 80, 36, 6, 2);
		r(C.hill, 84 + long, 36, 6, 2);
		seats.forEach(([kind, x, y], i) => {
			const go = part(t, 0.2 + i * 0.45, 0.65 + i * 0.45);
			const got = go === 1;
			if (go > 0 && !got) r(C.yellow, mix(x < 96 ? 68 : 122, x < 96 ? x + 22 : x, go) - 1, y + 12, 4, 4);
			cartridge(r, kind, x, y + (got && t < 1.1 + i * 0.45 ? -2 : 0), 2, got ? 1 : 0);
			if (got) sprite(r, TICK, x < 96 ? x - 12 : x + 27, y + 9);
		});
	},
	say: (v) => `The jump is now ${v.long} blocks long. The gap in the level, the hero's line about it, the code and the test all match.`,
};

const net: Scene = {
	w: 192,
	h: 84,
	still: 1.6,
	draw(r, t, v) {
		r(C.room, 0, 0, 192, 84);
		const late = [0.05, 0.28, 0.9][v.net!]!;
		const at = (time: number, ox: number) => {
			const p = (((time % 2.4) + 2.4) % 2.4) / 2.4;
			const x = p < 0.5 ? p * 2 : 2 - p * 2;
			hero(r, ox, 0, 1, 6 + x * 62, -Math.abs(Math.sin(p * Math.PI * 4)) * 14);
		};
		for (const ox of [4, 108]) {
			r(C.ink, ox - 2, 6, 84, 60);
			r(C.night, ox, 8, 80, 56);
			r(C.mint, ox, 54, 80, 3);
			r(C.earth, ox, 57, 80, 7);
			r(C.paper, ox + 62, 14, 7, 7);
		}
		at(t, 4);
		const jumpy = v.net === 2 ? Math.floor(t / 0.45) * 0.45 : t;
		at(jumpy - late, 108);
		for (let i = 0; i < 5; i++) {
			const p = (t / (0.5 + late) + i / 5) % 1;
			const lost = v.net === 2 && i % 2 === 1;
			if (lost && p > 0.5) continue;
			r(lost ? C.stop : C.yellow, 87 + p * 18, 30 + (i % 3) * 6, 2, 2);
		}
		for (let i = 0; i < 3; i++) r(i < 3 - v.net! ? (v.net === 2 ? C.stop : C.mint) : C.grey, 91 + i * 4, 76 - i * 3, 3, 3 + i * 3);
	},
	say: (v) => ['Your friend sees you move almost as it happens.', "Your friend sees you a moment late. HeyGM's guide covers how to hide it.", 'Some of it never arrives, and you jump from place to place. Nobody should lose an item here.'][v.net!]!,
};

const crash: Scene = {
	w: 192,
	h: 84,
	still: 9,
	ends: 1.8,
	draw(r, t, v) {
		r(C.board, 0, 0, 192, 84);
		const kinds = [C.stop, C.stop, C.stop, C.yellow, C.stop, C.yellow, C.blue];
		const count: Record<string, number> = {};
		const col: Record<string, number> = { [C.stop]: 16, [C.yellow]: 80, [C.blue]: 136 };
		if (v.group && t > 1.5) r(C.paper, 12, 8, 62, 70), r(C.board, 13, 9, 60, 68);
		for (let i = 0; i < 42; i++) {
			const color = kinds[i % 7]!;
			const n = (count[color] = (count[color] ?? -1) + 1);
			const wild: [number, number] = [6 + noise(i) * 172, 6 + noise(i + 60) * 64];
			const tidy: [number, number] = [col[color]! + (n % 5) * 11, 62 - Math.floor(n / 5) * 11];
			const k = v.group ? ease(part(t, (i % 9) * 0.05, 0.9 + (i % 9) * 0.05)) : 1 - ease(part(t, 0, 0.6));
			const x = mix(wild[0], tidy[0], k);
			const y = mix(wild[1], tidy[1], k);
			r(C.paper, x, y, 9, 10);
			r(color, x, y, 9, 3);
			r('#cfc3b2', x + 1, y + 5, 7, 1);
			r('#cfc3b2', x + 1, y + 7, 5, 1);
		}
	},
	say: (v) => (v.group ? 'Three causes. The big pile gets fixed first.' : '42 crash reports, all shouting at once.'),
};

const computers: Scene = {
	w: 192,
	h: 84,
	still: 5,
	draw(r, t, v) {
		r(C.room, 0, 0, 192, 84);
		r('#372c3b', 0, 70, 192, 14);
		for (let c = 0; c < 3; c++) {
			const x = 6 + c * 63;
			const on = c < v.many!;
			r(on ? C.pale : '#3c3342', x, 12, 54, 44);
			r(on ? C.board : '#2a2330', x + 3, 15, 48, 38);
			r(on ? C.pale : '#3c3342', x + 22, 56, 10, 8);
			r(on ? C.paper : '#3c3342', x + 14, 64, 26, 4);
			if (!on) continue;
			for (let i = 0; i < 6; i++) {
				const at = c * 0.5 + i * 0.12;
				if (t < at) continue;
				cartridge(r, KINDS[(c * 6 + i) % 10]!, x + 6 + (i % 3) * 15, 18 + Math.floor(i / 3) * 17 - Math.round((1 - ease(part(t, at, at + 0.3))) * 8), 1, (t * 1.5 + i * 0.3 + c * 0.2) % 1 < 0.4 ? 1 : 0);
			}
			if (c > 0) for (let i = 0; i < 3; i++) r(C.yellow, x - 9 + ((t * 9 + i * 3) % 9), 33, 2, 2);
		}
	},
	say: (v) => ['', 'One computer, and it does everything.', 'The gaming PC next door takes half the jobs.', 'Three computers, one studio. You still talk to one GM.'][v.many!]!,
};

const budget: Scene = {
	w: 192,
	h: 60,
	still: 9,
	ends: 2.6,
	draw(r, t, v) {
		r(C.room, 0, 0, 192, 60);
		const end = 8 + (v.limit! / 50) * 132;
		const spent = Math.min(end, 8 + ease(part(t, 0.1, 2)) * 136);
		for (let i = 0; i < 27; i++) {
			const x = 8 + i * 5;
			if (x < spent - 2) sprite(r, COIN, x, 30);
			else r('#3c3342', x, 30, 4, 4);
		}
		r(C.paper, end + 1, 18, 1, 26);
		r(C.stop, end + 1, 18, 8, 6);
		const asks = spent >= end;
		gm(r, 144, 26, 1, asks ? 'talk' : 'calm', t);
		if (asks) {
			r(C.paper, 150, 4, 34, 15);
			r(C.paper, 162, 19, 4, 3);
			for (let i = 0; i < 3; i++) r(C.ink, 159 + i * 7, 10, 3, 3);
		}
	},
	say: (v) => `At $${v.limit}, HeyGM stops and asks you before it goes on.`,
};

const voice: Scene = {
	w: 192,
	h: 60,
	still: 2.6,
	draw(r, t) {
		r(C.room, 0, 0, 192, 60);
		const p = t % 5;
		for (let i = 0; i < 18; i++) {
			const loud = p < 2.2 ? 2 + Math.abs(Math.sin(t * 7 + i * 0.9) * Math.sin(t * 2.1 + i * 0.35)) * 26 : 2;
			r(p < 2.2 ? C.mint : C.grey, 8 + i * 4, 30 - loud / 2, 2, loud);
		}
		const words = [9, 5, 12, 7, 6, 10, 4, 8];
		let x = 0;
		let y = 0;
		r('#3a3040', 86, 12, 52, 36);
		words.forEach((w, i) => {
			if (x + w > 42) (x = 0), (y += 7);
			if (p > 0.5 + i * 0.25) r(C.paper, 91 + x, 18 + y, w, 3);
			x += w + 2;
		});
		const go = ease(part(p, 2.8, 3.3));
		if (go > 0) cartridge(r, 'sound', 154, 16 - Math.round((1 - go) * 10), 2, p > 3.4 && p % 0.5 < 0.25 ? 1 : 0);
	},
};

const stutter: Scene = {
	w: 192,
	h: 84,
	still: 2,
	draw(r, t, v) {
		const hitch = v.bad ? 1.1 : 0;
		const shown = (time: number) => (hitch && time % hitch > hitch - 0.22 ? time - (time % hitch) + hitch - 0.22 : time);
		r(C.night, 0, 0, 192, 56);
		const far = shown(t) * 46;
		for (let i = 0; i < 14; i++) r(C.hill, ((i * 32 - far * 0.4) % 224 + 224) % 224 - 32, 30 + (i % 3) * 5, 22, 20);
		r(C.mint, 0, 44, 192, 3);
		r(C.earth, 0, 47, 192, 9);
		for (let i = 0; i < 5; i++) sprite(r, TREE, ((i * 48 - far) % 240 + 240) % 240 - 24, 37);
		hero(r, 0, -10, 1, 88, -Math.abs(Math.sin(shown(t) * 5)) * 12);
		r(C.room, 0, 56, 192, 28);
		r(C.grey, 0, 68, 192, 1);
		for (let i = 0; i < 64; i++) {
			const time = Math.floor(t * 16) / 16 - (63 - i) / 16;
			const slow = hitch && ((time % hitch) + hitch) % hitch > hitch - 0.09;
			const tall = slow ? 22 : 7 + noise(Math.round(time * 16)) * 2;
			r(slow ? C.stop : C.mint, i * 3, 83 - tall, 2, tall);
		}
	},
	say: (v) => (v.bad ? 'Same average speed, but the red frames took too long. Your eye catches every one.' : 'Every frame is on time, so the run looks smooth.'),
};

const branch: Scene = {
	w: 192,
	h: 84,
	still: 9,
	ends: 2.6,
	draw(r, t, v) {
		r(C.night, 0, 0, 192, 84);
		for (let i = 0; i < 26; i++) r(i % 3 ? C.star : C.paper, (i * 53) % 192, (i * 29) % 84, 1, 1);
		const spots: [number, number][] = [[10, 32], [58, 32], [106, 8], [106, 56], [156, 8], [156, 56]];
		const wire = (a: number, b: number, on: boolean, k = 1) => {
			const [x1, y1] = spots[a]!;
			const [x2, y2] = spots[b]!;
			for (let i = 0; i <= 12 * k; i++) r(on ? C.yellow : C.star, mix(x1 + 28, x2 - 3, i / 12), mix(y1 + 10, y2 + 10, i / 12), 2, 2);
		};
		const way = v.pick ? [0, 1, 3, 5] : [0, 1, 2, 4];
		for (const [a, b] of [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5]] as const) wire(a, b, false);
		const p = part(t, 0.1, 2.1) * 3;
		way.slice(1).forEach((b, i) => p > i && wire(way[i]!, b, true, clamp(p - i)));
		spots.forEach(([x, y], i) => {
			const on = way.includes(i) && p >= way.indexOf(i);
			r(on ? C.yellow : '#54427f', x - 2, y - 2, 30, 24);
			r(on ? C.paper : '#7a68a6', x, y, 26, 20);
			const dim = on ? undefined : '#54427f';
			if (i === 0) sprite(r, OWL, x + 7, y + 3, 2, dim);
			if (i === 1) sprite(r, HERO_INK, x + 7, y + 4, 2, dim);
			if (i === 2) sprite(r, LAMP, x + 8, y + 5, 2, dim);
			if (i === 3) sprite(r, TREE, x + 6, y + 3, 2, dim);
			if (i === 4) sprite(r, HOUSE, x + 5, y + 2, 2, dim);
			if (i === 5) sprite(r, CHEST, x + 5, y + 5, 2, dim);
		});
	},
	say: (v) => (v.pick ? 'Pip trusts the forest, and finds what the owl was hiding.' : 'Pip takes the lamp, and gets home just before the moon goes down.'),
};

/** Forty chests in a row, by three ways of making luck. */
function pulls(v: Values) {
	const out: boolean[] = [];
	let dry = 0;
	for (let i = 0; i < 40; i++) {
		const roll = noise(i + v.seed! * 61);
		const bag = Math.floor(noise(Math.floor(i / 5) + v.seed! * 17 + 5) * 5);
		const win = v.way === 2 ? i % 5 === bag : roll < 0.2 || (v.way === 1 && dry >= 6);
		dry = win ? 0 : dry + 1;
		out.push(win);
	}
	return out;
}
function longest(list: boolean[]) {
	let most = 0;
	let now = 0;
	for (const win of list) {
		now = win ? 0 : now + 1;
		most = Math.max(most, now);
	}
	return most;
}
const luck: Scene = {
	w: 192,
	h: 52,
	still: 9,
	ends: 1.7,
	draw(r, t, v) {
		r(C.night, 0, 0, 192, 52);
		pulls(v).forEach((win, i) => {
			const x = 7 + (i % 20) * 9;
			const y = 8 + Math.floor(i / 20) * 22;
			if (t < i * 0.035) return r('#54427f', x, y + 3, 7, 7);
			if (!win) return r('#7a68a6', x, y + 3, 7, 7);
			r('#5a4a86', x - 1, y - 3, 9, 16);
			sprite(r, LAMP, x + 1, y - (t < i * 0.035 + 0.15 ? 3 : 0));
			r(C.yellow, x, y + 9, 7, 2);
		});
	},
	say(v) {
		const list = pulls(v);
		const won = list.filter(Boolean).length;
		const feel = ['Exciting, and sometimes cruel.', 'After six empty chests, the next one always pays.', 'One in every five, shuffled.'][v.way!];
		return `${won} lamps in 40 chests, and ${longest(list)} empty ones in a row at worst. ${feel}`;
	},
};

const walk: Scene = {
	w: 128,
	h: 72,
	still: 1.6,
	draw(r, t, v) {
		const fix = v.fix!;
		const long = [4.6, 2, 4.6, 2.6][fix]!;
		const p = (t % long) / long;
		r(C.night, 0, 0, 128, 72);
		for (let i = 0; i < 24; i++) r(i % 3 ? C.star : C.paper, (i * 37) % 128, (i * 23) % 40, 1, 1);
		r(C.paper, 98, 6 + (fix === 3 ? p * 34 : 0), 9, 9);
		for (let x = 0; x < 128; x += 4) r(C.hill, x, 46 - Math.round(5 * Math.sin(x / 13)), 4, 20);
		const end = fix === 1 ? 62 : 112;
		r(C.earth, 0, 54, end, 18);
		r(C.mint, 0, 54, end, 4);
		if (fix === 1) {
			r(C.earth, 88, 54, 40, 18);
			r(C.mint, 88, 54, 40, 4);
		}
		let x = mix(4, end - 8, Math.min(1, p * 1.15));
		let y = 0;
		if (fix === 1) {
			const jump = part(p, 0.45, 0.8);
			x = p < 0.45 ? mix(4, 54, p / 0.45) : mix(54, 92, jump) + part(p, 0.8, 1) * 14;
			y = -Math.sin(jump * Math.PI) * 14;
		}
		if (fix === 2)
			for (let i = 0; i < 4; i++) {
				const star = 24 + i * 24;
				const near = Math.abs(x + 3 - star);
				if (near < 8) y = -14 * (1 - (near / 8) ** 2);
				if (x + 3 < star) sprite(r, COIN, star - 2, 32);
			}
		hero(r, 0, 0, 1, x, y);
		if (fix === 0) for (let i = 0; i < 3; i++) if ((t * 1.5) % 4 > i + 1) r(C.paper, x + 1 + i * 3, 41, 2, 2);
	},
	say: (v) =>
		[
			'A long walk with nothing to do. This is where people get bored.',
			'Half the walk, and the next jump comes twice as fast.',
			'The same walk, with something to reach for.',
			"The moon sinks while you're out there, and suddenly you hurry.",
		][v.fix!]!,
};

/** What is left of the sales on itch.io, Steam and the Epic Games Store. */
const KEEP = [
	(sales: number) => sales * 0.9,
	(sales: number) => sales * 0.7,
	(sales: number) => Math.min(sales, 1e6) + Math.max(0, sales - 1e6) * 0.88,
];
const money = (amount: number) => `$${Math.round(amount).toLocaleString('en-US')}`;
const share: Scene = {
	w: 192,
	h: 66,
	still: 9,
	ends: 1,
	draw(r, t, v) {
		r(C.room, 0, 0, 192, 66);
		const sales = v.copies! * 10;
		const tall = 14 + 44 * Math.sqrt(v.copies! / 5000);
		KEEP.forEach((keep, i) => {
			const x = 17 + i * 64;
			const all = Math.round(tall * ease(part(t, i * 0.12, 0.5 + i * 0.12)));
			const mine = Math.round((all * keep(sales)) / sales);
			r(C.stop, x, 62 - all, 30, all);
			r(C.yellow, x, 62 - mine, 30, mine);
			for (let y = 59; y >= 62 - all; y -= 4) r(y >= 62 - mine ? '#e0a92a' : '#c94a3a', x, y, 30, 1);
		});
		r(C.grey, 8, 62, 176, 1);
	},
	say(v) {
		const sales = v.copies! * 10;
		const [itch, steam, epic] = KEEP.map((keep) => money(keep(sales)));
		return `${v.copies!.toLocaleString('en-US')} copies at $10 make ${money(sales)}. You keep ${itch} on itch.io at its usual 10%, ${steam} on Steam, or ${epic} on Epic, before card fees, refunds and taxes.`;
	},
};

const ROAD = ['design', 'levels', 'story', 'code', 'tests', 'art', 'release', 'animation'];
const road: Scene = {
	w: 256,
	h: 76,
	still: 9,
	ends: 1.4,
	draw(r, t, v) {
		r(C.board, 0, 0, 256, 76);
		r(C.trace, 14, 53, 228, 1);
		r(C.trace, 14, 56, 228, 1);
		const now = v.step!;
		r(C.mint, 14, 53, now * 31, 4);
		for (let i = 0; i < 26; i++) if (i % 2 === 0) r(now === 3 || now === 4 ? C.yellow : C.trace, 119 + i, 22, 1, 1);
		r(C.trace, 119, 22, 1, 6);
		r(C.trace, 145, 22, 1, 6);
		ROAD.forEach((kind, i) => {
			const x = 8 + i * 31;
			r('#2f2423', x - 3, 60, 28, 7);
			r(C.slot, x - 3, 58, 28, 7);
			const up = i === now ? 4 + Math.round((1 - ease(part(t, 0, 0.5))) * 14) : 0;
			cartridge(r, kind, x, 31 - up, 2, i === now ? 1 : 0);
			if (i < now) sprite(r, TICK, x + 14, 26);
		});
	},
	say: (v) =>
		[
			'One sentence, one feeling, and the few things that must stay true.',
			'Plain shapes and the core loop. Find out if it is fun while it is still cheap.',
			'How big, what it looks like, and which parts come first.',
			'One part at a time, playable the moment it is ready.',
			'Real people play it. What they say goes straight back into Build.',
			'Bugs, balance and the hundred small touches. New features wait.',
			'A checklist for your store, and you press the button.',
			'Listen, fix, and make the next update better than the last.',
		][v.step!]!,
};

/** Six approved parts of a game: one at a time with the person, or one after another. */
const keep: Scene = {
	w: 192,
	h: 84,
	still: 4.6,
	draw(r, t, v) {
		r(C.board, 0, 0, 192, 84);
		r(C.trace, 8, 46, 176, 1);
		r(C.trace, 8, 49, 176, 1);
		const alone = v.on === 1;
		const each = alone ? 0.8 : 2.3;
		const p = t % (alone ? 6.4 : 7.4);
		const now = Math.min(6, Math.floor(p / each));
		const since = p - now * each;
		const asks = alone ? now === 6 : since > 0.8;
		for (let i = 0; i < 6; i++) {
			const x = 8 + i * 31;
			r('#2f2423', x - 3, 47, 28, 6);
			r(C.slot, x - 3, 45, 28, 6);
			if (i > now) {
				r(C.slot, x + 1, 20, 20, 24);
				r(C.board, x + 2, 21, 18, 22);
				continue;
			}
			const works = i === now && since < 0.8;
			cartridge(r, ROAD[i]!, x, 19 - (works ? Math.round((1 - ease(part(since, 0, 0.35))) * 12) : 0), 2, works ? 1 : 0);
			if (!works) sprite(r, TICK, x + 14, 12);
		}
		gm(r, 73, 56, 1, asks ? 'talk' : 'calm', t);
		if (!asks) return;
		r(C.paper, 126, 57, 26, 17);
		r(C.paper, 122, 65, 4, 3);
		for (let i = 0; i < 5; i++) r(C.stop, 135 + i * 2, 60 + i, 2, 11 - i * 2);
	},
	say: (v) => (v.on ? 'All six parts, one after another. You come back to a bigger game.' : 'One part, then you play it. The next one starts when you say so.'),
};

export const SCENE = { jump, fleet, playtest, swap, loot, clash, ripple, net, crash, computers, budget, voice, stutter, branch, road, luck, walk, share, keep };
export type SceneName = keyof typeof SCENE;
