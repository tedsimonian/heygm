// The console and the cartridges, built from rounded boxes. The same shapes as the pictures in src/look/art/.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { H, LABELS, W, drawLabel } from './pixels';

const plastic = (color: string, roughness = 0.42, more = {}) =>
	new THREE.MeshPhysicalMaterial({ color, roughness, clearcoat: 0.25, clearcoatRoughness: 0.25, ...more });

const paint = {
	shell: plastic('#e33a26'),
	shellDark: plastic('#a8271c', 0.45),
	ink: plastic('#2b1c26', 0.4),
	yellow: plastic('#ffbe2e'),
	mint: plastic('#46c39a'),
	pink: plastic('#ff7f93'),
	blue: plastic('#3f7fe6'),
	cream: plastic('#f3e7d2', 0.45),
	gold: new THREE.MeshStandardMaterial({ color: '#e0a83c', roughness: 0.3, metalness: 0.85 }),
};
const shells = [paint.yellow, paint.mint, paint.pink, paint.blue];

type Place = [x: number, y: number, z: number];
const block = (w: number, h: number, d: number, r: number, [x, y, z]: Place, segments = 3) =>
	new RoundedBoxGeometry(w, h, d, segments, r).translate(x, y, z);
const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
	const m = new THREE.Mesh(geometry, material);
	m.castShadow = true;
	m.receiveShadow = true;
	return m;
};
const many = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;

function pixelTexture(canvas: HTMLCanvasElement) {
	const t = new THREE.CanvasTexture(canvas);
	t.colorSpace = THREE.SRGBColorSpace;
	t.magFilter = THREE.NearestFilter;
	t.generateMipmaps = false;
	t.minFilter = THREE.LinearFilter;
	return t;
}
function canvas(w: number, h: number) {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
}

const cart = {
	body: many([
		block(1.5, 1.62, 0.32, 0.09, [0, -0.04, 0], 4),
		block(1.28, 0.2, 0.26, 0.05, [0, 0.78, 0]),
		...[0, 1, 2, 3].map((i) => block(1.2, 0.024, 0.04, 0.01, [0, 0.56 + i * 0.058, 0.16], 1)),
	]),
	foot: block(1.14, 0.24, 0.24, 0.03, [0, -0.86, 0]),
	pins: many(Array.from({ length: 9 }, (_, i) => block(0.062, 0.14, 0.03, 0.006, [(i - 4) * 0.112, -0.88, 0.12], 1))),
	paper: block(1.26, 1.08, 0.03, 0.012, [0, -0.1, 0.16], 2),
	label: new THREE.PlaneGeometry(1.22, 1.04).translate(0, -0.1, 0.178),
};

/** A cartridge, 1.5 wide and 1.9 high, facing you. */
export function cartridge(label: number, place: number) {
	const g = new THREE.Group();
	const c = canvas(124, 106);
	drawLabel(c.getContext('2d')!, label % LABELS.length);
	const texture = pixelTexture(c);
	texture.generateMipmaps = true;
	texture.minFilter = THREE.LinearMipmapLinearFilter;
	texture.anisotropy = 4;
	const front = mesh(cart.label, new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6 }));
	front.castShadow = false;
	const shell = shells[(place + Math.floor(place / 4)) % 4];
	g.add(mesh(cart.body, shell), mesh(cart.foot, paint.ink), mesh(cart.pins, paint.gold), mesh(cart.paper, paint.cream), front);
	return g;
}

const port = {
	body: many([block(1.5, 0.16, 0.12, 0.04, [0, 0, 0.2]), block(1.5, 0.16, 0.12, 0.04, [0, 0, -0.2]), ...[-0.7, 0.7].map((x) => block(0.14, 0.24, 0.5, 0.04, [x, 0, 0])), block(1.4, 0.06, 0.4, 0.02, [0, -0.08, 0], 1)]),
	legs: many([-3, -2, -1, 0, 1, 2, 3].map((i) => block(0.07, 0.1, 0.1, 0.01, [i * 0.18, -0.14, 0.1], 1))),
	lamps: many([-0.7, 0.7].map((x) => block(0.07, 0.07, 0.04, 0.01, [x, 0, 0.26], 1))),
};

/** The connector on the board that a cartridge plugs into. Its lamps turn green when it holds one. */
export function makeConnector() {
	const group = new THREE.Group();
	const lamp = new THREE.MeshBasicMaterial({ toneMapped: false });
	group.add(mesh(port.body, paint.ink), mesh(port.legs, paint.gold), new THREE.Mesh(port.lamps, lamp));
	return { group, light: (on: boolean) => lamp.color.set(on ? '#5ff0b4' : '#ffbe2e') };
}

/** The console, 6.4 wide and 3.5 high, facing you. Its cartridge slot is at the top. */
export function makeConsole() {
	const group = new THREE.Group();
	const button = (x: number, y: number, m: THREE.Material) => {
		const b = mesh(new THREE.CylinderGeometry(0.19, 0.21, 0.2, 32).rotateX(Math.PI / 2).translate(x, y, 0.38), m);
		return b;
	};
	const holes = [];
	for (let i = 0; i < 4; i++)
		for (let j = 0; j < 3; j++) holes.push(new THREE.CircleGeometry(0.05, 14).translate(2.22 + i * 0.17, -1.12 + j * 0.17, 0.352));
	const pad = mesh(many([block(0.98, 0.33, 0.2, 0.05, [-2.5, 0.42, 0.38]), block(0.33, 0.98, 0.2, 0.05, [-2.5, 0.42, 0.38])]), paint.ink);
	const buttons = [button(2.5, 0.82, paint.yellow), button(2.9, 0.42, paint.mint), button(2.5, 0.02, paint.blue), button(2.1, 0.42, paint.cream)];
	group.add(
		mesh(block(6.4, 3.5, 0.7, 0.32, [0, 0, 0], 8), paint.shell),
		mesh(block(6.46, 3.56, 0.34, 0.16, [0, 0, -0.16], 5), paint.shellDark),
		mesh(block(3.62, 2.66, 0.12, 0.055, [0, 0.12, 0.34], 4), paint.ink),
		mesh(many([-2.4, 2.4].map((x) => block(1.25, 0.3, 0.42, 0.08, [x, 1.72, -0.06]))), paint.ink),
		// The slot: a low frame with a gap in the middle
		mesh(many([block(1.9, 0.16, 0.12, 0.04, [0, 1.79, 0.24]), block(1.9, 0.16, 0.12, 0.04, [0, 1.79, -0.24]), ...[-0.89, 0.89].map((x) => block(0.12, 0.16, 0.5, 0.04, [x, 1.79, 0]))]), paint.ink),
		mesh(many([-2.66, -2.32].map((x) => new RoundedBoxGeometry(0.24, 0.1, 0.09, 2, 0.04).rotateZ(0.44).translate(x, -0.8, 0.36))), paint.ink),
		mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 16).rotateX(Math.PI / 2).translate(-2.5, -1.2, 0.36), paint.yellow),
		new THREE.Mesh(many(holes), new THREE.MeshBasicMaterial({ color: '#4a130d' })),
		pad,
		...buttons
	);
	const picture = canvas(W, H);
	const texture = pixelTexture(picture);
	const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.24, 2.26).translate(0, 0.12, 0.404), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
	// A thin sheet of glass, only there to catch the light
	const glass = new THREE.Mesh(
		new THREE.PlaneGeometry(3.24, 2.26).translate(0, 0.12, 0.41),
		new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0.12, transparent: true, opacity: 0.1, clearcoat: 1 })
	);
	group.add(screen, glass);
	return { group, buttons, pad, texture, picture: picture.getContext('2d')! };
}
