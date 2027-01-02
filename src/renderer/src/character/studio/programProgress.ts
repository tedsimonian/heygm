import type { TaskView } from "@shared/tasks";

/** How far a program has got, for its summary. */
export type ProgramProgress = {
  finished: number;
  /** Its running parts, each named in the summary, in the order they were filed. */
  running: TaskView[];
  waiting: number;
};

/** A program's parts by state. A review is its builder's own, never a part, and a dropped part counts in none. */
export function programProgress(tasks: readonly TaskView[], programId: string): ProgramProgress {
  const progress: ProgramProgress = { finished: 0, running: [], waiting: 0 };
  const parts = tasks
    .filter((task) => task.parentId === programId && task.kind === "work" && !task.reviewOf)
    .sort((a, b) => a.createdAt - b.createdAt || a.key.localeCompare(b.key));
  for (const part of parts) {
    if (part.status === "done") progress.finished++;
    else if (part.status === "active") progress.running.push(part);
    else if (part.status === "open") progress.waiting++;
  }
  return progress;
}
