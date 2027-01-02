import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import { seedTask } from "../../../src/core/tasks/seedTask";
import { TaskService } from "../../../src/core/tasks/taskService";
import type { HomeRead } from "../browserFreshHome";

/**
 * The card-list-room test's story: the decisions waiting on the stage, the
 * helpers' cards put aside, and the GM's own card put aside about
 * a task, which its row names by that task's project before GM.
 */
type Input = { waiting: string[]; aside: string[]; gm: string };

const waitingId = (index: number) => `room-waiting-${index + 1}`;

/** Each waiting card's thread, read when the stage under the list shows or prepares it. */
export const asked: HomeRead[] = Array.from({ length: 12 }, (_, index) => [
  "gm:cards:thread",
  [waitingId(index)],
]);

export default function seed(userDataDir: string, { waiting, aside, gm }: Input): void {
  if (waiting.length !== asked.length)
    throw new Error(`The seed stacks exactly ${asked.length} waiting cards`);
  const db = openDatabase(userDataDir);
  try {
    const tasks = new TaskService({ db, strict: true });
    const cards = new CardStore(db);
    const decision = [
      { id: "yes", label: "Approve", default: true },
      { id: "no", label: "Not now" },
    ];
    for (const [index, title] of waiting.entries()) {
      const task = seedTask(tasks, {
        id: `room-task-${index + 1}`,
        title: `Work behind card ${index + 1}`,
        status: "idle",
      });
      cards.upsert({
        id: waitingId(index),
        author: "helper",
        meta: "helper",
        taskId: task.id,
        priority: 20,
        title,
        body: `<p>${title}.</p>`,
        actions: decision,
        status: "ready",
        createdAt: 10_000 + index,
      });
    }
    for (const [index, title] of aside.entries()) {
      const task = seedTask(tasks, {
        id: `room-aside-task-${index + 1}`,
        title: `Work behind aside ${index + 1}`,
        status: "idle",
      });
      cards.upsert({
        id: `room-aside-${index + 1}`,
        author: "helper",
        meta: "helper",
        taskId: task.id,
        priority: 20,
        title,
        body: `<p>${title}.</p>`,
        actions: decision,
        status: "ready",
        minimized: true,
        createdAt: 5_000 + index,
      });
    }
    const about = seedTask(tasks, {
      id: "room-gm-task",
      title: "Work behind the font",
      status: "idle",
    });
    cards.upsert({
      id: "room-gm",
      author: "gm",
      meta: "gm",
      taskId: about.id,
      priority: 20,
      title: gm,
      body: `<p>${gm}?</p>`,
      actions: decision,
      status: "ready",
      minimized: true,
      createdAt: 4_000,
    });
  } finally {
    db.close();
  }
}
