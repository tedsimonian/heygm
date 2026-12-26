// The circuit of the eight steps. It starts empty. When a cartridge plugs in, its signal runs along the
// board, draws the line behind it and wakes the connector for the next cartridge.
import * as THREE from 'three';
import { makeConnector } from './models';

/** Where a cartridge stands, its size, and the top of its cell on the page. */
export type Spot = { x: number; y: number; s: number; top: number };
type Point = [x: number, y: number];

const TRAIL = 7; // squares in one signal
const SPARKS = 10; // squares that jump out of a connector
const LOOP = 4; // From this step, counted from 0, a green light runs back to the step before it, and round again.
const BARS = 200;
const FOOT = 0.98; // how far the foot of a cartridge is below its middle
const EDGE = 0.72; // how far the side of a connector is from its middle
const GAP = 0.23; // between the squares of a signal

const same = (a: number, b: number) => Math.abs(a - b) < 0.2;

/** The way from one connector to the next. */
function wayTo(a: Spot, b: Spot): Point[] {
	const ay = a.y - a.s * FOOT;
	const by = b.y - b.s * FOOT;
	if (same(a.x, b.x)) return [[a.x, ay], [b.x, by]];
	const start: Point = [a.x + a.s * EDGE, ay];
	const stop: Point = [b.x - b.s * EDGE, by];
	if (same(a.y, b.y)) return [start, stop];
	// To the next row: around the right side, between the rows, and in from the left
	const right = a.x + a.s * 1.2;
	const left = b.x - b.s * 1.2;
	const between = b.top + 0.16;
	return [start, [right, ay], [right, between], [left, between], [left, by], stop];
}
/** The way into the first connector. */
function wayIn(a: Spot, oneColumn: boolean): Point[] {
	const y = a.y - a.s * FOOT;
	return oneColumn ? [[a.x, y + a.s * 2.6], [a.x, y]] : [[a.x - a.s * 1.9, y], [a.x - a.s * EDGE, y]];
}
/** The way out of the last connector. */
function wayOut(a: Spot, oneColumn: boolean): Point[] {
	const y = a.y - a.s * FOOT;
	return oneColumn ? [[a.x, y], [a.x, y - 1]] : [[a.x + a.s * EDGE, y], [a.x + a.s * 1.2, y], [a.x + a.s * 1.2, y - 1.6]];
}
const lengthOf = (way: Point[]) => way.slice(1).reduce((sum, [x, y], i) => sum + Math.hypot(x - way[i][0], y - way[i][1]), 0);
function pointAt(way: Point[], distance: number): Point {
	for (let i = 1; i < way.length; i++) {
		const [[ax, ay], [bx, by]] = [way[i - 1], way[i]];
		const d = Math.hypot(bx - ax, by - ay);
		if (distance <= d) return [ax + ((bx - ax) * distance) / d, ay + ((by - ay) * distance) / d];
		distance -= d;
	}
	return way.at(-1)!;
}
/** The same way, moved to one side. All corners are square. */
function beside(way: Point[], o: number): Point[] {
	const normal = (i: number): Point => {
		const [[ax, ay], [bx, by]] = [way[i], way[i + 1]];
		return [-Math.sign(Math.round((by - ay) * 100)), Math.sign(Math.round((bx - ax) * 100))];
	};
	return way.map(([x, y], i) => {
		const before = i > 0 ? normal(i - 1) : undefined;
		const after = i < way.length - 1 ? normal(i) : undefined;
		const [nx, ny] = before && after ? [before[0] + after[0], before[1] + after[1]] : (before ?? after)!;
		return [x + nx * o, y + ny * o];
	});
}

export function makeCircuit(count: number) {
	const group = new THREE.Group();
	const flat = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false });
	const corners = new THREE.BufferAttribute(new Float32Array(BARS * 18), 3).setUsage(THREE.DynamicDrawUsage);
	const wire = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', corners), flat('#ffbe2e'));
	const square = new THREE.PlaneGeometry(1, 1);
	const signals = new THREE.InstancedMesh(square, flat('#ffbe2e'), count * TRAIL);
	const sparks = new THREE.InstancedMesh(square, flat('#ffbe2e'), count * SPARKS);
	const connectors = Array.from({ length: count }, makeConnector);
	const echo = new THREE.InstancedMesh(square, flat('#2fbf8f'), TRAIL * 2);
	for (const m of [wire, signals, sparks, echo]) m.frustumCulled = false;
	group.add(wire, signals, sparks, echo, ...connectors.map((c) => c.group));

	const sent = new Array<number>(count + 1).fill(0); // how far each signal is, from 0 to 1. The first one is the way in.
	const since = new Array<number>(count).fill(9); // seconds since each cartridge plugged in
	let round = 0; // seconds since the loop began
	let again = false; // the light of the loop is at the step before
	const at = new THREE.Matrix4();
	const spot = new THREE.Vector3();
	const size = new THREE.Vector3();
	const straight = new THREE.Quaternion();
	const place = (m: THREE.InstancedMesh, i: number, [x, y]: Point, z: number, s: number) => m.setMatrixAt(i, at.compose(spot.set(x, y, z), straight, size.setScalar(s)));

	return {
		group,
		paint(dark: boolean) {
			wire.material.color.set(dark ? '#ffbe2e' : '#d9962a');
			signals.material.color.set(dark ? '#fff0c4' : '#f08a00');
			echo.material.color.set(dark ? '#5ff0b4' : '#1fa87a');
		},
		/** `plugged` is how many cartridges are in. With `dt` 0 the scene is paused, and everything is at its end.
		 *  Says which step the light of the loop is at, or -1. */
		update(spots: Spot[], plugged: number, dt: number) {
			const oneColumn = spots.length > 1 && same(spots[0].x, spots[1].x);
			const ways = [wayIn(spots[0], oneColumn), ...spots.map((s, i) => (spots[i + 1] ? wayTo(s, spots[i + 1]) : wayOut(s, oneColumn)))];
			let v = 0;
			const bar = (ax: number, ay: number, bx: number, by: number) => {
				const [x0, x1] = [Math.min(ax, bx) - 0.014, Math.max(ax, bx) + 0.014];
				const [y0, y1] = [Math.min(ay, by) - 0.014, Math.max(ay, by) + 0.014];
				for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) corners.setXYZ(v++, x, y, 0);
			};
			ways.forEach((way, i) => {
				const on = i <= plugged;
				const length = lengthOf(way);
				sent[i] = dt === 0 ? Number(on) : on ? Math.min(1, sent[i] + dt / (0.6 + length * 0.1)) : Math.max(0, sent[i] - dt * 4);
				if (sent[i] === 0) return;
				for (const o of [-0.09, 0, 0.09]) {
					const line = beside(way, o);
					let left = lengthOf(line) * sent[i];
					for (let k = 1; k < line.length && left > 0; k++) {
						const [[ax, ay], [bx, by]] = [line[k - 1], line[k]];
						const d = Math.hypot(bx - ax, by - ay);
						const f = Math.min(1, left / d);
						bar(ax, ay, ax + (bx - ax) * f, ay + (by - ay) * f);
						left -= d;
					}
				}
			});
			corners.needsUpdate = true;
			wire.geometry.setDrawRange(0, v);

			spots.forEach((s, i) => {
				const plug = i < plugged;
				since[i] = plug ? since[i] + dt : 0;
				// The signal of this cartridge: a bright square with a tail
				const way = ways[i + 1];
				const head = lengthOf(way) * sent[i + 1];
				const running = plug && sent[i + 1] > 0 && sent[i + 1] < 1;
				for (let k = 0; k < TRAIL; k++) {
					const d = head - k * GAP;
					place(signals, i * TRAIL + k, pointAt(way, Math.max(0, d)), 0.03 + (TRAIL - k) * 0.002, running && d > 0 ? 0.2 - k * 0.022 : 0);
				}
				// The connector wakes up when the signal before it arrives.
				const c = connectors[i];
				const awake = Math.max(plug ? 1 : 0, Math.min(1, Math.max(0, sent[i] - 0.85) / 0.15));
				const jolt = plug && since[i] < 0.35 ? Math.sin((since[i] / 0.35) * Math.PI) : 0;
				c.group.visible = awake > 0.01;
				c.group.position.set(s.x, s.y - s.s * FOOT - jolt * 0.05, 0.1);
				c.group.scale.setScalar(s.s * (0.6 + 0.4 * awake) * (1 + jolt * 0.08));
				c.light(plug);
				// Sparks jump out when it plugs in.
				for (let k = 0; k < SPARKS; k++) {
					const life = since[i] / 0.55;
					const side = k % 2 ? 1 : -1;
					const go = 1 - (1 - Math.min(1, life)) ** 2;
					const x = s.x + side * s.s * (0.7 + go * (0.35 + (k % 5) * 0.14));
					const y = s.y - s.s * FOOT + s.s * (go * (0.25 + ((k * 3) % 5) * 0.12) - go * go * 0.35);
					place(sparks, i * SPARKS + k, [x, y], 0.5, plug && life < 1 ? 0.1 * (1 - life) + 0.02 : 0);
				}
			});
			// The loop: from the demo back to building the next piece, and to the demo again
			const back = ways[LOOP];
			const looping = plugged === LOOP + 1 && sent[LOOP] === 1;
			round = looping ? round + dt : 0;
			const trip = lengthOf(back);
			const time = 0.5 + trip * 0.11; // seconds for one way
			const lap = Math.max(0, round - 0.9) % (time * 2 + 1.6);
			const returning = lap > time + 0.8;
			const gone = Math.min(trip + TRAIL * 2 * GAP, ((returning ? lap - time - 0.8 : lap) / time) * trip);
			for (let k = 0; k < TRAIL * 2; k++) {
				const d = gone - k * GAP;
				const shown = looping && round > 0.9 && d > 0 && d < trip;
				place(echo, k, pointAt(back, returning ? d : trip - d), 0.05, shown ? 0.2 - k * 0.01 : 0);
			}
			again = looping && round > 0.9 && lap > time && lap < time + 1.4;
			echo.instanceMatrix.needsUpdate = signals.instanceMatrix.needsUpdate = sparks.instanceMatrix.needsUpdate = true;
			return again ? LOOP - 1 : -1;
		},
	};
}
