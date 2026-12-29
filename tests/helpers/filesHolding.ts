import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** The files anywhere under `dir` whose content holds `words`. */
function scan(dir: string, words: string): string[] {
  return readdirSync(dir, { recursive: true, encoding: "utf8" }).flatMap((name) => {
    const path = join(dir, name);
    return lstatSync(path).isFile() && readFileSync(path).includes(words) ? [path] : [];
  });
}

/**
 * The files anywhere under `dir`, a folder the app may still write to, whose
 * content holds `words`. A record is written beside its file and then moved
 * over it (`.next`), so a listed name can be gone by the time it is read. The
 * whole folder is read again then, so what moved is read under its new name.
 */
export function filesHolding(dir: string, words: string, again = 20): string[] {
  try {
    return scan(dir, words);
  } catch (error) {
    if (again === 0 || (error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return filesHolding(dir, words, again - 1);
  }
}
