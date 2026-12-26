import { chmodSync, lstatSync, readdirSync, rmSync } from "node:fs";
import { chmod } from "node:fs/promises";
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
function makeWritable(path: string): void {
  const facts = lstatSync(path);
  if (facts.isSymbolicLink()) return;
  if (facts.isDirectory()) for (const name of readdirSync(path)) makeWritable(join(path, name));
  else chmodSync(path, 0o600);
}

/**
 * Removes the stream's own folder of temporary copies. Read-only copies an
 * earlier version left there are made writable first when they refuse, and a
 * folder that still stays is only logged: nothing reads what is left in it,
 * and it must never keep the app from starting.
 */
export function clearStaging(
  dir: string,
  log: (line: string) => void,
  remove: (dir: string) => void = (each) => rmSync(each, { recursive: true, force: true }),
): void {
  try {
    remove(dir);
    return;
  } catch {
    // Read-only copies, most likely: tried once more below.
  }
  try {
    makeWritable(dir);
    remove(dir);
  } catch (error) {
    // i18n-exempt: a developer log line.
    log(`could not clear ${dir}: ${String(error)}`);
  }
}
