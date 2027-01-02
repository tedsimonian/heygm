/** What a helper hears when another job lands, from this home's own record and real git (docs/game-notebook.md). */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { RepoView } from "@shared/repos";
import { expect, it } from "vitest";
import { addProject } from "../../../tests/helpers/changeRecordFixtures";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { openDatabase } from "../storage/db";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import type { GameNotebookChangedFacts } from "./gameNotebookWakes";
import { homeGameNotebook } from "./homeGameNotebook";

const GAME = "game";

it("hears where a landed job changed its file, from the record as the close leaves it", async () => {
  const game = scratchDir("heygm-home-landed-");
  const copies = scratchDir("heygm-home-landed-copies-");
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", game, "-c", "user.name=T", "-c", "user.email=t@l", ...args], {
      encoding: "utf8",
    }).trim();
  const write = (dir: string, damage: number) =>
    writeFileSync(join(dir, "sword.js"), `function swing() {\n  return ${damage};\n}\n`);
  git("init", "-q", "-b", "main");
  mkdirSync(join(game, "game"));
  writeFileSync(join(game, "game/vision.md"), "A moth with a sword.");
  write(game, 10);
  git("add", "-A");
  git("commit", "-q", "-m", "Build the sword");
  const from = git("rev-parse", "HEAD");

  const db = openDatabase(scratchDir("heygm-home-landed-db-"));
  const tasks = new TaskService({ db, strict: true });
  // As in the app: a job of a project keeps its merge on its change, not on its delivery.
  addProject(db, GAME, "git");
  const told: { taskId: string; facts: GameNotebookChangedFacts }[] = [];
  const notebook = homeGameNotebook({
    db,
    tasks,
    repos: {
      get: (id) =>
        id === GAME
          ? ({ id: GAME, name: "Moth", path: game, kind: "project" } as RepoView)
          : undefined,
    },
    tell: (taskId, facts) => told.push({ taskId, facts }),
    now: () => Date.UTC(2026, 11, 28),
  });
  await notebook.look([GAME]);
  for (const [id, damage] of [
    ["sword", 14],
    ["sound", 11],
  ] as const) {
    const worktreeDir = join(copies, id);
    git("worktree", "add", "-q", "-b", `heygm/${id}`, worktreeDir);
    write(worktreeDir, damage);
    seedTask(tasks, {
      id,
      title: id,
      status: "active",
      activity: "running",
      repoId: GAME,
      repoDir: game,
      worktreeDir,
      branch: `heygm/${id}`,
    });
  }
  await notebook.answer(
    { repoId: GAME, taskId: "sword" },
    {
      action: "write",
      area: "combat",
      revision: 0,
      files: ["sword.js"],
      facts: [{ id: "sword-damage", says: "The sword does 14 damage.", from: "helper" }],
    },
  );
  write(game, 14);
  git("commit", "-q", "-a", "-m", "Make the sword stronger");

  tasks.close("sword", {
    status: "done",
    reason: "landed",
    actor: "host",
    delivery: {
      landedMode: "fast-forward",
      landedFrom: from,
      mergedSha: git("rev-parse", "HEAD"),
    },
  });

  expect(tasks.get("sword")?.delivery?.mergedSha).toBeUndefined();
  await expect.poll(() => told.length).toBe(1);
  expect(told[0]).toMatchObject({
    taskId: "sound",
    facts: { area: "combat", where: "sword.js (swing)" },
  });
  db.close();
});
