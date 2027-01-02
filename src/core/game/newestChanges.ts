import { access } from "node:fs/promises";
import type { TaskRecord } from "../storage/taskRecords";
import { defaultBranchName } from "../workspace/changeReading";
import { git } from "../workspace/git";

/**
 * What changed in a game and where, for the brief of the next job
 * (docs/game-notebook.md, "What changed and where"). Git already knows the
 * files and the parts of each change, so the app reads them itself: a helper
 * that finds them by searching pays for the search and then carries its
 * answers through every later request.
 *
 * It stays short on purpose. A few lines cost less than one search; a whole
 * history would cost more than it saves.
 */

const CHANGES = 3;
const FILES = 4;
const PARTS = 4;
const NEIGHBOURS = 3;
/** A longer name is cut with an ellipsis: the brief points at a place, and git holds the whole. */
const SUBJECT_MAX = 80;
const PART_MAX = 40;
/** A file the app keeps for itself is no place a helper looks for the game. */
const GAME_FILES = ["--", ".", ":(exclude).heygm"];

const NAMED = [
  /^\s*\(?(?:(?:export|default|async|public|private|protected|static|override|virtual|pub|local)\s+)*(?:function|class|func|def|fn|void|struct|interface)\b\s*\*?\s*([\w$]+)/,
  /^\s*(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^()]*\)\s*=>|[\w$]+\s*=>)/,
];
/** The second half of a head written over several lines, or a brace on its own line: still the head. */
const HEAD_GOES_ON = /^\s*(?:\{|\)[^;]*[{:])\s*$/;

export type GameChange = {
  subject: string;
  files: { path: string; parts: string[] }[];
  more: number;
};

/** Work in the same game now: who, and the files it has changed so far. */
export type GameNeighbour = { key: string; title: string; files: string[]; more: number };

/** The newest changes of the game as its default branch has them, newest first. */
export async function newestGameChanges(repoDir: string): Promise<GameChange[]> {
  const branch = `refs/heads/${await defaultBranchName(repoDir)}`;
  const log = await git(repoDir, [
    "log",
    `--max-count=${CHANGES}`,
    "--no-merges",
    "--name-only",
    "--format=%x00%H%x09%s",
    "-z",
    branch,
    ...GAME_FILES,
  ]);
  return Promise.all(readLog(log).map((commit) => changeOf(repoDir, commit)));
}

type Commit = { sha: string; subject: string; paths: string[] };

/** `-z` ends each name with a NUL, and the format opens each commit with one. */
function readLog(log: string): Commit[] {
  const commits: Commit[] = [];
  for (const part of log.split("\0")) {
    const text = part.trim();
    const head = /^([0-9a-f]{40,64})\t(.*)$/.exec(text);
    if (head) commits.push({ sha: head[1] ?? "", subject: head[2] ?? "", paths: [] });
    else if (text) commits.at(-1)?.paths.push(text);
  }
  return commits;
}

async function changeOf(repoDir: string, { sha, subject, paths }: Commit): Promise<GameChange> {
  const files = await filesOf(repoDir, ["show", "--format=", sha], sha, paths);
  return { subject: short(subject, SUBJECT_MAX), files, more: paths.length - files.length };
}

/** What one job's whole work brought into the game, from the version before it to the one with it. */
export async function landedChange(
  repoDir: string,
  from: string,
  to: string,
): Promise<Pick<GameChange, "files" | "more"> & { paths: string[] }> {
  const names = await git(repoDir, ["diff", "--name-only", "-z", from, to, ...GAME_FILES]);
  const paths = names.split("\0").filter(Boolean);
  const files = await filesOf(repoDir, ["diff", from, to], to, paths);
  return { files, more: paths.length - files.length, paths };
}

function filesOf(
  repoDir: string,
  read: readonly string[],
  version: string,
  paths: readonly string[],
) {
  return Promise.all(
    paths
      .slice(0, FILES)
      .map(async (path) => ({ path, parts: await partsOf(repoDir, read, version, path) })),
  );
}

/** The functions and classes a change touched in one file, or the line outside them; none for a new file or a picture. */
async function partsOf(
  repoDir: string,
  read: readonly string[],
  version: string,
  path: string,
): Promise<string[]> {
  const [verb = "", ...versions] = read;
  const patch = await git(repoDir, [
    verb,
    "--unified=0",
    "--no-color",
    "--no-ext-diff",
    ...versions,
    "--",
    path,
  ]).catch(() => "");
  const places = [...patch.matchAll(/^@@ -(\d+)\S* \+(\d+)\S* @@/gm)]
    .filter(([, was]) => was !== "0")
    .map(([, , now]) => Number(now));
  if (places.length === 0) return [];
  const whole = git(repoDir, ["show", `${version}:${path}`], { trim: false });
  const lines = (await whole.catch(() => "")).split("\n");
  const names = new Set<string>();
  for (const line of places) {
    const name = holderOf(lines, line);
    // Every shader has a `main`, so its name says no place; a line does.
    // i18n-exempt: a helper's brief, served to a model
    names.add(name && name !== "main" ? short(name, PART_MAX) : `near line ${line}`);
    if (names.size === PARTS) break;
  }
  return [...names];
}

/**
 * The function or class that holds a line, read from how far each line is set
 * in. Git's own rule takes the last head above the line even when that function
 * has already ended, and a wrong name sends a helper to the wrong place.
 */
function holderOf(lines: readonly string[], line: number): string | undefined {
  let inner = Number.POSITIVE_INFINITY;
  for (let at = line - 1; at >= 0 && inner > 0; at--) {
    const text = lines[at] ?? "";
    const depth = text.search(/\S/);
    if (depth < 0 || depth >= inner || HEAD_GOES_ON.test(text)) continue;
    const name = NAMED.map((head) => head.exec(text)?.[1]).find(Boolean);
    if (name) return name;
    inner = depth;
  }
  return undefined;
}

/** The other jobs at work in this game now, with the files each has changed so far. */
export async function gameNeighbours(
  repoDir: string,
  taskId: string,
  active: readonly TaskRecord[],
): Promise<GameNeighbour[]> {
  const repoId = active.find((task) => task.id === taskId)?.repoId;
  const others = active.filter(
    (task) =>
      task.id !== taskId &&
      task.repoId === repoId &&
      task.branch &&
      task.workspaceState === "present" &&
      task.shape?.kind !== "review",
  );
  return Promise.all(
    others.slice(-NEIGHBOURS).map(async (task) => {
      const paths = (await changedFiles(repoDir, task.worktreeDir)).filter(
        (path) => !path.startsWith(".heygm/"),
      );
      return {
        key: task.key || task.id,
        title: short(task.title, SUBJECT_MAX),
        files: paths.slice(0, FILES),
        more: Math.max(0, paths.length - FILES),
      };
    }),
  );
}

/** Every file a task's working copy changed since it left the project's own branch, committed or not. */
export async function changedFiles(
  repoDir: string,
  copy: string | null | undefined,
): Promise<string[]> {
  if (!copy || copy === repoDir) return [];
  try {
    await access(copy);
    const main = await git(repoDir, ["rev-parse", "HEAD"]);
    const base = await git(copy, ["merge-base", "HEAD", main]);
    const listed = await Promise.all([
      git(copy, ["diff", "--name-only", "-z", base], { trim: false }),
      git(copy, ["ls-files", "--others", "--exclude-standard", "-z"], { trim: false }),
    ]);
    return listed.flatMap((names) => names.split("\0").filter(Boolean));
  } catch {
    return [];
  }
}

// i18n-exempt: a helper's brief, served to a model
const more = (count: number) => (count > 0 ? ` and ${count} more` : "");

/** The files of a change with the parts it touched, such as `index.html (emitDust)`. */
export function whereWords({ files, more: rest }: Pick<GameChange, "files" | "more">): string {
  const where = files.map(({ path, parts }) =>
    parts.length ? `${path} (${parts.join(", ")})` : path,
  );
  return `${where.join(", ")}${more(rest)}`;
}

/** The brief's lines, or undefined when the game has no change and nobody else is at work. */
export function renderGameChanges(
  changes: readonly GameChange[],
  neighbours: readonly GameNeighbour[],
): string | undefined {
  const lines: string[] = [];
  if (changes.length)
    lines.push(
      // i18n-exempt: a helper's brief, served to a model
      "What changed in the game last, newest first, read from git. Start there instead of searching:",
      ...changes.map((change) => `- ${change.subject}: ${whereWords(change)}`),
    );
  if (neighbours.length)
    lines.push(
      // i18n-exempt: a helper's brief, served to a model
      "Also at work in this game now. Keep your edits small in a file you share:",
      ...neighbours.map(
        ({ key, title, files, more: rest }) =>
          // i18n-exempt: a helper's brief, served to a model
          `- ${key} "${title}"${files.length ? `: ${files.join(", ")}${more(rest)}` : ", no file changed yet"}`,
      ),
    );
  return lines.length ? lines.join("\n") : undefined;
}

function short(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}
