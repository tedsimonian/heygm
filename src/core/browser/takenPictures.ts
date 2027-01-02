import { createHash } from "node:crypto";
import { appendFile, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";

/**
 * Which pictures a task's own browser took (docs/forge.md, "A picture the
 * browser took"): the sha256 of each, a line apiece, in a file beside the
 * task's evidence folder, so a copy under another name is still known after
 * a restart. It holds nothing of the picture itself.
 */
function recordOf(evidenceDir: string): string {
  return join(dirname(evidenceDir), "taken-pictures.txt");
}

export async function noteTakenPicture(evidenceDir: string, png: Uint8Array): Promise<void> {
  const sha256 = createHash("sha256").update(png).digest("hex");
  await appendFile(recordOf(evidenceDir), `${sha256}\n`, { mode: 0o600 });
}

export async function takenPictures(evidenceDir: string): Promise<ReadonlySet<string>> {
  try {
    return new Set((await readFile(recordOf(evidenceDir), "utf8")).split("\n").filter(Boolean));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Set();
    throw error;
  }
}
