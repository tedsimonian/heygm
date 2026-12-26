import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";
import { readPicture } from "../pictureFormat";
import { pngPixels } from "./assetFacts";
import { readInside } from "./checks";
import { type AssetRecord, AssetRefusal, readRecords, replaceFile } from "./records";

/**
 * A set of sprites as plain shapes (docs/game-assets.md, "The lineup"): each
 * one's first frame in one flat color, side by side, at the size it is
 * played at. With color and detail gone, two things that differ only in
 * color look the same. It advises and refuses nothing.
 */

export type Shape = { id: string; width: number; height: number; solid: Uint8Array };

/** The most sprites on one sheet: more are too small to compare at a glance. */
const LINEUP_MAX = 40;
const SHEET_WIDTH = 1200;
const GAP = 16;
const PAPER = 238;
const INK = 34;
/** Shapes are compared on a grid this many cells a side, so size and small detail do not count. */
const GRID = 24;
/** Two shapes that share this much of the cells either one fills look nearly the same. */
const ALIKE = 0.88;

// i18n-exempt: every sentence below is read by a crewmate, in English

/** The solid part of a sprite's first frame, cut to its edges. */
export function shapeOf(id: string, png: Buffer, frame?: { w: number; h: number }): Shape {
  const size = readPicture(png)?.size;
  if (!size) throw new AssetRefusal(`${id} is not a whole picture.`);
  const w = Math.min(frame?.w ?? size.width, size.width);
  const h = Math.min(frame?.h ?? size.height, size.height);
  const full = new Uint8Array(w * h);
  let [left, top, right, bottom] = [w, h, -1, -1];
  const read = pngPixels(png, size.width, size.height, null, (x, y, alpha) => {
    if (x >= w || y >= h || alpha < 128) return;
    full[y * w + x] = 1;
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  });
  if (typeof read === "string")
    throw new AssetRefusal(`${id} could not be read: only plain 8-bit and palette PNGs are.`);
  if (right < 0) throw new AssetRefusal(`${id} has nothing solid in its first frame.`);
  const width = right - left + 1;
  const height = bottom - top + 1;
  const solid = new Uint8Array(width * height);
  for (let y = 0; y < height; y++)
    solid.set(full.subarray((y + top) * w + left, (y + top) * w + left + width), y * width);
  return { id, width, height, solid };
}

/** A shape on the comparing grid, at one scale both ways and standing on its bottom edge. */
function onGrid({ width, height, solid }: Shape): Uint8Array {
  const cells = new Uint8Array(GRID * GRID);
  const scale = Math.max(width, height) / GRID;
  const inset = (GRID - width / scale) / 2;
  const drop = GRID - height / scale;
  for (let row = 0; row < GRID; row++)
    for (let column = 0; column < GRID; column++) {
      const x = Math.floor((column + 0.5 - inset) * scale);
      const y = Math.floor((row + 0.5 - drop) * scale);
      if (x >= 0 && y >= 0 && x < width && y < height)
        cells[row * GRID + column] = solid[y * width + x] ?? 0;
    }
  return cells;
}

function mirrored(shape: Shape): Shape {
  const { width, solid } = shape;
  return {
    ...shape,
    solid: solid.map((_, at) => solid[at - (at % width) + (width - 1 - (at % width))] ?? 0),
  };
}

/** How much two shapes share, from 0 to 1, either way round: a mirrored twin is still a twin. */
export function likeness(one: Shape, other: Shape): number {
  const a = onGrid(one);
  const share = (b: Uint8Array) => {
    let both = 0;
    let either = 0;
    for (let at = 0; at < a.length; at++) {
      if (a[at] && b[at]) both += 1;
      if (a[at] || b[at]) either += 1;
    }
    return either === 0 ? 0 : both / either;
  };
  return Math.max(share(onGrid(other)), share(onGrid(mirrored(other))));
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** The shapes in rows, each row standing on one line, and which shapes each row holds. */
export function lineupSheet(shapes: readonly Shape[]): { png: Buffer; rows: string[][] } {
  const rows: { shapes: Shape[]; width: number; height: number }[] = [];
  for (const shape of shapes) {
    const last = rows.at(-1);
    if (last && last.width + shape.width + GAP <= SHEET_WIDTH) {
      last.shapes.push(shape);
      last.width += shape.width + GAP;
      last.height = Math.max(last.height, shape.height);
    } else rows.push({ shapes: [shape], width: shape.width + GAP * 2, height: shape.height });
  }
  const width = Math.max(...rows.map((row) => row.width));
  const height = rows.reduce((sum, row) => sum + row.height + GAP, GAP);
  // One gray byte a pixel, each row after its filter byte.
  const stride = width + 1;
  const raw = Buffer.alloc(stride * height, PAPER);
  for (let y = 0; y < height; y++) raw[y * stride] = 0;
  let base = 0;
  for (const row of rows) {
    base += GAP + row.height;
    let left = GAP;
    for (const { width: w, height: h, solid } of row.shapes) {
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (solid[y * w + x]) raw[(base - h + y) * stride + 1 + left + x] = INK;
      left += w + GAP;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  return {
    png: Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", header),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
    rows: rows.map((row) => row.shapes.map((shape) => shape.id)),
  };
}

export type Lineup = {
  picture: string;
  /** What each row shows, left to right, since the sheet has no words on it. */
  rows: string[][];
  alike: { one: string; other: string; shared: string }[];
};

/** Draws the named sprites' sheet into `folder`, a task's evidence, where a card can show it. */
export async function drawLineup(
  root: string,
  names: readonly string[],
  folder: string,
): Promise<Lineup> {
  if (names.length > LINEUP_MAX)
    throw new AssetRefusal(`A lineup shows at most ${LINEUP_MAX}. Name one family at a time.`);
  const records = new Map((await readRecords(root))?.assets.map((asset) => [asset.id, asset]));
  const shapes: Shape[] = [];
  for (const name of new Set(names)) {
    const asset: AssetRecord | undefined = records.get(name);
    if (!asset) throw new AssetRefusal(`There is no asset ${name}.`);
    if (!asset.file.endsWith(".png"))
      throw new AssetRefusal(`${name} is not a PNG picture. For a model, use a screenshot of it.`);
    const read = await readInside(root, asset.file);
    if ("problem" in read) throw new AssetRefusal(`${asset.file} ${read.problem}.`);
    shapes.push(shapeOf(name, read.bytes, asset.frame));
  }
  const { png, rows } = lineupSheet(shapes);
  const alike: Lineup["alike"] = [];
  shapes.forEach((one, index) => {
    for (const other of shapes.slice(index + 1)) {
      const shared = likeness(one, other);
      if (shared >= ALIKE)
        alike.push({ one: one.id, other: other.id, shared: `${Math.round(shared * 100)}%` });
    }
  });
  await mkdir(folder, { recursive: true });
  const picture = join(folder, `lineup-${shapes[0]?.id}.png`);
  await replaceFile(picture, png);
  return { picture, rows, alike };
}
