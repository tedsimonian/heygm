// Everything the console shows on its screen, drawn in big pixels, and the pictures on the cartridge labels.
export const W = 96;
export const H = 67;
type Ctx = CanvasRenderingContext2D;

const PAINT: Record<string, string> = {
	k: '#2a1018',
	r: '#e8432f',
	y: '#ffc23a',
	m: '#4fc79f',
	b: '#4585e8',
	p: '#ff8a9c',
	w: '#fff6e6',
};

/** Label pictures, in the order of the steps. The last one is the cup for the release. */
export const LABELS = [
	['..rrrr..', '.r....r.', '.r.yy.r.', '.r.yy.r.', '.r....r.', '.r....r.', '.rrrrrr.'],
	['..yyy..', '.yyyyy.', '.yyyyy.', '.yykyy.', '..yyy..', '..kkk..', '..kkk..'],
	['kkkkkkkk', 'kbbbbbyk', 'kbbbbbbk', 'kbbmbbbk', 'kbmmmbmk', 'kmmmmmmk', 'kkkkkkkk'],
	['...bb...', '.b.bb.b.', '.bbbbbb.', 'bbbkkbbb', '.bbbbbb.', '.b.bb.b.', '...bb...'],
	['kkkkkkk', 'k.....k', 'krr.bbk', 'k.....k', 'kmm.yyk', 'k.....k', 'kkkkkkk'],
	['......kk', '......kk', '...kk.kk', '...kk.kk', 'kk.kk.kk', 'kk.kk.kk'],
	['.k......', '.krrr...', '.krrrr..', '.krrr...', '.k......', '.k......', 'mmmmmmm.'],
	['.yy....pp.', '.yy....pp.', 'yyyy..pppp', 'yyyy..pppp', '.yy....pp.', '.yy....pp.'],
	['rr.bb.mm', 'rr.bb.mm', '........', 'bb.mm.yy', 'bb.mm.yy', '........', 'kkkkkkkk'],
	['...rr...', '..rrrr..', '.rrrrrr.', '.k.kk.k.', '.k.kk.k.', '.kkkkkk.', 'mmmmmmmm'],
	['..y.....', '..y..b..', 'yyyyy...', '..y.....', '..y...r.', 'b....rrr', '......r.'],
	['yyyyyyy', 'y.yyy.y', 'y.yyy.y', '.yyyyy.', '...y...', '..yyy..', '.kkkkk.'],
];

function sprite(c: Ctx, rows: string[], x: number, y: number, size = 1) {
	rows.forEach((row, j) =>
		[...row].forEach((ch, i) => {
			if (ch === '.') return;
			c.fillStyle = PAINT[ch];
			c.fillRect(Math.round(x) + i * size, Math.round(y) + j * size, size, size);
		})
	);
}

export function drawLabel(c: Ctx, step: number) {
	const rows = LABELS[step];
	const width = Math.max(...rows.map((r) => r.length));
	c.fillStyle = PAINT.w;
	c.fillRect(0, 0, 124, 106);
	sprite(c, rows, (124 - width * 11) / 2, (106 - rows.length * 11) / 2, 11);
}

const rect = (c: Ctx, color: string, x: number, y: number, w: number, h: number) => {
	c.fillStyle = color;
	c.fillRect(Math.round(x), Math.round(y), w, h);
};
const mod = (n: number, m: number) => ((n % m) + m) % m;

// The GM's face. `x` and `y` say where it looks, from -1 to 1.
export function face(c: Ctx, t: number, x: number, y: number, mood: 'happy' | 'asking' | 'proud' = 'happy') {
	rect(c, '#2a1a28', 0, 0, W, H);
	const dx = x * 9;
	const dy = y * 5;
	const blink = mod(t, 3.7) < 0.13 || mod(t, 9.1) < 0.12;
	for (const ex of [26, 56]) {
		if (blink) rect(c, '#fff6ea', ex + dx, 31 + dy, 14, 3);
		else if (mood === 'proud') {
			// Two happy arches
			rect(c, '#fff6ea', ex + 3 + dx, 22 + dy, 8, 4);
			rect(c, '#fff6ea', ex + dx, 26 + dy, 4, 6);
			rect(c, '#fff6ea', ex + 10 + dx, 26 + dy, 4, 6);
		} else rect(c, '#fff6ea', ex + dx, (mood === 'asking' && ex === 56 ? 19 : 22) + dy, 14, 14);
	}
	const mx = 48 + dx * 0.7;
	const my = 46 + dy * 0.8;
	if (mood === 'asking') rect(c, '#ffc83d', mx - 6, my + 1, 12, 4);
	else {
		rect(c, '#ffc83d', mx - 14, my - 2, 5, 4);
		rect(c, '#ffc83d', mx + 9, my - 2, 5, 4);
		rect(c, '#ffc83d', mx - 9, my + 2, 18, 4);
	}
}

const STAR = ['...y...', '...y...', 'yyyyyyy', '.yyyyy.', '.yyyyy.', 'yy...yy', 'y.....y'];
const HEART = ['.rr.rr.', 'rrrrrrr', 'rrrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'];

/** The GM pushes a cartridge into the board: eyes on the work, mouth tight. `x` says where it looks. */
export function effort(c: Ctx, t: number, x: number) {
	rect(c, '#2a1a28', 0, 0, W, H);
	const dx = x * 9;
	const shake = Math.sin(t * 40) > 0 ? 1 : 0;
	for (const ex of [26, 56]) rect(c, '#fff6ea', ex + dx, 25 + shake, 14, 8);
	for (let i = 0; i < 4; i++) rect(c, '#ffc83d', 38 + dx * 0.7 + i * 5, 46 + (i % 2) * 2 + shake, 5, 3);
}

/** The GM has a new face for each of the 8 steps, counted from 0. `since` is how long ago the cartridge went in. */
export function stepFace(c: Ctx, t: number, step: number, since: number) {
	const cream = '#fff6ea';
	const gold = '#ffc83d';
	if (since < 0.14) {
		// The picture jumps while the console reads the cartridge.
		for (let y = 0; y < H; y += 3) rect(c, ['#2a1a28', cream, gold, '#4fc79f'][Math.floor(mod(y * 7 + t * 90, 4))], 0, y, W, 3);
		return;
	}
	rect(c, '#2a1a28', 0, 0, W, H);
	const bob = Math.round(Math.sin(t * 2.4));
	const blink = mod(t, 3.1) < 0.12;
	const eye = (x: number, y = 22, w = 14, h = 14) => (blink ? rect(c, cream, x, y + h / 2 + 1, w, 3) : rect(c, cream, x, y, w, h));
	const smile = (w = 18, y = 48) => {
		rect(c, gold, 48 - w / 2 - 5, y - 4, 5, 4);
		rect(c, gold, 48 + w / 2, y - 4, 5, 4);
		rect(c, gold, 48 - w / 2, y, w, 4);
	};
	const arch = (x: number) => {
		rect(c, cream, x + 3, 22 + bob, 8, 4);
		rect(c, cream, x, 26 + bob, 4, 6);
		rect(c, cream, x + 10, 26 + bob, 4, 6);
	};
	if (step === 0) {
		// Idea: it looks up at a lamp that turns on.
		eye(24, 27);
		eye(54, 27);
		smile(12, 52);
		sprite(c, ['..yyy..', '.yyyyy.', '.yyyyy.', '..yyy..', '..www..', '...w...'], 41, 3 + bob, 2);
		if (mod(t, 0.9) < 0.6) for (const [x, y, w, h] of [[34, 8, 4, 2], [58, 8, 4, 2], [35, 1, 3, 2], [58, 1, 3, 2]]) rect(c, gold, x, y + bob, w, h);
	} else if (step === 1) {
		// Prototype: it tries things, with a wink and its tongue out.
		eye(26);
		rect(c, cream, 56, 28, 14, 4);
		smile();
		rect(c, '#ff8a9c', 50, 52, 8, 6 + bob);
	} else if (step === 2) {
		// Plan: glasses on, reading from left to right
		const read = Math.round(mod(t * 5, 8));
		for (const x of [20, 52]) {
			rect(c, '#4585e8', x, 17, 24, 22);
			rect(c, '#2a1a28', x + 3, 20, 18, 16);
			if (!blink) rect(c, cream, x + 4 + read, 24, 9, 9);
			else rect(c, cream, x + 6, 28, 12, 3);
		}
		rect(c, '#4585e8', 44, 25, 8, 3);
		rect(c, gold, 40, 49, 16, 4);
	} else if (step === 3) {
		// Build: a helmet and a firm look
		rect(c, gold, 28, 4 + bob, 40, 12);
		rect(c, gold, 33, 1 + bob, 30, 4);
		rect(c, '#d3922a', 44, 1 + bob, 8, 15);
		rect(c, gold, 20, 16 + bob, 56, 4);
		eye(26, 26, 14, 10);
		eye(56, 26, 14, 10);
		smile(20, 50);
	} else if (step === 4) {
		// Demo: stars in its eyes
		const s = mod(t, 1) < 0.5 ? 0 : 1;
		sprite(c, STAR, 23, 18 + s, 3);
		sprite(c, STAR, 53, 18 + s, 3);
		smile(18, 52);
	} else if (step === 5) {
		// Polish: happy, and everything shines
		arch(26);
		arch(56);
		smile();
		for (const [x, y, k] of [[10, 10, 0], [82, 14, 0.4], [14, 50, 0.8], [80, 50, 1.1]]) {
			const s = mod(t + k, 1.4) < 0.7 ? 3 : 1;
			rect(c, cream, x - s, y, s * 2 + 2, 2);
			rect(c, cream, x, y - s, 2, s * 2 + 2);
		}
	} else if (step === 6) {
		// Release: a big cheer under falling paper
		const colors = ['#e8432f', gold, '#4fc79f', '#4585e8', '#ff8a9c'];
		for (let i = 0; i < 18; i++) rect(c, colors[i % 5], mod(i * 31, W), mod(i * 17 + t * (16 + (i % 3) * 6), H + 6) - 4, 3, 3);
		arch(26);
		arch(56);
		rect(c, gold, 37, 42, 22, 5);
		rect(c, gold, 39, 47, 18, 6);
		rect(c, '#e8432f', 43, 50, 10, 5);
	} else {
		// New Game+: it loves the people who play.
		const s = mod(t, 0.9) < 0.18 ? 1 : 0;
		sprite(c, HEART, 23, 18 - s, 3);
		sprite(c, HEART, 53, 18 - s, 3);
		smile(18, 50);
	}
}

/** Before the GM opens its eyes, a line grows into a picture, like an old television. */
export function wake(c: Ctx, part: number) {
	rect(c, '#160c14', 0, 0, W, H);
	const w = Math.round(W * Math.min(1, part * 2));
	const h = Math.max(2, Math.round(H * Math.max(0, part * 2 - 1)));
	rect(c, '#fff6ea', (W - w) / 2, (H - h) / 2, w, h);
}

const HERO = ['.wwww.', 'wwwwww', 'wwkkkw', 'wwkwkw', 'wwwwww', '.w..w.'];
const TREE = ['...m...', '..mmm..', '.mmmmm.', '..mmm..', '.mmmmm.', 'mmmmmmm', '...r...'];

function night(c: Ctx, drift: number) {
	rect(c, '#3b2a66', 0, 0, W, H);
	for (let i = 0; i < 22; i++) rect(c, i % 3 ? '#8f7ac0' : '#fff6ea', mod(i * 37 - drift * 2, W), (i * 23) % 34, 1, 1);
	rect(c, '#fff6ea', 74, 7, 8, 8);
	for (let x = 0; x < W; x += 4) {
		const h = 10 + 7 * Math.sin((x + drift * 6) / 11) + 4 * Math.sin((x + drift * 6) / 5);
		rect(c, '#5b3f94', x, 50 - h, 4, 30);
	}
}

/** The gap, the trees and the flag. `rise` is how far the step in the middle has come up, from 0 to 1. */
function field(c: Ctx, rise: number) {
	const ground = 50;
	night(c, 0);
	for (const [x, w] of [[0, 34], [64, 32]]) {
		rect(c, '#b5562f', x, ground, w, H);
		rect(c, '#7fd8b5', x, ground, w, 4);
	}
	sprite(c, TREE, 4, ground - 7);
	sprite(c, TREE, 85, ground - 7);
	rect(c, '#fff6ea', 78, ground - 15, 1, 15);
	rect(c, '#ff6a55', 79, ground - 15, 6, 4);
	if (rise === 0) return;
	rect(c, '#b5562f', 45, ground + 2 + (1 - rise) * 16, 10, 20);
	rect(c, '#7fd8b5', 45, ground + 2 + (1 - rise) * 16, 10, 3);
}

/** How long one try at the jump takes, in seconds. */
export const TRY = 2.6;

/** The jump that is too hard. With `step`, the GM has put a step in the middle. */
export function jump(c: Ctx, t: number, step: boolean) {
	const ground = 50;
	field(c, step ? Math.min(1, t / 0.4) : 0);
	const p = mod(t, TRY) / TRY;
	const arc = (from: number, to: number, up: number, k: number) => [from + (to - from) * k, -up * 4 * k * (1 - k)];
	let x = 0;
	let y = 0;
	if (step) {
		if (p < 0.25) x = 6 + p * 88;
		else if (p < 0.45) [x, y] = arc(28, 47, 13, (p - 0.25) / 0.2);
		else if (p < 0.5) x = 47;
		else if (p < 0.7) [x, y] = arc(47, 66, 13, (p - 0.5) / 0.2);
		else if (p < 0.8) x = 66 + (p - 0.7) * 50;
		else [x, y] = [71, -Math.abs(Math.sin((p - 0.8) * 47)) * 5];
	} else if (p < 0.35) x = 6 + p * 63;
	else {
		const k = (p - 0.35) / 0.3;
		[x, y] = [28 + k * 24, -15 * 4 * k * (1 - k) + (k > 1 ? (k - 1) * 14 : 0)];
	}
	if (ground + y < H + 8) sprite(c, HERO, x, ground - 6 + y + (step && p >= 0.45 && p < 0.5 ? 2 : 0));
	if (step && p > 0.8) for (let i = 0; i < 5; i++) rect(c, '#ffc83d', 64 + i * 6, 22 + ((i * 7) % 9) - (p - 0.8) * 30, 2, 2);
}

/**
 * The same jump, played by the person at the page. The hero walks to the edge and waits; holding the
 * button moves the aim forth and back, and letting go jumps that far. Without the step, only the
 * very end of the aim reaches the other side.
 */
export function jumpGame() {
	const FAR = 33; // the longest jump
	let x = 6;
	let y = 0;
	let state: 'walk' | 'wait' | 'aim' | 'air' | 'fall' | 'home' = 'walk';
	let aim = 0;
	let time = 0;
	let from = 0;
	let far = 0;
	/** The right edge of the ground under `at`, or nothing over a gap. */
	const ground = (at: number, step: boolean) => (at <= 31 ? 31 : step && at >= 41 && at <= 53 ? 53 : at >= 58 ? 200 : undefined);
	const again = () => {
		[x, y, state, time] = [6, 0, 'walk', 0];
	};
	return {
		again,
		hold(down: boolean) {
			if (state === 'home' && down) again();
			else if (down && (state === 'wait' || state === 'walk')) [state, aim, time] = ['aim', 0, 0];
			else if (!down && state === 'aim') [state, from, far, time] = ['air', x, Math.max(6, aim), 0];
		},
		draw(c: Ctx, dt: number, t: number, step: boolean) {
			time += dt;
			if (state === 'walk') {
				x = Math.min(x + dt * 22, x > 58 ? 71 : x > 40 ? 50 : 28);
				if (x === 71) [state, time] = ['home', 0];
				else if (x === 28 || x === 50) state = 'wait';
			} else if (state === 'aim') {
				const k = (time / 0.75) % 2;
				aim = FAR * (k < 1 ? k : 2 - k);
			} else if (state === 'air') {
				const k = time / 0.55;
				x = from + far * k;
				y = -(5 + far * 0.4) * 4 * k * (1 - k);
				if (k >= 1) {
					y = 0;
					[state, time] = [ground(x, step) === undefined ? 'fall' : 'walk', 0];
				}
			} else if (state === 'fall') {
				y += dt * 70;
				if (time > 0.8) again();
			}
			field(c, step ? 1 : 0);
			if (state === 'aim') for (let i = 1; i <= 6; i++) {
				const k = i / 6;
				rect(c, i === 6 ? '#ffc83d' : '#fff6ea', x + 2 + aim * k, 48 - (5 + aim * 0.4) * 4 * k * (1 - k), 2, 2);
			}
			const hop = state === 'home' ? -Math.abs(Math.sin(t * 9)) * 5 : 0;
			if (y < H) sprite(c, HERO, x, 44 + y + hop + (step && y === 0 && x > 38 && x < 56 ? 2 : 0));
			if (state === 'home') for (let i = 0; i < 5; i++) rect(c, '#ffc83d', 64 + i * 6, 22 + ((i * 7) % 9) - Math.min(8, time * 10), 2, 2);
		},
	};
}

/** A car on a road that comes towards you. */
function race(c: Ctx, t: number) {
	rect(c, '#ff9a7a', 0, 0, W, 30);
	rect(c, '#ffc83d', 40, 12, 16, 18);
	rect(c, '#3f9d7c', 0, 30, W, H);
	const bend = Math.sin(t * 0.9) * 16;
	for (let y = 30; y < H; y++) {
		const k = (y - 29) / (H - 29);
		const mid = 48 + bend * (1 - k) * (1 - k);
		const half = 3 + k * 38;
		const stripe = mod(6 / k + t * 9, 2) < 1;
		rect(c, stripe ? '#4fc79f' : '#3f9d7c', 0, y, W, 1);
		rect(c, stripe ? '#fff6ea' : '#e8432f', mid - half - 2, y, Math.round(half * 2 + 4), 1);
		rect(c, '#4a4152', mid - half, y, Math.round(half * 2), 1);
		if (stripe) rect(c, '#fff6ea', mid - 1, y, Math.max(1, Math.round(k * 3)), 1);
	}
	const x = 40 + Math.sin(t * 0.9 + 0.6) * 10;
	rect(c, '#e8432f', x + 2, 50, 14, 4);
	rect(c, '#e8432f', x, 54, 18, 6);
	rect(c, '#2a1018', x + 4, 51, 10, 3);
	rect(c, '#2a1018', x, 60, 4, 3);
	rect(c, '#2a1018', x + 14, 60, 4, 3);
}

/** A small ship in space. */
function space(c: Ctx, t: number) {
	rect(c, '#1d1838', 0, 0, W, H);
	for (let i = 0; i < 30; i++) rect(c, i % 4 ? '#6f64a8' : '#fff6ea', mod(i * 41 - t * (8 + (i % 4) * 9), W), (i * 29) % H, i % 4 ? 1 : 2, 1);
	const y = 30 + Math.sin(t * 1.7) * 13;
	for (let i = 0; i < 3; i++) {
		const x = 110 - mod(t * 26 + i * 40, 120);
		const ey = 14 + i * 18 + Math.sin(t * 2 + i) * 4;
		sprite(c, ['.p..p.', 'pppppp', 'pkppkp', 'pppppp', 'p.pp.p'], x, ey);
	}
	for (let i = 0; i < 4; i++) rect(c, '#ffc83d', 26 + mod(t * 70 + i * 22, 80), y + 3, 4, 1);
	sprite(c, ['bb......', '.bbb....', 'bbbbbww.', 'bbbbbbbb', '.bbb....', 'bb......'], 14, y);
	rect(c, mod(t, 0.2) < 0.1 ? '#ffc83d' : '#ff6a55', 11, y + 2, 3, 2);
}

/** A runner that goes on and on. */
function run(c: Ctx, t: number) {
	night(c, t);
	rect(c, '#b5562f', 0, 52, W, H);
	rect(c, '#7fd8b5', 0, 52, W, 3);
	for (let i = 0; i < 3; i++) sprite(c, TREE, 110 - mod(t * 30 + i * 47, 141), 45);
	const near = mod(t * 30, 47);
	const k = (near - 24) / 26;
	const y = k > 0 && k < 1 ? -14 * 4 * k * (1 - k) : 0;
	sprite(c, HERO, 30, 46 + y);
	for (let i = 0; i < 4; i++) rect(c, '#ffc83d', 104 - mod(t * 30 + i * 28, 112), 30, 3, 3);
}

export const games = [run, race, space];

/** A coin with a question: the GM asks before it spends. */
export function coin(c: Ctx, t: number) {
	rect(c, '#2a1a28', 0, 0, W, H);
	const bob = Math.round(Math.sin(t * 3) * 2);
	rect(c, '#d3922a', 20, 20 + bob, 26, 28);
	rect(c, '#ffc83d', 22, 18 + bob, 22, 30);
	rect(c, '#ffe08a', 25, 22 + bob, 3, 20);
	rect(c, '#d3922a', 32, 25 + bob, 3, 16);
	const q = ['.www.', 'ww.ww', '...ww', '..ww.', '..ww.', '.....', '..ww.'];
	sprite(c, q, 58, 20, 4);
}

/** The game is out: a cup and falling paper. */
export function party(c: Ctx, t: number) {
	rect(c, '#2a1a28', 0, 0, W, H);
	const colors = ['#e8432f', '#ffc23a', '#4fc79f', '#4585e8', '#ff8a9c'];
	for (let i = 0; i < 26; i++) rect(c, colors[i % 5], mod(i * 31 + Math.sin(t + i) * 4, W), mod(i * 17 + t * (12 + (i % 3) * 5), H + 6) - 4, 2, 3);
	sprite(c, LABELS.at(-1)!.map((r) => r.replaceAll('k', 'r')), 34, 16 + Math.round(Math.abs(Math.sin(t * 3)) * -3), 4);
}
