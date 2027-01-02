import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { appendFile, mkdir, readdir, readFile, realpath, stat } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import type { PlaytestReport } from "@shared/playtest";
import { git } from "../workspace/git";
import { NotTested } from "./game";

/** Where a game keeps its runs, beside the game and out of its git history. */
export const RUNS_FOLDER = ".heygm/playtests";

/** The real path of something inside the game folder; a path or a link out of it is refused. */
export async function gameFile(gameDir: string, path: string): Promise<string> {
  let root: string;
  let file: string;
  try {
    root = await realpath(gameDir);
    file = await realpath(resolve(root, path));
  } catch {
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    throw new NotTested(`There is no ${path} in the game folder. Build the game first.`);
  }
  const inside = relative(root, file);
  if (inside === ".." || inside.startsWith(`..${sep}`) || isAbsolute(inside))
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    throw new NotTested(`${path} is outside the game folder.`);
  return file;
}

/** One fingerprint for a build: every file's path and bytes, in one order on every system. */
export async function fingerprint(gameDir: string, path: string): Promise<PlaytestReport["build"]> {
  const root = await gameFile(gameDir, path);
  const files: string[] = [];
  const walk = async (folder: string): Promise<void> => {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const at = join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== ".git" && entry.name !== ".heygm") await walk(at);
      } else if (entry.isFile() || entry.isSymbolicLink()) files.push(at);
    }
  };
  if ((await stat(root)).isDirectory()) await walk(root);
  else files.push(root);
  const names = files
    .map((file) => ({ file, name: relative(root, file).split(sep).join("/") }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));
  const whole = createHash("sha256");
  let bytes = 0;
  for (const { file, name } of names) {
    const one = createHash("sha256");
    try {
      for await (const chunk of createReadStream(file)) {
        one.update(chunk as Buffer);
        bytes += (chunk as Buffer).length;
      }
    } catch {
      one.update("unreadable"); // A link to a folder, or to nothing.
    }
    whole.update(`${name}\0${one.digest("hex")}\n`);
  }
  return { path, sha256: whole.digest("hex"), files: names.length, bytes };
}

export async function sourceOf(gameDir: string): Promise<PlaytestReport["source"]> {
  try {
    const commit = (await git(gameDir, ["rev-parse", "HEAD"])).trim();
    return { commit, clean: (await git(gameDir, ["status", "--porcelain"])).trim() === "" };
  } catch {
    return null;
  }
}

/** A run never makes the game folder look changed: git is told to pass its runs over. */
export async function keepRunsOutOfGit(gameDir: string): Promise<void> {
  try {
    const said = await git(gameDir, ["rev-parse", "--git-path", "info/exclude"]);
    const file = resolve(gameDir, said.trim());
    const line = `${RUNS_FOLDER}/`;
    const now = await readFile(file, "utf8").catch(() => "");
    if (now.split(/\r?\n/).includes(line)) return;
    await mkdir(dirname(file), { recursive: true });
    await appendFile(file, `${now === "" || now.endsWith("\n") ? "" : "\n"}${line}\n`);
  } catch {
    // Not a git folder: there is no history to keep them out of.
  }
}
