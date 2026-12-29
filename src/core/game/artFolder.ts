import { stat } from "node:fs/promises";
import { extname, join } from "node:path";
import type { ArtFolder } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { importChosenFile } from "../attachments";
import { entriesOf } from "../files/noFollow";
import { readPicture } from "../pictureFormat";

/** The names a message carries; the rest are only counted. */
const NAMES_MAX = 80;
/** The pictures a message carries, spread over the whole folder. */
const PICTURES_MAX = 8;
/** Pictures opened to find those, so a folder of huge ones is not read whole. */
const OPENED_MAX = 24;
const PICTURE_MAX_BYTES = 2 * 1024 * 1024;
/** A model's provider refuses a whole message over one picture with a longer side than 8,000. */
const SIDE_MAX = 4096;
/** Entries looked at before the count stops, for someone who picks a whole disk. */
const SEEN_MAX = 5_000;

const PICTURE = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const LICENSE = /(^|\/)[^/]*(licen[sc]e|readme|credits|copying)[^/]*$/i;

/** `count` of `all`, evenly spread, the first included. */
const spread = <T>(all: readonly T[], count: number): T[] =>
  all.length <= count
    ? [...all]
    : Array.from({ length: count }, (_, i) => all[Math.floor((i * all.length) / count)] as T);

/** Every plain file by its name in the folder, the nearest folders first; links and hidden names are left out. */
async function filesIn(root: string): Promise<string[]> {
  const files: string[] = [];
  const folders = [""];
  let seen = 0;
  for (const folder of folders) {
    const entries = await entriesOf(join(root, folder)).catch(() => []);
    for (const { name, kind } of entries.toSorted((a, b) => a.name.localeCompare(b.name))) {
      if (++seen > SEEN_MAX) return files;
      if (name.startsWith(".") || name === "node_modules") continue;
      const at = folder ? `${folder}/${name}` : name;
      if (kind === "folder") folders.push(at);
      else if (kind === "file") files.push(at);
    }
  }
  return files;
}

/**
 * What a folder of the person's own art holds, for the GM to look at in one
 * message: its files' names, a license first, and a few of its pictures. Plain
 * code reads it, since a helper once spent $3 on three small pictures.
 * Nothing is written, and no link is followed.
 */
export async function lookAtArt(path: string): Promise<ArtFolder> {
  const folder = await stat(path).catch(() => null);
  if (!folder?.isDirectory()) throw new Error(m.gameLookFailed());
  const files = await filesIn(path);
  if (files.length === 0) throw new Error(m.gameArtistHaveEmpty());
  const licenses = files.filter((name) => LICENSE.test(name)).slice(0, 10);
  const others = files.filter((name) => !licenses.includes(name));
  const names = [...licenses, ...spread(others, NAMES_MAX - licenses.length)];
  const pictures: ArtFolder["pictures"] = [];
  const drawn = files.filter((name) => PICTURE.has(extname(name).toLowerCase()));
  const first = spread(drawn, PICTURES_MAX);
  const next = spread(
    drawn.filter((name) => !first.includes(name)),
    OPENED_MAX - PICTURES_MAX,
  );
  for (const name of [...first, ...next]) {
    if (pictures.length === PICTURES_MAX) break;
    const file = join(path, name);
    const size = await stat(file).catch(() => null);
    if (!size || size.size > PICTURE_MAX_BYTES) continue;
    const read = await importChosenFile(file);
    if (read.kind !== "image") continue;
    const bytes = Buffer.from(read.data);
    // A broken picture is left out too: a provider may refuse the message over it.
    const shape = readPicture(bytes)?.size;
    if (!shape || Math.max(shape.width, shape.height) > SIDE_MAX) continue;
    pictures.push({ name: read.name, type: read.mimeType, data: bytes.toString("base64") });
  }
  return { names, more: files.length - names.length, pictures };
}
