import type { TaskRecord } from "../storage/taskRecords";
import type { SettleServiceHost } from "./settleHost";

/**
 * Finished work that waited outside the project (docs/task-record.md, "Work
 * that is not in the game") is in it once another task's merge brought it:
 * by its content, or because that task was asked to bring this very work.
 */
export async function joinWaitingWork(
  host: Pick<SettleServiceHost, "tasks" | "workspace">,
  merged: TaskRecord,
): Promise<void> {
  if (!merged.repoId || !merged.repoDir) return;
  const { tasks, workspace } = host;
  const waiting = tasks.listNotJoined(merged.repoId).filter(({ id }) => id !== merged.id);
  if (waiting.length === 0) return;
  const askedAbout = new Set([
    ...tasks.capture.asksFor(merged.id).map((ask) => ask.hintTaskId),
    ...tasks.capture.handedOver(merged.id),
  ]);
  for (const task of waiting) {
    const copy = {
      cwd: "",
      repoDir: merged.repoDir,
      branch: task.branch ?? "",
      taskId: task.id,
    };
    if (await workspace.savedWorkIsIn(copy, askedAbout.has(task.id)))
      tasks.joinedBy(task.id, merged);
  }
}
