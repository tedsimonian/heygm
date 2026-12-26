// Cuts the small pictures of a look out of its map picture. Run it again when the map changes:
//   node scripts/cut-pictures.mjs isles
// look.json gives every place in pixels of a 1440 x 900 map, whatever size the picture really is.
import { mkdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';

for (const look of process.argv.slice(2)) {
	const dir = new URL(`../src/looks/${look}/`, import.meta.url).pathname;
	const { stops, map, tiles, rows } = JSON.parse(readFileSync(`${dir}look.json`, 'utf8'));
	const source = `${dir}art/map.jpg`;
	const scale = (await sharp(source).metadata()).width / 1440;
	mkdirSync(`${dir}cut`, { recursive: true });

	const cut = (name, { left, top, width, height }) => {
		const x = Math.max(0, Math.min(left, 1440 - width));
		const y = Math.max(0, Math.min(top, 900 - height));
		const area = { left: x, top: y, width, height };
		for (const side in area) area[side] = Math.floor(area[side] * scale);
		return sharp(source).extract(area).jpeg({ quality: 88 }).toFile(`${dir}cut/${name}.jpg`);
	};

	await Promise.all([
		cut('map', map),
		...stops.map(([x, y], i) => {
			const { size, up } = tiles[Math.floor(i / 4)];
			return cut(`step-${i + 1}`, { left: x - size / 2, top: y - up, width: size, height: size });
		}),
		...rows.map((row, i) => cut(`part-${i + 1}`, { left: map.left, width: map.width, ...row })),
	]);
}
