import { inflateSync } from "node:zlib";
import { readPicture } from "../pictureFormat";
import { PNG_BYTES_PER_PIXEL, unfilteredRows } from "../pngRows";
import { readSoundClip } from "../soundFormat";
import type { AssetRecord, AssetRules } from "./records";

/**
 * What one asset file is, read from its own bytes, and what is wrong with it
 * (docs/game-assets.md, "The checks"). No model looks at a file here: size,
 * transparency, palette, triangles, length and loudness are measured.
 */

export type FileReport = {
  /** The asset cannot be used as it is. */
  errors: string[];
  /** Worth a look; the asset still works. */
  warnings: string[];
  facts: Record<string, string | number | boolean>;
};

type Wanted = Pick<AssetRecord, "kind" | "loop" | "frame">;

/** Past this many pixels a picture's pixels are not read, only its header. */
const PIXELS_READ_MAX = 40_000_000;

// i18n-exempt: every sentence below is read by a crewmate, in English

export function fileReport(
  bytes: Buffer,
  ending: string,
  wanted: Wanted,
  rules: AssetRules,
): FileReport {
  const report: FileReport = { errors: [], warnings: [], facts: {} };
  if (bytes.length === 0) {
    report.errors.push("is empty");
    return report;
  }
  if (ending === "png" || ending === "jpg") pictureReport(bytes, ending, wanted, rules, report);
  else if (ending === "glb") glbReport(bytes, rules, report);
  else if (ending === "fbx") fbxReport(bytes, report);
  else if (ending === "wav" || ending === "mp3" || ending === "ogg")
    soundReport(bytes, ending, wanted, report);
  else if (ending === "mp4" || ending === "webm" || ending === "ogv")
    videoReport(bytes, ending, report);
  else fontReport(bytes, ending, report);
  return report;
}

function pictureReport(
  bytes: Buffer,
  ending: "png" | "jpg",
  { kind, frame }: Wanted,
  rules: AssetRules,
  report: FileReport,
): void {
  const read = readPicture(bytes);
  if (read?.format.extension !== ending) {
    report.errors.push(
      read
        ? `is a ${read.format.label} named .${ending}`
        : `is not a whole ${ending.toUpperCase()} picture`,
    );
    return;
  }
  const { width, height } = read.size;
  report.facts.size = `${width}x${height}`;
  const longest = Math.max(width, height);
  if (rules.max_picture_px && longest > rules.max_picture_px)
    report.errors.push(`is ${longest} pixels long, over the project's ${rules.max_picture_px}`);
  if (frame) {
    if (width % frame.w !== 0 || height % frame.h !== 0)
      report.errors.push(
        `is ${width}x${height}, which does not divide into ${frame.w}x${frame.h} frames`,
      );
    else report.facts.frames = (width / frame.w) * (height / frame.h);
  }
  if (ending !== "png" || kind !== "sprite") return;
  const palette = rules.palette ? new Set(rules.palette.map((hex) => hex.toLowerCase())) : null;
  const pixels = pngPixels(bytes, width, height, palette);
  if (pixels === "unread") {
    report.warnings.push("its pixels were not read (only plain 8-bit and palette PNGs are)");
    return;
  }
  if (pixels === "broken") {
    report.errors.push("holds damaged picture data");
    return;
  }
  report.facts.transparent = pixels.transparent;
  if (pixels.visible === 0) report.errors.push("is fully transparent");
  else if (!pixels.transparent)
    report.warnings.push("has no transparent pixels, so its background may still be there");
  if (pixels.offPalette > 0)
    report.errors.push(
      `has ${pixels.offPalette} pixels outside the project's palette, such as ${pixels.example}`,
    );
}

type Pixels = { transparent: boolean; visible: number; offPalette: number; example: string };

/** One pass over a PNG's pixels: its transparency, and any solid color outside the palette. `each` hears every pixel. */
export function pngPixels(
  png: Buffer,
  width: number,
  height: number,
  palette: ReadonlySet<string> | null,
  each?: (x: number, y: number, alpha: number) => void,
): Pixels | "unread" | "broken" {
  const color = png[25] ?? 0;
  const depth = png[24] ?? 0;
  // Pixel art is often saved with a small palette, several pixels to a byte.
  const packed = color === 3 && (depth === 1 || depth === 2 || depth === 4);
  if ((depth !== 8 && !packed) || png[28] !== 0 || width * height > PIXELS_READ_MAX)
    return "unread";
  const channels = PNG_BYTES_PER_PIXEL[color];
  if (!channels) return "unread";
  const parts: Buffer[] = [];
  let plte: Buffer | undefined;
  let trns: Buffer | undefined;
  for (let at = 8; at + 12 <= png.length; ) {
    const length = png.readUInt32BE(at);
    const type = png.toString("latin1", at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + length);
    if (type === "IDAT") parts.push(data);
    else if (type === "PLTE") plte = data;
    else if (type === "tRNS") trns = data;
    at += 12 + length;
  }
  const stride = packed ? Math.ceil((width * depth) / 8) : width * channels;
  let raw: Buffer;
  try {
    // Bounded: a small file may claim to unpack to far more than its size says.
    raw = inflateSync(Buffer.concat(parts), { maxOutputLength: (stride + 1) * height });
  } catch {
    return "broken";
  }
  if (raw.length !== (stride + 1) * height) return "broken";
  const found: Pixels = { transparent: false, visible: 0, offPalette: 0, example: "" };
  let y = -1;
  for (const line of unfilteredRows(raw, stride, channels, height)) {
    y += 1;
    const row = packed ? unpacked(line, width, depth) : line;
    for (let at = 0; at < row.length; at += channels) {
      let r = row[at] ?? 0;
      let g = r;
      let b = r;
      let alpha = 255;
      if (color === 3) {
        const index = r;
        if (!plte || index * 3 + 2 >= plte.length) return "broken";
        r = plte[index * 3] ?? 0;
        g = plte[index * 3 + 1] ?? 0;
        b = plte[index * 3 + 2] ?? 0;
        alpha = trns?.[index] ?? 255;
      } else if (color === 2 || color === 6) {
        g = row[at + 1] ?? 0;
        b = row[at + 2] ?? 0;
        if (color === 6) alpha = row[at + 3] ?? 255;
        else if (trns && trns[1] === r && trns[3] === g && trns[5] === b) alpha = 0;
      } else if (color === 4) alpha = row[at + 1] ?? 255;
      else if (trns && trns[1] === r) alpha = 0;
      each?.(at / channels, y, alpha);
      if (alpha < 255) found.transparent = true;
      if (alpha === 0) continue;
      found.visible += 1;
      if (!palette) continue;
      const hex = `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
      if (palette.has(hex)) continue;
      found.offPalette += 1;
      if (!found.example) found.example = hex;
    }
  }
  return found;
}

/** One byte for each pixel of a row that packs several into a byte, the first in the high bits. */
function unpacked(line: Buffer, width: number, depth: number): Buffer {
  const row = Buffer.alloc(width);
  const each = 8 / depth;
  for (let x = 0; x < width; x++) {
    const shift = 8 - depth * ((x % each) + 1);
    row[x] = ((line[Math.floor(x / each)] ?? 0) >> shift) & ((1 << depth) - 1);
  }
  return row;
}

type Gltf = {
  meshes?: {
    primitives?: { mode?: number; indices?: number; attributes?: { POSITION?: number } }[];
  }[];
  accessors?: { count?: number }[];
  buffers?: { uri?: string }[];
  images?: { uri?: string }[];
  skins?: unknown[];
  animations?: unknown[];
};

function glbReport(bytes: Buffer, rules: AssetRules, report: FileReport): void {
  const gltf = glbJson(bytes);
  if (!gltf) {
    report.errors.push("is not a whole GLB 2.0 file");
    return;
  }
  let triangles = 0;
  for (const mesh of gltf.meshes ?? [])
    for (const part of mesh.primitives ?? []) {
      const count = gltf.accessors?.[part.indices ?? part.attributes?.POSITION ?? -1]?.count ?? 0;
      const mode = part.mode ?? 4;
      if (mode === 4) triangles += Math.floor(count / 3);
      else if (mode === 5 || mode === 6) triangles += Math.max(0, count - 2);
    }
  report.facts.triangles = triangles;
  report.facts.animations = gltf.animations?.length ?? 0;
  report.facts.rigged = (gltf.skins?.length ?? 0) > 0;
  if (triangles === 0 && !gltf.animations?.length)
    report.errors.push("holds no triangles and no animation");
  if (rules.max_triangles && triangles > rules.max_triangles)
    report.errors.push(`has ${triangles} triangles, over the project's ${rules.max_triangles}`);
  const outside = [...(gltf.buffers ?? []), ...(gltf.images ?? [])].find(
    (part) => typeof part.uri === "string" && !part.uri.startsWith("data:"),
  );
  if (outside)
    report.errors.push(
      `needs another file beside it (${String(outside.uri).slice(0, 80)}); export it with everything packed in`,
    );
}

/** A GLB's description: its header, then a JSON chunk first, with every chunk inside the file. */
function glbJson(bytes: Buffer): Gltf | undefined {
  if (bytes.length < 20 || bytes.toString("latin1", 0, 4) !== "glTF") return undefined;
  if (bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) return undefined;
  let json: Gltf | undefined;
  for (let at = 12, chunk = 0; at < bytes.length; chunk++) {
    if (at + 8 > bytes.length) return undefined;
    const end = at + 8 + bytes.readUInt32LE(at);
    if (end > bytes.length) return undefined;
    if (chunk === 0) {
      if (bytes.toString("latin1", at + 4, at + 8) !== "JSON") return undefined;
      try {
        const parsed: unknown = JSON.parse(bytes.toString("utf8", at + 8, end));
        if (!parsed || typeof parsed !== "object") return undefined;
        json = parsed as Gltf;
      } catch {
        return undefined;
      }
    }
    at = end;
  }
  return json;
}

function fbxReport(bytes: Buffer, report: FileReport): void {
  const head = bytes.toString("latin1", 0, 64);
  if (!head.startsWith("Kaydara FBX Binary") && !head.startsWith("; FBX"))
    report.errors.push("is not an FBX file");
  else report.warnings.push("its triangles were not counted (only a GLB's are)");
}

function soundReport(
  bytes: Buffer,
  ending: "wav" | "mp3" | "ogg",
  { kind, loop }: Wanted,
  report: FileReport,
): void {
  let seconds: number;
  if (ending === "ogg") {
    const read = oggSeconds(bytes);
    if (read === undefined) {
      report.errors.push("is not a whole Ogg Vorbis or Opus sound");
      return;
    }
    seconds = read;
  } else {
    const read = readSoundClip(bytes);
    if (!read.ok) {
      report.errors.push(read.reason);
      return;
    }
    if (read.clip.kind !== ending) {
      report.errors.push(`is a ${read.clip.kind.toUpperCase()} named .${ending}`);
      return;
    }
    seconds = read.clip.durationMs / 1000;
  }
  report.facts.seconds = Math.round(seconds * 100) / 100;
  if (loop && ending === "mp3")
    report.warnings.push("an MP3 adds a short silence at each end, so it will not loop cleanly");
  if (kind === "sound" && ending === "mp3")
    report.warnings.push("an MP3 starts late; use a WAV or Ogg for a short effect");
  if (ending !== "wav") return;
  const level = wavLevel(bytes);
  if (!level) return;
  report.facts.peak_db = decibels(level.peak);
  report.facts.average_db = decibels(level.average);
  if (level.peak < 0.001) report.errors.push("is silent");
  else if (level.clipped > 3)
    report.warnings.push(
      `is clipped: ${level.clipped} samples sit at full volume, so it may crackle`,
    );
  if (loop && level.seam > 0.1)
    report.warnings.push("its end does not meet its start, so the loop will click");
}

const decibels = (level: number) => Math.round(20 * Math.log10(Math.max(level, 0.00001)) * 10) / 10;

/**
 * A 16-bit WAV's loudest and average level from 0 to 1, how many samples sit
 * at full volume, and the largest jump from its last sample to its first.
 */
function wavLevel(
  bytes: Buffer,
): { peak: number; average: number; clipped: number; seam: number } | undefined {
  let channels = 0;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const id = bytes.toString("latin1", at, at + 4);
    const size = bytes.readUInt32LE(at + 4);
    const from = at + 8;
    if (id === "fmt ") {
      if (bytes.readUInt16LE(from + 14) !== 16) return undefined;
      channels = bytes.readUInt16LE(from + 2);
    } else if (id === "data" && channels > 0) {
      const samples = Math.floor(size / 2);
      if (samples < channels) return undefined;
      let peak = 0;
      let sum = 0;
      let clipped = 0;
      for (let i = 0; i < samples; i++) {
        const value = Math.abs(bytes.readInt16LE(from + i * 2)) / 32768;
        if (value > peak) peak = value;
        if (value >= 0.9999) clipped += 1;
        sum += value * value;
      }
      let seam = 0;
      for (let c = 0; c < channels; c++) {
        const first = bytes.readInt16LE(from + c * 2);
        const last = bytes.readInt16LE(from + (samples - channels + c) * 2);
        seam = Math.max(seam, Math.abs(first - last) / 32768);
      }
      return { peak, average: Math.sqrt(sum / samples), clipped, seam };
    }
    at = from + size + (size % 2);
  }
  return undefined;
}

/** An Ogg's length: its pages one after another to its end, the last one stating how far it plays. */
function oggSeconds(bytes: Buffer): number | undefined {
  let rate = 0;
  let last = 0n;
  let at = 0;
  let preSkip = 0;
  while (at < bytes.length) {
    if (at + 27 > bytes.length || bytes.toString("latin1", at, at + 4) !== "OggS") return undefined;
    const segments = bytes[at + 26] ?? 0;
    const body = at + 27 + segments;
    if (body > bytes.length) return undefined;
    let length = 0;
    for (let i = 0; i < segments; i++) length += bytes[at + 27 + i] ?? 0;
    if (body + length > bytes.length) return undefined;
    if (at === 0) {
      if (length >= 16 && bytes.toString("latin1", body + 1, body + 7) === "vorbis")
        rate = bytes.readUInt32LE(body + 12);
      else if (length >= 12 && bytes.toString("latin1", body, body + 8) === "OpusHead") {
        rate = 48_000;
        preSkip = bytes.readUInt16LE(body + 10);
      }
      if (rate === 0) return undefined;
    }
    const position = bytes.readBigInt64LE(at + 6);
    if (position > last) last = position;
    at = body + length;
  }
  const seconds = (Number(last) - preSkip) / rate;
  return seconds > 0 ? seconds : undefined;
}

const FONT_STARTS: Record<string, readonly string[]> = {
  ttf: ["\x00\x01\x00\x00", "true"],
  otf: ["OTTO"],
  woff2: ["wOF2"],
};

/** Only what kind of file it is: its pictures and length are not measured. */
function videoReport(bytes: Buffer, ending: "mp4" | "webm" | "ogv", report: FileReport): void {
  const start = bytes.subarray(0, 4096);
  const is = {
    mp4: start.toString("latin1", 4, 8) === "ftyp" && start.toString("latin1", 8, 10) !== "qt",
    webm: start.length > 4 && start.readUInt32BE(0) === 0x1a45dfa3 && start.includes("webm"),
    ogv: start.toString("latin1", 0, 4) === "OggS" && start.includes("\x80theora", 0, "latin1"),
  };
  if (!is[ending])
    report.errors.push(
      ending === "ogv" ? "is not an Ogg Theora video" : `is not a .${ending} video`,
    );
  report.facts.megabytes = Math.round(bytes.length / 104_857.6) / 10;
}

function fontReport(bytes: Buffer, ending: string, report: FileReport): void {
  if (!FONT_STARTS[ending]?.includes(bytes.toString("latin1", 0, 4)))
    report.errors.push(`is not a .${ending} font`);
}

/** Every ending a kind may have, as the refusal lists them. */
export function endingsOf(files: readonly string[]): string {
  return files.map((file) => `.${file}`).join(", ");
}
