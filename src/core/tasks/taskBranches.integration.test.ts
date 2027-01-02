/** A job's copy as Git holds it, read from real git (docs/advanced-information.md, "The branch drawing"). */
import { execFileSync } from "node:child_process";
import type { TaskBranches } from "@shared/taskBranches";
import { expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { TaskRecord } from "../storage/taskRecords";
import { readTaskBranches } from "./taskBranches";

function game() {
  const path = scratchDir("task-branches-");
  let clock = 1_800_000_000;
  const git = (...args: string[]) => {
    const date = `${clock} +0000`;
    return execFileSync(
      "git",
      [
        "-C",
        path,
        "-c",
        "user.name=T",
        "-c",
        "user.email=t@l",
        "-c",
        "commit.gpgsign=false",
        ...args,
      ],
      {
        encoding: "utf8",
        env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
      },
    ).trim();
  };
  const save = (...subjects: string[]) => {
    for (const subject of subjects) {
      clock += 60;
      git("commit", "-q", "--allow-empty", "-m", subject);
    }
  };
  git("init", "-q", "-b", "main");
  return { path, git, save };
}

const task = (id: string, fields: Partial<TaskRecord> = {}) =>
  ({
    id,
    title: `The ${id} job`,
    branch: `heygm/${id}`,
    repoId: "game",
    workspaceState: "present",
    ...fields,
  }) as TaskRecord;

/** Each point as its line, its words and the words of what it grew from. */
const read = (answer: TaskBranches | null) => {
  const words = new Map(answer?.points.map((point) => [point.id, point.subject]));
  return answer?.points.map(({ line, subject, from, skipped }) => [
    answer.lines[line]?.branch,
    subject,
    from.map((id) => words.get(id)),
    skipped,
  ]);
};

it("shows the save each copy started from, and the saves since", async () => {
  const { path, git, save } = game();
  save("First version", "Add a boat");
  git("checkout", "-q", "-b", "heygm/own");
  save("Draw the lamp");
  git("checkout", "-q", "main");
  save("Add a sound", "Add a menu");
  git("branch", "heygm/fresh");
  const own = task("own");

  const answer = await readTaskBranches({ path }, own, [own, task("fresh")]);

  expect(answer?.lines).toEqual([
    { kind: "game", branch: "main" },
    { kind: "own", branch: "heygm/own" },
    { kind: "other", branch: "heygm/fresh", title: "The fresh job" },
  ]);
  expect(read(answer)).toEqual([
    ["heygm/fresh", "", ["Add a menu"], 0],
    ["main", "Add a menu", ["Add a sound"], 0],
    ["main", "Add a sound", ["Add a boat"], 0],
    ["heygm/own", "Draw the lamp", ["Add a boat"], 0],
    ["main", "Add a boat", [], 1],
  ]);
});

it("starts a copy made from another copy on that copy's line", async () => {
  const { path, git, save } = game();
  save("First version");
  git("checkout", "-q", "-b", "heygm/under");
  save("Draw the lamp");
  git("checkout", "-q", "-b", "heygm/own");
  save("Light the lamp");
  const own = task("own", { shape: { into: "heygm/under" } } as Partial<TaskRecord>);

  expect(read(await readTaskBranches({ path }, own, [own, task("under")]))).toEqual([
    ["heygm/own", "Light the lamp", ["Draw the lamp"], 0],
    ["heygm/under", "Draw the lamp", ["First version"], 0],
    ["main", "First version", [], 0],
  ]);
});

it("counts the saves it leaves out, and joins a copy that was added to the game", async () => {
  const { path, git, save } = game();
  save("First version");
  git("checkout", "-q", "-b", "heygm/own");
  save("1", "2", "3", "4", "5", "6");
  git("checkout", "-q", "main");
  git("merge", "-q", "--no-ff", "-m", "Add the lamp", "heygm/own");
  save("Add a sound", "Add a menu", "Add a map");

  expect(read(await readTaskBranches({ path }, task("own"), []))).toEqual([
    ["main", "Add a map", ["Add a menu"], 0],
    ["main", "Add a menu", ["Add the lamp"], 1],
    ["main", "Add the lamp", ["First version", "6"], 0],
    ["heygm/own", "6", ["5"], 0],
    ["heygm/own", "5", ["4"], 0],
    ["heygm/own", "4", ["1"], 2],
    ["heygm/own", "1", ["First version"], 0],
    ["main", "First version", [], 0],
  ]);
});

it("answers nothing where this computer does not hold the copy", async () => {
  const { path, save } = game();
  save("First version");
  expect(await readTaskBranches({ path }, task("gone"), [])).toBeNull();
  expect(await readTaskBranches({ path: `${path}-none` }, task("gone"), [])).toBeNull();
});
