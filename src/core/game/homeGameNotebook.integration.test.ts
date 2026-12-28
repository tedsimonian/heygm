import { execFileSync } from "node:child_process";
import { join } from "node:path";
import type { RepoView } from "@shared/repos";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { type AppDatabase, openDatabase } from "../storage/db";
import type { TaskRecord } from "../storage/taskRecords";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import type { GameNotebook } from "./gameNotebook";
import { homeGameNotebook } from "./homeGameNotebook";

const GAME = "game";
const JOB = "sword";
let db: AppDatabase;
let tasks: TaskService;
let notebook: GameNotebook;

beforeEach(async () => {
  db = openDatabase(scratchDir("heygm-home-notebook-db-"));
  const game = scratchDir("heygm-home-notebook-");
  execFileSync("git", ["init", "-q", game]);
  const repo = { id: GAME, name: "Moth", path: game, kind: "project", setupKind: "init" };
  tasks = new TaskService({ db, strict: true });
  notebook = homeGameNotebook({
    db,
    tasks,
    repos: { get: (id) => (id === GAME ? (repo as RepoView) : undefined) },
    tell: () => {},
    now: () => Date.UTC(2026, 11, 28),
  });
  seedTask(tasks, {
    id: JOB,
    title: "Make the sword stronger",
    status: "idle",
    repoId: GAME,
    repoDir: game,
    worktreeDir: join(scratchDir("heygm-home-notebook-copy-"), JOB),
    branch: "fm/sword",
  });
  await notebook.answer(
    { repoId: GAME, taskId: JOB },
    {
      action: "write",
      area: "combat",
      revision: 0,
      facts: [{ id: "sword-damage", says: "The sword does 14 damage.", from: "helper" }],
    },
  );
});
afterEach(() => db.close());

/** What the game's notebook says once everything the record set off has settled. */
async function pages(): Promise<string[]> {
  await notebook.settle();
  return (await notebook.open(GAME)).flatMap(({ page }) => page?.facts.map((f) => f.says) ?? []);
}

describe("a job's words in this home's record", () => {
  it("stay out of the game while the job is open, and after it is discarded", async () => {
    expect(await pages()).toEqual([]);
    tasks.close(JOB, { status: "dropped", reason: "discarded", actor: "captain" });
    expect(await pages()).toEqual([]);
  });

  it("reach the game when the job lands", async () => {
    tasks.close(JOB, {
      status: "done",
      reason: "merged",
      actor: "host",
      delivery: { landedMode: "merge" },
    });
    await expect.poll(pages).toEqual(["The sword does 14 damage."]);
  });

  it("stay out while finished work waits outside the game, and come with it when it joins", async () => {
    tasks.close(JOB, {
      status: "done",
      reason: "finished",
      actor: "captain",
      delivery: { unjoined: "waiting" },
    });
    expect(await pages()).toEqual([]);
    tasks.leaveOut(JOB);
    expect(await pages()).toEqual([]);
    tasks.joinedBy(JOB, tasks.get(JOB) as TaskRecord);
    await expect.poll(pages).toEqual(["The sword does 14 damage."]);
  });
});
