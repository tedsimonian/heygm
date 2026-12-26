import { crc32, deflateSync, inflateSync } from "node:zlib";
import type { PlaytestPlanCheck } from "@shared/playtest";
import { PNG_BYTES_PER_PIXEL, unfilteredRows } from "../pngRows";

/** One picture of a game: rows from the top, three bytes per pixel, red, green, blue. */
export type Picture = { width: number; height: number; rgb: Buffer };

/**
 * Nothing but one color: fewer than 1 in 1,000 sampled pixels differ clearly
 * from the middle one. A game as bare as a ball and a paddle is not blank.
 */
export function isBlank({ width, height, rgb }: Picture): boolean {
  const samples: number[] = [];
  for (let y = 0; y < height; y += 2)
    for (let x = 0; x < width; x += 2) samples.push((y * width + x) * 3);
  if (samples.length === 0) return true;
  const middle = [0, 1, 2].map((channel) => {
    const counts = new Uint32Array(256);
    for (const at of samples) counts[rgb[at + channel] ?? 0]! += 1;
    let seen = 0;
    return counts.findIndex((count) => {
      seen += count;
      return seen * 2 >= samples.length;
    });
  });
  const different = samples.filter((at) =>
    middle.some((value, channel) => Math.abs((rgb[at + channel] ?? 0) - value) > 24),
  ).length;
  return different / samples.length < 0.001;
}

/** The middle of the pixels in one color, or null when too few are there to trust. */
export function findColor(
  { width, height, rgb }: Picture,
  look: Pick<Extract<PlaytestPlanCheck, { kind: "moves" }>, "color" | "tolerance" | "rows">,
): { x: number; y: number } | null {
  const [red, green, blue] = look.color;
  const from = Math.floor(Math.min(...look.rows) * height);
  const to = Math.ceil(Math.max(...look.rows) * height);
  let count = 0;
  let sumX = 0;
  let sumY = 0;
  for (let y = from; y < to; y++) {
    for (let x = 0, at = y * width * 3; x < width; x++, at += 3) {
      const off =
        Math.abs((rgb[at] ?? 0) - red) +
        Math.abs((rgb[at + 1] ?? 0) - green) +
        Math.abs((rgb[at + 2] ?? 0) - blue);
      if (off > look.tolerance) continue;
      count++;
      sumX += x;
      sumY += y;
    }
  }
  return count < 12 ? null : { x: Math.round(sumX / count), y: Math.round(sumY / count) };
}

/** The part of two pictures that clearly differs, from 0 to 1; pictures of two sizes differ wholly. */
export function changedPart(a: Picture, b: Picture): number {
  if (a.width !== b.width || a.height !== b.height) return 1;
  let changed = 0;
  for (let at = 0; at < a.rgb.length; at += 3) {
    const off =
      Math.abs((a.rgb[at] ?? 0) - (b.rgb[at] ?? 0)) +
      Math.abs((a.rgb[at + 1] ?? 0) - (b.rgb[at + 1] ?? 0)) +
      Math.abs((a.rgb[at + 2] ?? 0) - (b.rgb[at + 2] ?? 0));
    if (off > 40) changed++;
  }
  return changed / Math.max(1, a.width * a.height);
}

const PNG_MARK = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

export function encodePng({ width, height, rgb }: Picture): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 2, 0, 0, 0], 8);
  const stride = width * 3;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++)
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  return Buffer.concat([
    PNG_MARK,
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 3 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** A browser's own screenshot: an 8-bit RGB or RGBA PNG, nothing else. */
export function decodePng(png: Buffer): Picture {
  if (!png.subarray(0, 8).equals(PNG_MARK)) throw new Error("The picture is not a PNG.");
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const type = png[25] ?? -1;
  if (png[24] !== 8 || (type !== 2 && type !== 6) || png[28] !== 0)
    throw new Error("The picture is a kind of PNG this reader does not know.");
  const data: Buffer[] = [];
  for (let at = 8; at + 8 <= png.length; ) {
    const length = png.readUInt32BE(at);
    if (png.toString("latin1", at + 4, at + 8) === "IDAT")
      data.push(png.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const pixel = PNG_BYTES_PER_PIXEL[type] ?? 3;
  const rgb = Buffer.alloc(width * height * 3);
  let y = 0;
  for (const row of unfilteredRows(
    inflateSync(Buffer.concat(data)),
    width * pixel,
    pixel,
    height,
  )) {
    if (pixel === 3) row.copy(rgb, y * width * 3);
    else
      for (let x = 0; x < width; x++) row.copy(rgb, (y * width + x) * 3, x * pixel, x * pixel + 3);
    y++;
  }
  return { width, height, rgb };
}
