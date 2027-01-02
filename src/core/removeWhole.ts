import { chmodSync, lstatSync, readdirSync, rmSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { hostPlatformProfile } from "./platform";

/**
 * Deletes a folder, file or link, whole, and never anything a link in it
 * leads to; nothing there is no error. Electron's own `rmSync` on Windows
 * takes a junction (`folderLinkType`) for the folder it leads to: with
 * `recursive` it empties that folder, and without it refuses the link. Plain
 * Node does neither, so only a test inside Electron sees it. Every link goes
 * by itself first, and one that cannot be unlinked throws before the
 * recursive delete could go through it. `fs.promises.rm` keeps to the link.
 */
export function removeTreeSync(path: string, options: { maxRetries?: number } = {}): void {
  if (hostPlatformProfile().windows) {
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (stat?.isSymbolicLink()) {
      unlinkSync(path);
      return;
    }
    if (stat?.isDirectory()) unlinkInside(path);
  }
  rmSync(path, { recursive: true, force: true, ...options });
}

// The listing's own types: Electron's `lstat` shows an `.asar` file as a folder.
function unlinkInside(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) unlinkSync(path);
    else if (entry.isDirectory()) unlinkInside(path);
  }
}

/**
 * `removeTreeSync`, answering true once it is gone. A folder in it
 * that a build or a job left read-only is made writable to its owner, and the delete
 * tried once more. Windows also refuses to delete a read-only file, as git's
 * own objects are, and a file a program that is ending still holds, which the
 * second delete waits for a moment.
 */
export function removeAll(path: string): boolean {
  try {
    removeTreeSync(path);
    return true;
  } catch {
    // Tried once more below.
  }
  try {
    writable(path);
    removeTreeSync(path, hostPlatformProfile().windows ? { maxRetries: 5 } : {});
    return true;
  } catch {
    return false;
  }
}

function writable(path: string): void {
  const stat = lstatSync(path);
  const folder = stat.isDirectory();
  if (!folder && !(stat.isFile() && hostPlatformProfile().windows)) return;
  chmodSync(path, (stat.mode & 0o7777) | (folder ? 0o700 : 0o600));
  if (!folder) return;
  for (const entry of readdirSync(path)) writable(join(path, entry));
}
