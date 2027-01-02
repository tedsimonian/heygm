import type { BranchLine, BranchPoint, TaskBranches } from "@shared/taskBranches";
import { branchWorkGoesInto, type WorkingBranchProject } from "@shared/workingBranch";
import type { TaskRecord } from "../storage/taskRecords";
import { defaultBranchName, isAncestor, resolveCommit } from "../workspace/changeReading";
import { git } from "../workspace/git";

/** How far back each line is read, and how many of its newest saves are drawn. */
const GAME = { read: 2000, drawn: 2 };
const COPY = { read: 500, drawn: 3 };
/** The other open copies drawn beside the one asked about: more lines than this read as noise. */
const OTHERS = 3;

type Save = { id: string; parents: string[]; at: number; subject: string };
type Line = BranchLine & { saves: Save[]; fork?: Save };

/**
 * A job's copy as Git holds it (docs/advanced-information.md, "The branch
 * drawing"): the game's line, the copy and the other open copies, each with
 * its newest saves and the save it started from. Null where this computer
 * does not hold the copy, as when another computer does the work or the
 * copy is gone.
 */
export async function readTaskBranches(
  repo: NonNullable<WorkingBranchProject> & { path: string },
  task: TaskRecord,
  active: readonly TaskRecord[],
): Promise<TaskBranches | null> {
  if (!task.branch) return null;
  const game = repo.workingBranch?.trim() || (await defaultBranchName(repo.path));
  const into = branchWorkGoesInto(task, repo);
  const others = active.filter(
    (one) =>
      one.id !== task.id &&
      one.repoId === task.repoId &&
      one.branch &&
      one.branch !== into &&
      one.workspaceState === "present" &&
      one.shape?.kind !== "review",
  );
  const under = into && into !== game ? [{ kind: "other" as const, branch: into }] : [];
  const copies: BranchLine[] = [
    { kind: "own", branch: task.branch },
    ...under,
    ...others
      .slice(under.length - OTHERS)
      .map((one) => ({ kind: "other" as const, branch: one.branch, title: one.title })),
  ];
  const [main, own, ...rest] = await Promise.all([
    gameRef(repo.path, game).then((ref) => savesOf(repo.path, ref, GAME.read)),
    ...copies.map(({ branch }) => savesOf(repo.path, `refs/heads/${branch}`, COPY.read)),
  ]);
  if (!main?.length || !own?.length) return null;
  const lines: Line[] = [
    { kind: "game", branch: game, saves: main },
    ...copies.flatMap((copy, index) => {
      const saves = index === 0 ? own : rest[index - 1];
      return saves?.length ? [{ ...copy, saves }] : [];
    }),
  ];
  return drawn(lines);
}

/** The game's line where it is newest: as `origin` has it, unless this computer's own has gone past it. */
async function gameRef(repoDir: string, name: string): Promise<string> {
  const here = `refs/heads/${name}`;
  const there = `refs/remotes/origin/${name}`;
  if (!(await resolveCommit(repoDir, there))) return here;
  return (await isAncestor(repoDir, there, here)) ? here : there;
}

/** A branch's own saves, newest first: of a save that took another line in, only its own side is followed. */
async function savesOf(repoDir: string, ref: string, most: number): Promise<Save[]> {
  const log = await git(repoDir, [
    "log",
    "--first-parent",
    `--max-count=${most}`,
    "--format=%H%x09%P%x09%ct%x09%s",
    ref,
    "--",
  ]).catch(() => "");
  return log.split("\n").flatMap((row) => {
    const read = /^([0-9a-f]{40,64})\t([0-9a-f ]*)\t(\d+)\t(.*)$/.exec(row);
    if (!read) return [];
    const [, id = "", parents = "", at, subject = ""] = read;
    return [{ id, parents: parents.split(" ").filter(Boolean), at: Number(at) * 1000, subject }];
  });
}

function drawn(lines: Line[]): TaskBranches {
  // A save stands on one line. The shortest copy takes its saves first, so a
  // copy made from another copy starts on that one's line, not on the game's.
  const holder = new Map<string, Line>();
  const [game, ...copies] = lines;
  for (const save of game?.saves ?? []) if (game) holder.set(save.id, game);
  const ahead = (line: Line) => {
    const end = line.saves.findIndex(({ id }) => holder.has(id));
    return end < 0 ? line.saves.length : end;
  };
  for (const line of copies
    .map((one) => ({ one, length: ahead(one) }))
    .sort((a, b) => a.length - b.length)
    .map(({ one }) => one)) {
    const end = ahead(line);
    const fork = line.saves[end];
    if (fork) line.fork = fork;
    line.saves = line.saves.slice(0, end);
    for (const save of line.saves) holder.set(save.id, line);
  }

  /** The other lines a save took in, such as a finished copy added to the game. */
  const tookIn = (save: Save) => save.parents.slice(1).filter((id) => holder.has(id));
  const kept = new Set<string>();
  for (const line of lines) {
    const newest = line === game ? GAME.drawn : COPY.drawn;
    for (const save of line.saves.slice(0, newest)) kept.add(save.id);
    const first = line.saves.at(-1);
    if (line !== game && first) kept.add(first.id);
    if (line.fork) kept.add(line.fork.id);
  }
  for (const save of game?.saves ?? []) if (tookIn(save).length) kept.add(save.id);
  for (const line of lines)
    for (const save of line.saves)
      if (kept.has(save.id)) for (const id of tookIn(save)) kept.add(id);

  const points = lines.flatMap((line, index): BranchPoint[] => {
    const fork = line.fork ? [line.fork.id] : [];
    if (line.saves.length === 0)
      return [
        {
          id: `empty-${index}`,
          line: index,
          subject: "",
          at: line.fork?.at ?? 0,
          from: fork,
          skipped: 0,
        },
      ];
    const places = line.saves.flatMap(({ id }, place) => (kept.has(id) ? [place] : []));
    return places.flatMap((place, nth) => {
      const save = line.saves[place];
      if (!save) return [];
      const before = places[nth + 1] ?? line.saves.length;
      const next = line.saves[before];
      return [
        {
          id: save.id,
          line: index,
          subject: save.subject,
          at: save.at,
          from: [...new Set([...(next ? [next.id] : fork), ...tookIn(save)])],
          skipped: before - place - 1,
        },
      ];
    });
  });
  return {
    lines: lines.map(({ kind, branch, title }) => ({ kind, branch, ...(title ? { title } : {}) })),
    points: newestFirst(points),
  };
}

/** Newest first, and each point above every point it grew from, whatever the clocks said. */
function newestFirst(points: BranchPoint[]): BranchPoint[] {
  const waiting = new Map<string, number>();
  for (const { from } of points) for (const id of from) waiting.set(id, (waiting.get(id) ?? 0) + 1);
  const left = new Set(points);
  const ordered: BranchPoint[] = [];
  while (left.size) {
    const next = [...left]
      .filter(({ id }) => !waiting.get(id))
      .reduce<BranchPoint | undefined>((a, b) => (a && a.at >= b.at ? a : b), undefined);
    if (!next) break;
    left.delete(next);
    ordered.push(next);
    for (const id of next.from) waiting.set(id, (waiting.get(id) ?? 1) - 1);
  }
  return ordered;
}
