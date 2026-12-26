// The moving scene behind the home page. One console and its cartridges follow you down the page.
//
// The page decides where things go: an element with data-console is a place for the console, and an
// element with data-cell is a place for a cartridge. So the layout lives in the page's styles, not here.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeBoard } from './board';
import { cartridge, makeConsole } from './models';
import { TRY, coin, face, games, jump, party, wake } from './pixels';

const UNIT = 100; // pixels of the page in one unit of the scene
const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
/** Goes from 0 to 1 while `n` goes from `a` to `b`. */
const part = (n: number, a: number, b: number) => ease(clamp((n - a) / (b - a)));
/** A quick push that goes a little too far and comes back, like a cartridge that clicks in. */
const click = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);

type Pose = { x: number; y: number; z: number; s: number; rx: number; ry: number; rz: number };
const blend = (a: Pose, b: Pose, t: number): Pose => ({
	x: mix(a.x, b.x, t),
	y: mix(a.y, b.y, t),
	z: mix(a.z, b.z, t),
	s: mix(a.s, b.s, t),
	rx: mix(a.rx, b.rx, t),
	ry: mix(a.ry, b.ry, t),
	rz: mix(a.rz, b.rz, t),
});
const put = (o: THREE.Object3D, p: Pose) => {
	o.position.set(p.x, p.y, p.z);
	o.rotation.set(p.rx, p.ry, p.rz);
	o.scale.setScalar(p.s);
};

// Where the cartridges rest on the first screen: across, down (0 to 1), size, and lean. Phones use the first four.
const REST = [
	[0.12, 0.62, 1.12, 0.22],
	[0.88, 0.6, 1.12, -0.2],
	[0.21, 0.88, 1.3, -0.14],
	[0.8, 0.9, 1.3, 0.16],
	[0.07, 0.3, 0.72, -0.2],
	[0.93, 0.27, 0.72, 0.24],
	[0.04, 0.84, 0.86, 0.12],
	[0.965, 0.83, 0.86, -0.1],
];
const REST_PHONE = [
	[0.13, 0.66, 0.5, 0.2],
	[0.87, 0.67, 0.5, -0.2],
	[0.16, 0.97, 0.62, -0.16],
	[0.85, 0.965, 0.62, 0.16],
];
const TURN = 7.5; // seconds for one cartridge to go in, play and come back

export function startStage(home: HTMLElement, canvas: HTMLCanvasElement) {
	const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
	renderer.toneMapping = THREE.NeutralToneMapping;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;

	const scene = new THREE.Scene();
	const camera = new THREE.PerspectiveCamera(28, 1, 1, 100);
	const light = new THREE.PMREMGenerator(renderer);
	scene.environmentRotation.x = 0.7; // Keeps the bright lamps of the room off the front of the console
	scene.environment = light.fromScene(new RoomEnvironment(), 0.04).texture;
	light.dispose();
	const sun = new THREE.DirectionalLight('#fff1dc', 2.3);
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	sun.shadow.radius = 9;
	sun.shadow.normalBias = 0.03;
	const warm = new THREE.DirectionalLight('#ff9aa0', 0.5);
	warm.position.set(8, -3, 6);
	const shade = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ transparent: true }));
	shade.receiveShadow = true;
	shade.position.z = -1.5;
	const board = makeBoard();
	board.group.position.z = -1.6;
	scene.add(sun, sun.target, warm, shade, board.group, board.grains);

	const gm = makeConsole();
	const cells = [...home.querySelectorAll<HTMLElement>('[data-cell]')];
	const carts = Array.from({ length: Math.max(cells.length, REST.length) }, (_, i) => cartridge(Number(cells[i]?.dataset.cell ?? i), i));
	const helper = cartridge(5, 2);
	const sockets = cells.map(() => new THREE.Mesh(socketShape(), new THREE.MeshBasicMaterial({ transparent: true })));
	const track = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true }));
	const spark = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.13), new THREE.MeshBasicMaterial({ color: '#ffbe2e', toneMapped: false }));
	scene.add(gm.group, ...carts, helper, ...sockets, track, spark);

	// The places on the page
	const find = <T extends HTMLElement>(q: string) => home.querySelector<T>(q)!;
	const hero = find('.top');
	const talk = find('.talk');
	const map = find('.map');
	const list = find('.map nav');
	const tell = [...find('.map .tell').children]; // the opening words, then the words of each step
	const pay = find('.pay');
	const end = find('.end');
	const stops = [...home.querySelectorAll<HTMLElement>('[data-console]')].map((el) => ({
		el,
		section: el.closest<HTMLElement>('section, header')!,
		turn: Number(el.dataset.console),
	}));
	const shots = [...home.querySelectorAll<HTMLInputElement>('[name=shot]')];

	let w = 0;
	let h = 0;
	let deep = 1;
	let detail = 2;
	let phone = false;
	function resize() {
		const nw = canvas.clientWidth;
		const nh = canvas.clientHeight;
		if (nw === w && nh === h) return;
		w = nw;
		h = nh;
		phone = w < 960;
		renderer.setPixelRatio(Math.min(devicePixelRatio, detail < 2 ? 1 : w * h > 2.5e6 ? 1.25 : phone ? 2 : 1.75));
		renderer.setSize(w, h, false);
		deep = h / UNIT / 2 / Math.tan((camera.fov * Math.PI) / 360);
		camera.aspect = w / h;
		camera.position.z = deep;
		camera.near = 1;
		camera.far = deep + 20;
		camera.updateProjectionMatrix();
		sun.position.set(-3.5, 6, 11);
		const across = w / UNIT / 2 + 1;
		const down = h / UNIT / 2 + 1;
		Object.assign(sun.shadow.camera, { left: -across, right: across, top: down, bottom: -down, near: 0.5, far: 40 });
		sun.shadow.camera.updateProjectionMatrix();
		const far = 1 + 1.6 / deep;
		board.resize((w / UNIT) * far, (h / UNIT) * far);
	}
	function repaint() {
		const css = getComputedStyle(document.documentElement);
		const dark = document.documentElement.dataset.theme !== 'light';
		const color = (name: string) => css.getPropertyValue(name).trim();
		board.paint(color(dark ? '--panel' : '--line'), dark);
		shade.material.opacity = dark ? 0.5 : 0.2;
		track.material.color.set(dark ? '#6d5a35' : '#c9ab6b');
		for (const s of sockets) s.material.color.set(color('--page-2'));
		scene.environmentIntensity = dark ? 0.3 : 0.38;
	}

	const px = (x: number) => (x - w / 2) / UNIT;
	const py = (y: number) => (h / 2 - y) / UNIT;
	/** The console, as wide as the element that holds its place. */
	const stand = (r: DOMRect, turn: number): Pose => ({ x: px(r.left + r.width / 2), y: py(r.top + r.height / 2) - 0.12 * (r.width / 640), z: 0, s: r.width / UNIT / 6.7, rx: -0.12, ry: turn, rz: 0 });

	const look = { x: 0, y: 0, tx: 0, ty: 0, seen: -9 };
	const tilt = { x: 0, y: 0 };
	let clock = 0;
	let hop = 0; // jumps to 1 when a cartridge clicks in, then falls back to 0
	let lastIn = '';
	let talkStart = -1;
	let played = false; // the person chose Before or After
	let shown = 0;

	/** Moves a cartridge between its own place and the slot of the console. `k` is 0 at its place and 1 in the slot. */
	function travel(o: THREE.Object3D, from: Pose, home: Pose, k: number, out = 0) {
		const fly = ease(clamp(k / 0.72));
		const push = click(clamp((k - 0.76) / 0.24));
		const lift = mix(2.95, 1.86, push) + out;
		const top = new THREE.Vector3(0, lift, 0).multiplyScalar(home.s).applyEuler(new THREE.Euler(home.rx, home.ry, home.rz));
		const slot: Pose = { ...home, x: home.x + top.x, y: home.y + top.y, z: home.z + top.z };
		const p = blend(from, slot, fly);
		const arc = Math.sin(fly * Math.PI);
		p.y += arc * 0.5;
		p.z += arc * 1.4;
		put(o, p);
	}

	function frame(dt: number) {
		clock += dt;
		const t = clock;
		const scroll = scrollY / UNIT;
		const box = (el: Element) => el.getBoundingClientRect();
		const rHero = box(hero);
		const rTalk = box(talk);
		const rMap = box(map);
		const rPay = box(pay);
		const rEnd = box(end);

		board.update(t, scroll);

		// Where the console is: at its place in this part of the page, or on its way to the next one.
		const middle = h / 2;
		let pose: Pose | undefined;
		const spans = stops.map((s) => {
			const r = box(s.section);
			const over = Math.max(0, r.height - h);
			const c = r.top + r.height / 2;
			return { from: c - over / 2, to: c + over / 2 };
		});
		for (let i = 0; i < stops.length; i++) {
			const here = stand(box(stops[i].el), stops[i].turn);
			const next = stops[i + 1];
			if (!next || spans[i].to >= middle) {
				pose = here;
				break;
			}
			if (spans[i + 1].from > middle) {
				const k = (middle - spans[i].to) / (spans[i + 1].from - spans[i].to);
				pose = blend(here, stand(box(next.el), next.turn), part(k, 0.22, 0.78));
				break;
			}
		}
		if (!pose) return;

		// It breathes, looks at the pointer and hops when something clicks in.
		look.x += (look.tx - look.x) * Math.min(1, dt * 7);
		look.y += (look.ty - look.y) * Math.min(1, dt * 7);
		tilt.x += (look.x - tilt.x) * Math.min(1, dt * 3);
		tilt.y += (look.y - tilt.y) * Math.min(1, dt * 3);
		hop = Math.max(0, hop - dt * 2.6);
		const rise = ease(clamp((t - 0.1) / 1.1));
		pose.y += Math.sin(t * 1.5) * 0.07 * pose.s + Math.sin(hop * Math.PI) * 0.22 * pose.s - (1 - rise) * 4.5;
		pose.rx += tilt.y * 0.12 + Math.sin(t * 1.1) * 0.015 - Math.sin(hop * Math.PI) * 0.06;
		pose.ry += tilt.x * 0.2;
		pose.rz += Math.sin(t * 0.8) * 0.018;
		put(gm.group, pose);

		const heroOn = rHero.bottom > -h * 0.15;
		const endOn = rEnd.top < h * 1.05;
		const mapOn = rMap.top < h * 1.2 && rMap.bottom > -h * 0.2;
		let inside = -1; // which cartridge plays on the screen
		const clicked = (name: string) => {
			if (name && name !== lastIn) hop = 1;
			lastIn = name;
		};
		let slot = '';

		// First screen and last screen: the cartridges lie around the console and take turns.
		const rest = phone ? REST_PHONE : REST;
		const turn = Math.floor(t / TURN - 0.35);
		const into = (t / TURN - 0.35 - turn) * TURN;
		carts.forEach((o, i) => {
			o.visible = false;
			if (!(heroOn || endOn) || i >= rest.length) return;
			const r = heroOn ? rHero : rEnd;
			const [ax, ay, size, lean] = rest[i];
			const s = size * (phone ? 1 : clamp(w / 1440, 0.72, 1.15)) * 0.86;
			const drop = click(clamp((t - 0.5 - i * 0.12) / 0.7));
			const wave = endOn && !heroOn ? Math.max(0, Math.sin(t * 3 - i * 0.8)) * 0.22 : Math.sin(t * 1.2 + i * 1.7) * 0.06;
			const at: Pose = {
				x: px(ax * w),
				y: py(r.top + ay * (heroOn ? Math.min(r.height, h * 1.12) : r.height)) + wave - (1 - drop) * 7,
				z: -0.7 - (1 - size) * 1.2,
				s,
				rx: -0.25 + tilt.y * 0.1,
				ry: lean * -1.6 + tilt.x * 0.18,
				rz: lean + Math.sin(t * 0.9 + i) * 0.03,
			};
			o.visible = true;
			let k = 0;
			if (turn >= 0 && i === turn % rest.length) {
				k = into < 5.4 ? clamp(into / 1.5) : 1 - clamp((into - 5.4) / 1.4);
				if (k > 0.85) slot = `turn${turn}`;
				if (into > 1.35 && into < 5.4) inside = turn;
			}
			travel(o, at, pose, k);
		});

		// The steps: one cartridge after another leaves the console and clicks into its place.
		for (const s of sockets) s.visible = mapOn;
		track.visible = spark.visible = mapOn;
		if (mapOn) {
			const rList = box(list);
			const pinned = rMap.height > h * 1.4;
			const done = pinned ? clamp(-rMap.top / (rMap.height - h)) / 0.86 : (h * 0.82 - rList.top) / (rList.height + h * 0.1);
			const places = cells.map((c) => {
				const r = box(c);
				return { x: px(r.left + r.width / 2), y: py(r.top + r.height / 2), s: Math.min(r.width / 1.75, r.height / 2.05) / UNIT };
			});
			layTrack(track, places);
			const steps = done * places.length;
			let told = clamp(Math.floor(steps + 0.75), 0, places.length); // the step that the words are about
			places.forEach((p, i) => {
				sockets[i].position.set(p.x, p.y, -0.42);
				sockets[i].scale.setScalar(p.s);
				const k = 1 - clamp(steps - i);
				const o = carts[i];
				o.visible = k < 1;
				const over = cells[i].parentElement!.matches(':hover, :focus-within') ? 1 : 0;
				o.userData.up = mix(o.userData.up ?? 0, over, Math.min(1, dt * 12));
				const up = o.userData.up as number;
				travel(o, { x: p.x, y: p.y + up * 0.16, z: -0.2 + up * 0.5, s: p.s * (1 + up * 0.1), rx: -0.16 + up * 0.1, ry: up * Math.sin(t * 5) * 0.16, rz: 0 }, pose, k * 0.72);
				if (over) told = i + 1;
			});
			tell.forEach((el, i) => el.classList.toggle('on', i === told));
			cells.forEach((c, i) => c.parentElement!.classList.toggle('now', i === told - 1));
			// A light runs along the steps that are done.
			const reach = clamp(steps, 0, places.length - 1);
			const s = (t * 2.2) % Math.max(1, reach + 1);
			const a = places[Math.min(Math.floor(s), places.length - 2)];
			const b = places[Math.min(Math.floor(s), places.length - 2) + 1];
			const along = ease(s % 1);
			spark.visible = reach > 0.9 && s < reach && (Math.abs(a.y - b.y) < 0.2 || Math.abs(a.x - b.x) < 0.2);
			spark.position.set(mix(a.x, b.x, along), mix(a.y, b.y, along), -0.36);
		}

		// "The first jump is too hard": the jump fails, a helper goes in, and the jump works.
		const talking = rTalk.top < h * 0.55 && rTalk.bottom > h * 0.45;
		if (talking && talkStart < 0) talkStart = t;
		if (!talking && (rTalk.top > h || rTalk.bottom < 0)) talkStart = -1;
		const story = talkStart < 0 ? 0 : t - talkStart;
		talk.classList.toggle('asked', story > TRY * 1.1);
		talk.classList.toggle('fixed', story > TRY * 2 + 1.6);
		const lap = story < TRY * 2 + 1.6 ? story : TRY * 2 + 1.6 + ((story - TRY * 2 - 1.6) % (TRY * 5));
		const after = played ? shots[1].checked : lap > TRY * 2 + 1.5 && lap < TRY * 5 + 1.6;
		if (!played && talkStart >= 0 && shots[1].checked !== after) shots[after ? 1 : 0].checked = true;

		const paying = rPay.top < h * 0.7 && rPay.bottom > h * 0.55;
		helper.visible = false;
		if (talkStart >= 0 && !heroOnly(rTalk)) {
			const k = after ? 1 : played ? 0 : clamp((lap - TRY * 2) / 1.4);
			const away: Pose = { x: w / UNIT / 2 + 1.5, y: pose.y + 1, z: 1, s: pose.s, rx: 0, ry: -0.6, rz: -0.4 };
			helper.userData.k = k > (helper.userData.k ?? 0) && after ? Math.min(k, (helper.userData.k ?? 0) + dt / 0.9) : k < (helper.userData.k ?? 0) ? Math.max(k, helper.userData.k - dt / 0.9) : k;
			helper.visible = helper.userData.k > 0.01;
			travel(helper, away, pose, helper.userData.k);
			if (helper.userData.k > 0.85) slot = 'fix';
		} else if (paying) {
			// It waits halfway out of the slot, and shakes now and then, until you say yes.
			const c = t % 6;
			const yes = part(c, 4.4, 4.7) * (1 - part(c, 5.7, 6));
			const shake = yes < 0.1 && c % 1.5 < 0.45 ? Math.sin(t * 46) * 0.035 : 0;
			helper.visible = true;
			travel(helper, pose, pose, 1, mix(0.62, 0, yes));
			helper.position.x += shake * pose.s;
			helper.rotation.z += shake;
			if (yes > 0.8) slot = `yes${Math.floor(t / 6)}`;
		}
		clicked(slot);

		// The screen
		const p = gm.picture;
		const lookX = t - look.seen < 4 ? look.x : Math.sin(t * 0.55) > 0.55 ? 0.6 : Math.sin(t * 0.55) < -0.6 ? -0.6 : 0;
		const lookY = t - look.seen < 4 ? look.y : 0;
		if (t < 1.7) wake(p, clamp((t - 0.7) / 0.9));
		else if (talkStart >= 0 && !heroOnly(rTalk)) {
			if (after !== (shown === 1)) shown = after ? 1 : 0;
			const since = after ? Math.max(0, lap - TRY * 2 - 1.5) : lap > TRY * 5 ? lap - TRY * 5 - 1.6 : lap;
			jump(p, played ? t : since, after);
		} else if (inside >= 0) games[inside % games.length](p, t);
		else if (paying) t % 6 < 4.6 ? (t % 3 < 1.7 ? coin(p, t) : face(p, t, 0, 0, 'asking')) : face(p, t, 0, 0, 'proud');
		else if (endOn && t % 8 > 4) party(p, t);
		else face(p, t, lookX, lookY, hop > 0 || (mapOn && t % 5 > 3.8) ? 'proud' : 'happy');
		gm.texture.needsUpdate = true;

		// Buttons go down while a game plays.
		const playing = inside >= 0 || talkStart >= 0;
		gm.buttons.forEach((b, i) => (b.position.z = playing && Math.sin(t * 7 + i * 2.1) > 0.75 ? -0.07 : 0));
		gm.pad.position.z = playing && Math.sin(t * 5) > 0.6 ? -0.05 : 0;

		renderer.render(scene, camera);
	}
	const heroOnly = (r: DOMRect) => r.top > h * 0.75 || r.bottom < h * 0.25;

	// Only draw while someone can see it.
	let raf = 0;
	let last = 0;
	let paused = false;
	let slow = 0;
	const loop = (now: number) => {
		raf = requestAnimationFrame(loop);
		resize();
		const gap = last ? now - last : 0;
		const dt = Math.min(50, gap) / 1000;
		last = now;
		// A computer that cannot keep up gets a simpler picture: fewer pixels first, then no shadows.
		slow = gap > 30 ? slow + 1 : Math.max(0, slow - 0.5);
		if (slow > 45 && detail > 0) {
			slow = 0;
			detail--;
			if (detail === 0) sun.castShadow = false;
			w = 0; // Makes resize() set the new number of pixels
			resize();
		}
		frame(paused ? 0 : dt);
	};
	const run = () => {
		cancelAnimationFrame(raf);
		last = 0;
		if (!document.hidden) raf = requestAnimationFrame(loop);
	};
	document.addEventListener('visibilitychange', run);
	addEventListener('pointermove', (e) => {
		if (e.pointerType === 'touch') return;
		look.tx = clamp((e.clientX - w / 2 - gm.group.position.x * UNIT) / (w / 2), -1, 1);
		look.ty = clamp((e.clientY - h / 2 + gm.group.position.y * UNIT) / (h / 2), -1, 1);
		look.seen = clock;
	});
	for (const s of shots) s.addEventListener('change', () => (played = true));
	new MutationObserver(repaint).observe(document.documentElement, { attributeFilter: ['data-theme'] });
	repaint();
	resize();
	frame(0);
	run();

	return {
		pause(yes: boolean) {
			paused = yes;
		},
		stop() {
			cancelAnimationFrame(raf);
			document.removeEventListener('visibilitychange', run);
			renderer.dispose();
		},
		onLost(what: () => void) {
			canvas.addEventListener('webglcontextlost', what, { once: true });
		},
	};
}

/** A soft square hole for a cartridge, 1.75 wide. */
function socketShape() {
	const s = new THREE.Shape();
	const [x, y, r] = [0.88, 1.02, 0.16];
	s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
	s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
	return new THREE.ShapeGeometry(s, 6);
}

/** Three gold lines from each step to the next one, also around the corner to the next row. */
function layTrack(track: THREE.Mesh, places: { x: number; y: number; s: number }[]) {
	const v: number[] = [];
	const bar = (ax: number, ay: number, bx: number, by: number) => {
		const [x0, x1] = [Math.min(ax, bx) - 0.012, Math.max(ax, bx) + 0.012];
		const [y0, y1] = [Math.min(ay, by) - 0.012, Math.max(ay, by) + 0.012];
		v.push(x0, y0, 0, x1, y0, 0, x1, y1, 0, x0, y0, 0, x1, y1, 0, x0, y1, 0);
	};
	for (let i = 0; i < places.length - 1; i++) {
		const a = places[i];
		const b = places[i + 1];
		for (const o of [-0.09, 0, 0.09]) {
			if (Math.abs(a.y - b.y) < 0.2) bar(a.x, a.y + o, b.x, b.y + o);
			else if (Math.abs(a.x - b.x) < 0.2) bar(a.x + o, a.y, b.x + o, b.y);
			else {
				const right = a.x + a.s * 1.15 + o;
				const left = b.x - b.s * 1.15 + o;
				const mid = (a.y + b.y) / 2 + o * 0.6;
				bar(a.x, a.y + o, right, a.y + o);
				bar(right, a.y + o, right, mid);
				bar(right, mid, left, mid);
				bar(left, mid, left, b.y + o);
				bar(left, b.y + o, b.x, b.y + o);
			}
		}
	}
	const old = track.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
	if (old?.array.length === v.length) {
		(old.array as Float32Array).set(v);
		old.needsUpdate = true;
	} else track.geometry.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
	track.frustumCulled = false;
	track.position.z = -0.45;
}
