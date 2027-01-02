import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { openDatabase } from "../../../src/core/storage/db";
import { seedTask } from "../../../src/core/tasks/seedTask";
import { TaskService } from "../../../src/core/tasks/taskService";
import type { HomeRead } from "../browserFreshHome";

type Input = { studio: number };

const MOST = 96;

const studioId = (index: number) => `packed-studio-${index}`;

/** Each helper's task record, read when the pointer opens its summary. */
export const asked: HomeRead[] = Array.from({ length: MOST }, (_, i) => [
  "gm:tasks:detail",
  [studioId(i)],
]);

export default function seed(userDataDir: string, { studio }: Input): void {
  if (studio > MOST) throw new Error(`The studio-packed-hover home reads at most ${MOST} studio`);
  const db = openDatabase(userDataDir);
  try {
    const tasks = new TaskService({ db, strict: true });
    for (let i = 0; i < studio; i++) {
      // A real idle task has a workspace, or boot starts it again.
      const worktreeDir = join(userDataDir, "studio", String(i));
      mkdirSync(worktreeDir, { recursive: true });
      seedTask(tasks, {
        id: studioId(i),
        title: `Packed studio ${i}`,
        status: "idle",
        worktreeDir,
        outcome: "Fixture studio is waiting for the user.",
        createdAt: Date.now() + i,
      });
    }
  } finally {
    db.close();
  }
}
