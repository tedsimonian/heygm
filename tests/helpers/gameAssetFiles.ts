import { crc32, deflateSync } from "node:zlib";

/** Small whole game files built from their formats' rules, for the asset checks to measure. */

export type Pixel = readonly [red: number, green: number, blue: number, alpha: number];

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(width: number, height: number, depth: number, color: number, parts: Buffer[]): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = depth;
  header[9] = color;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    ...parts,
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

/** An RGBA PNG whose pixel at x, y is `at(x, y)`. */
export function rgbaPng(
  width: number,
  height: number,
  at: (x: number, y: number) => Pixel,
): Buffer {
  const rows: number[] = [];
  for (let y = 0; y < height; y++) {
    rows.push(0);
    for (let x = 0; x < width; x++) rows.push(...at(x, y));
  }
  return png(width, height, 8, 6, [chunk("IDAT", deflateSync(Buffer.from(rows)))]);
}

/** A one-row, two-bit palette PNG: four pixels in one byte, the first palette color clear. */
export function packedPng(indexes: readonly [number, number, number, number]): Buffer {
  const [a, b, c, d] = indexes;
  return png(4, 1, 2, 3, [
    chunk("PLTE", Buffer.from([0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255])),
    chunk("tRNS", Buffer.from([0])),
    chunk("IDAT", deflateSync(Buffer.from([0, (a << 6) | (b << 4) | (c << 2) | d]))),
  ]);
}

/** A 16-bit mono WAV of these samples. */
export function wav(samples: readonly number[], rate = 8000): Buffer {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write("RIFF", 0, "latin1");
  out.writeUInt32LE(out.length - 8, 4);
  out.write("WAVEfmt ", 8, "latin1");
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24);
  out.writeUInt32LE(rate * 2, 28);
  out.writeUInt16LE(2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36, "latin1");
  out.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, index) => {
    out.writeInt16LE(sample, 44 + index * 2);
  });
  return out;
}

/** A GLB that states this many triangles, with any other parts given. */
export function glb(triangles: number, more: Record<string, unknown> = {}): Buffer {
  const text = JSON.stringify({
    asset: { version: "2.0" },
    accessors: [{ count: triangles * 3 }],
    meshes: [{ primitives: [{ indices: 0, attributes: {} }] }],
    ...more,
  });
  const json = Buffer.from(text.padEnd(Math.ceil(text.length / 4) * 4, " "));
  const head = Buffer.alloc(20);
  head.write("glTF", 0, "latin1");
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(20 + json.length, 8);
  head.writeUInt32LE(json.length, 12);
  head.write("JSON", 16, "latin1");
  return Buffer.concat([head, json]);
}
