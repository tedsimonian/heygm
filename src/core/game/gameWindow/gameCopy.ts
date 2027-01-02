import { copyFile, mkdir, readdir, readlink, rm, stat, symlink, utimes } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";

/** A game this big is not copied: its picture would cost the computer more than it tells. */
export const COPIED_AT_MOST = 2 * 1024 ** 3;

/** What an engine writes beside a file it read, which spares it the reading next time. */
const ENGINES_NOTE = /\.(import|uid|meta)$/;

type Found = { size: number; mtimeMs: number; link?: string };

/**
 * Makes `to` hold the game in `from`, copying only what changed since the
 * last time. What stands in `own` is left alone in `to`, and nothing of that
 * name is taken from `from`. Answers false for a game that is too big. A
 * link that leads out of the game is passed over.
 */
export async function copyGame(
  from: string,
  to: string,
  own: (path: string) => boolean,
  atMost = COPIED_AT_MOST,
): Promise<boolean> {
  const [wanted, here] = [await filesIn(from, own), await filesIn(to, own)];
  let bytes = 0;
  for (const { size } of wanted.values()) bytes += size;
  if (bytes > atMost) return false;
  for (const path of here.keys())
    if (!wanted.has(path) && !wanted.has(path.replace(ENGINES_NOTE, "")))
      await rm(join(to, path), { force: true });
  for (const [path, { size, mtimeMs, link }] of wanted) {
    const copied = here.get(path);
    const same = copied?.size === size && Math.abs(copied.mtimeMs - mtimeMs) < 1_000;
    if (link === undefined ? same && copied.link === undefined : copied?.link === link) continue;
    const file = join(to, path);
    await mkdir(dirname(file), { recursive: true });
    if (copied) await rm(file, { force: true });
    if (link !== undefined) {
      await symlink(link, file);
      continue;
    }
    await copyFile(join(from, path), file);
    await utimes(file, mtimeMs / 1_000, mtimeMs / 1_000);
  }
  return true;
}

async function filesIn(
  folder: string,
  own: (path: string) => boolean,
): Promise<Map<string, Found>> {
  const found = new Map<string, Found>();
  const walk = async (inside: string): Promise<void> => {
    const entries = await readdir(join(folder, inside), { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
      const path = inside ? `${inside}/${entry.name}` : entry.name;
      if (own(path)) continue;
      if (entry.isDirectory()) await walk(path);
      else if (entry.isSymbolicLink()) {
        // A Mac program holds links to its own parts.
        const link = await readlink(join(folder, path));
        const leads = resolve(folder, dirname(path), link);
        if (leads.startsWith(resolve(folder) + sep)) found.set(path, { size: 0, mtimeMs: 0, link });
      } else if (entry.isFile()) {
        const { size, mtimeMs } = await stat(join(folder, path));
        found.set(path, { size, mtimeMs });
      }
    }
  };
  await walk("");
  return found;
}
