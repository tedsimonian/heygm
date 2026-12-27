import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";

/** A file's text, null when there is none; a link, a folder or an oversized file throws. */
export async function readPlainFile(path: string, max: number): Promise<string | null> {
  let at: Awaited<ReturnType<typeof fs.lstat>>;
  try {
    at = await fs.lstat(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
  if (!at.isFile() || at.size > max) throw new Error(`${path} is not a file the path wrote`);
  return fs.readFile(path, "utf8");
}

export async function replaceFile(path: string, text: string): Promise<void> {
  const beside = `${path}.${randomUUID().slice(0, 8)}.tmp`;
  try {
    await fs.writeFile(beside, text, { flag: "wx" });
    await fs.rename(beside, path);
  } catch (error) {
    await fs.rm(beside, { force: true });
    throw error;
  }
}
