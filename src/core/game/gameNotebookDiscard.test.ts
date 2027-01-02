import { join } from "node:path";
import type { RepoView } from "@shared/repos";
import { expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { openDatabase } from "../storage/db";
import { GameNotebook } from "./gameNotebook";
import { GameNotebookReads } from "./gameNotebookReads";
import type { WaitingPage } from "./gameNotebookWaiting";

/** The fault itself: a helper's line stayed in the real game after its job was discarded. */
it("leaves the game's own notebook as it was when a job in its own copy is discarded", async () => {
  const db = openDatabase(scratchDir("heygm-notebook-discard-db-"));
  const game = scratchDir("heygm-notebook-discard-");
  const repo = { id: "game", name: "Moth", path: game, kind: "project" };
  const job = { id: "sword", key: "MOTH-1", worktreeDir: join(scratchDir("heygm-copy-"), "sword") };
  const kept = new Map<string, { projectId: string; area: string; page: WaitingPage }>();
  const notebook = new GameNotebook({
    repos: { get: () => repo as RepoView },
    reads: new GameNotebookReads(db),
    waiting: {
      save: (projectId, taskId, area, page) => void kept.set(taskId, { projectId, area, page }),
      of: (taskId) => [kept.get(taskId)].flatMap((row) => row ?? []),
      tasks: () => [...kept.keys()],
      end: (taskId) => void kept.delete(taskId),
    },
    inGame: () => false,
    landed: () => undefined,
    atWork: () => [job],
    tell: () => {},
    now: () => Date.UTC(2026, 11, 28),
  });
  await notebook.answer(
    { repoId: "game", taskId: job.id },
    {
      action: "write",
      area: "combat",
      revision: 0,
      facts: [{ id: "sword-damage", says: "The sword does 14 damage.", from: "helper" }],
    },
  );
  expect(await notebook.open("game")).toEqual([]);
  expect(kept.size).toBe(1);
  db.close();
});
