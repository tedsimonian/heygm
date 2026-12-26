import { chmod, lstat, readdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { privateCopyApart } from "../storage/privateCopyApart";

/** Whether the system refused to read a file that is there, which never says the file is gone. */
export function isUnread(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code !== undefined && code !== "ENOENT" && code !== "ENOTDIR";
}

/**
 * A copy of a record's file to send from, which this app may write whatever
 * the file itself allows: git marks its packs read-only, a copy keeps the
 * mark, and Electron on Windows refuses to remove a read-only file.
 */
export async function stagedCopy(from: string, to: string): Promise<void> {
  await privateCopyApart(from, to);
  await chmod(to, 0o600);
}

/** Marks every file under `path` writable, never following a link. */
async function makeWritable(path: string): Promise<void> {
  const facts = await lstat(path);
  if (facts.isSymbolicLink()) return;
  if (!facts.isDirectory()) return chmod(path, 0o600);
  for (const name of await readdir(path)) await makeWritable(join(path, name));
}

/**
 * Removes a folder of the stream's temporary copies. Read-only copies an
 * earlier version left there are made writable first when they refuse, and a
 * folder that still stays is only logged: nothing reads what is left in it,
 * and it must never keep the app from starting.
 */
export async function clearStaging(
  dir: string,
  log: (line: string) => void,
  remove: (dir: string) => Promise<void> = (each) => rm(each, { recursive: true, force: true }),
): Promise<void> {
  try {
    await remove(dir);
    return;
  } catch {
    // Read-only copies, most likely: tried once more below.
  }
  try {
    await makeWritable(dir);
    await remove(dir);
  } catch (error) {
    // i18n-exempt: a developer log line.
    log(`could not clear ${dir}: ${String(error)}`);
  }
}

/**
 * Removes what earlier runs left in the stream's folder, while the stream
 * already works in one of its own there. `current` is asked for each folder,
 * since the stream may stop and start again meanwhile.
 */
export async function clearLeftStaging(
  parent: string,
  current: () => string,
  log: (line: string) => void,
): Promise<void> {
  for (const name of await readdir(parent).catch(() => [])) {
    const dir = join(parent, name);
    if (dir !== current()) await clearStaging(dir, log);
  }
}
