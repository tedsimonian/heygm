// The moving background: thin lines like the ones on a circuit board, with small lights that run down them.
import * as THREE from 'three';

const PULSES = 26;
const GRAINS = 30;
type Line = { points: [number, number][]; length: number };

/** Always the same "random" numbers, so that the board looks the same on every visit. */
function dice(seed: number) {
	return () => {
		seed = (seed * 16807) % 2147483647;
		return seed / 2147483647;
	};
}

function pointAt(line: Line, distance: number): [number, number] {
	let left = distance;
	for (let i = 1; i < line.points.length; i++) {
		const [ax, ay] = line.points[i - 1];
		const [bx, by] = line.points[i];
		const d = Math.hypot(bx - ax, by - ay);
		if (left <= d) return [ax + ((bx - ax) * left) / d, ay + ((by - ay) * left) / d];
		left -= d;
	}
	return line.points.at(-1)!;
}

export function makeBoard() {
	const group = new THREE.Group();
	const wire = new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, side: THREE.DoubleSide });
	const light = new THREE.MeshBasicMaterial({ color: '#ffbe2e', transparent: true, opacity: 0.85, toneMapped: false });
	const lights = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), light, PULSES * 5);
	const grains = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), GRAINS);
	lights.frustumCulled = grains.frustumCulled = false;
	['#e33a26', '#ffbe2e', '#46c39a', '#3f7fe6', '#ff7f93'].forEach((c, i) => {
		for (let k = i; k < GRAINS; k += 5) grains.setColorAt(k, new THREE.Color(c));
	});
	const copies = [new THREE.Mesh(new THREE.BufferGeometry(), wire), new THREE.Mesh(new THREE.BufferGeometry(), wire)];
	group.add(...copies, lights);

	let lines: Line[] = [];
	let width = 0;
	let tall = 0;
	const at = new THREE.Matrix4();
	const size = new THREE.Vector3();
	const spot = new THREE.Vector3();
	const straight = new THREE.Quaternion();

	return {
		group,
		grains,
		/** Draws new lines for a window of this size. */
		resize(w: number, h: number) {
			width = w;
			tall = h * 1.6;
			const roll = dice(11);
			lines = [];
			const vertices: number[] = [];
			const bar = (ax: number, ay: number, bx: number, by: number, t: number) => {
				const d = Math.hypot(bx - ax, by - ay) || 1;
				const nx = (-(by - ay) / d) * t;
				const ny = ((bx - ax) / d) * t;
				vertices.push(ax - nx, ay - ny, 0, bx - nx, by - ny, 0, bx + nx, by + ny, 0, ax - nx, ay - ny, 0, bx + nx, by + ny, 0, ax + nx, ay + ny, 0);
			};
			for (let x = -w / 2 + 0.3; x < w / 2; x += 1.5 + roll() * 1.4) {
				const together = 1 + Math.floor(roll() * 3);
				const bends = [0.15 + roll() * 0.2, 0.5 + roll() * 0.1, 0.72 + roll() * 0.15];
				const move = (roll() - 0.5) * 2.2;
				for (let k = 0; k < together; k++) {
					const o = x + k * 0.14;
					const points: Line['points'] = [[o, tall / 2]];
					let px = o;
					// Bends go sideways at 45 degrees and come back, so that the top and the bottom of the picture fit together.
					for (const [i, bend] of bends.entries()) {
						const next = i === 0 ? o + move : i === 1 ? o + move * 0.4 : o;
						const y = tall / 2 - bend * tall - (move > 0 ? k : -k) * 0.06;
						points.push([px, y], [next, y - Math.abs(next - px)]);
						px = next;
					}
					points.push([o, -tall / 2]);
					let length = 0;
					for (let i = 1; i < points.length; i++) {
						bar(...points[i - 1], ...points[i], 0.011);
						length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
					}
					lines.push({ points, length });
					// A small round dot on some bends
					if (roll() < 0.6) {
						const [cx, cy] = points[1 + 2 * Math.floor(roll() * 3)];
						for (let a = 0; a < 12; a++) {
							const p = (n: number) => [cx + Math.cos((n * Math.PI) / 6) * 0.05, cy + Math.sin((n * Math.PI) / 6) * 0.05, 0];
							vertices.push(cx, cy, 0, ...p(a), ...p(a + 1));
						}
					}
				}
			}
			for (const copy of copies) {
				copy.geometry.dispose();
				copy.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
			}
		},
		paint(line: string, dark: boolean) {
			wire.color.set(line);
			wire.opacity = dark ? 0.75 : 0.9;
		},
		/** `scroll` is how far down the page is, in the units of the scene. The board moves slower than the page,
		 *  or `along` with it, where a finger moves the page. */
		update(time: number, scroll: number, along = 0) {
			const slide = ((scroll * (along || 0.45)) % tall + tall) % tall;
			copies[0].position.y = slide;
			copies[1].position.y = slide - tall;
			lights.count = Math.min(PULSES, Math.round(width * 1.8)) * 5;
			for (let i = 0; i < lights.count / 5; i++) {
				const line = lines[(i * 7) % lines.length];
				const speed = 1.1 + (i % 5) * 0.35;
				const head = (time * speed + i * 3.7) % (line.length + 3);
				for (let k = 0; k < 5; k++) {
					const [x, y] = pointAt(line, Math.min(line.length, Math.max(0, head - k * 0.075)));
					let sy = y + slide;
					if (sy > tall / 2) sy -= tall;
					const s = head - k * 0.075 < 0 || head - k * 0.075 > line.length ? 0 : 0.062 - k * 0.009;
					lights.setMatrixAt(i * 5 + k, at.compose(spot.set(x, sy, 0.01), straight, size.setScalar(s)));
				}
			}
			lights.instanceMatrix.needsUpdate = true;
			for (let i = 0; i < GRAINS; i++) {
				// Small blocks rise slowly near the left and right edges, away from the words.
				const deep = (i % 4) / 4;
				const side = i % 2 ? 1 : -1;
				const x = side * (width / 2) * (0.93 + ((i * 0.37) % 0.12));
				const run = tall * 0.9;
				const y = ((((i * 2.3 + time * (0.07 + deep * 0.1) + scroll * (along || 0.5 + deep * 0.4)) % run) + run) % run) - run / 2;
				grains.setMatrixAt(i, at.compose(spot.set(x, y, -1.6 + deep), straight, size.setScalar(0.05 + (i % 3) * 0.028)));
			}
			grains.instanceMatrix.needsUpdate = true;
		},
	};
}
