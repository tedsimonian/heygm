import { promises as fs } from "node:fs";
import { isAbsolute, join } from "node:path";
import { findProjects } from "../gameAssets/engines";
import { APP_GIT_EMAIL, APP_GIT_IDENTITY, git } from "../workspace/git";

/**
 * The history HeyGM keeps for a game folder that came without one
 * (docs/game-path.md, "The files"). A helper works in a copy made from the
 * last save, so a file that was never saved is missing there and later
 * stands in the way of the helper's work. A folder with a history of its own
 * is never touched.
 */
const KEPT_BY_APP = "heygm.keepshistory";
/** A larger file is left out: most places that store code refuse it. */
const FILE_MAX_BYTES = 100 * 1024 * 1024;
/** A big game on a slow disk still ends its first save. */
const ADD_TIMEOUT_MS = 10 * 60_000;

/** Keys and passwords, which stay out of every history, and what computers leave behind. */
const NEVER = [
  ".env",
  ".env.*",
  "!.env.example",
  "*.pem",
  "*.key",
  "*.p12",
  "*.pfx",
  "*.jks",
  "*.keystore",
  "id_rsa*",
  "id_ed25519*",
  "node_modules/",
  ".venv/",
  "__pycache__/",
  ".DS_Store",
  "Thumbs.db",
];
/** What each engine makes again by itself; some of these names are ordinary words in other games. */
const MADE_AGAIN: Partial<Record<string, readonly string[]>> = {
  godot: [".godot/", ".import/"],
  unity: ["Library/", "Temp/", "Logs/", "UserSettings/", "[Oo]bj/"],
  unreal: ["DerivedDataCache/", "Intermediate/", "Saved/"],
  bevy: ["target/"],
};

/** Whether the app keeps this folder's history: it had none, or nothing was ever saved in it. */
async function keptByApp(path: string): Promise<boolean> {
  const read = (...args: string[]) => git(path, args).catch(() => null);
  if ((await read("config", "--local", "--get", KEPT_BY_APP)) === "true") return true;
  // Adding a project makes one empty save in a folder without any.
  if ((await read("log", "-1", "--format=%ae")) !== APP_GIT_EMAIL) return false;
  if ((await read("ls-tree", "--name-only", "HEAD")) !== "") return false;
  await leaveOut(path, [
    ...NEVER,
    ...(await findProjects(path)).flatMap(({ engine }) => MADE_AGAIN[engine] ?? []),
  ]);
  await git(path, ["config", "--local", KEPT_BY_APP, "true"]);
  return true;
}

/** Saves every file of the game as it is now; does nothing where the history is the person's own. */
export async function keepWholeGame(path: string): Promise<void> {
  if (!(await keptByApp(path))) return;
  const unsaved = await git(path, ["ls-files", "--others", "--exclude-standard", "-z"], {
    trim: false,
  });
  const tooBig: string[] = [];
  for (const file of unsaved.split("\0")) {
    if (!file) continue;
    // A folder with a history of its own is listed as one name with a slash at the end.
    const own = file.endsWith("/");
    const size = own ? 0 : ((await fs.lstat(join(path, file)).catch(() => null))?.size ?? 0);
    if (own || size > FILE_MAX_BYTES) tooBig.push(`/${file.replace(/[\\*?[\]!# ]/g, "\\$&")}`);
  }
  if (tooBig.length) await leaveOut(path, tooBig);
  // A file that cannot be read costs only itself.
  await git(
    path,
    [
      "-c",
      "core.safecrlf=false",
      "-c",
      "core.longpaths=true",
      "add",
      "--all",
      "--ignore-errors",
      "--",
      ".",
    ],
    { timeoutMs: ADD_TIMEOUT_MS },
  ).catch((error) => console.warn(`[game] some files in ${path} could not be saved`, error));
  if (!(await git(path, ["diff", "--cached", "--name-only"]))) return;
  // i18n-exempt: a commit's subject, in English like the project's others
  await git(path, [
    ...APP_GIT_IDENTITY,
    "commit",
    "--quiet",
    "-m",
    "chore(game): save the game's files",
  ]);
}

/** Adds lines to the folder's own ignore list, which lies in its history and not among the person's files. */
async function leaveOut(path: string, lines: readonly string[]): Promise<void> {
  const said = await git(path, ["rev-parse", "--git-path", "info/exclude"]);
  const file = isAbsolute(said) ? said : join(path, said);
  await fs.mkdir(join(file, ".."), { recursive: true });
  await fs.appendFile(file, `\n${lines.join("\n")}\n`);
}
