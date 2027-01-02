import { assignedToGm } from "@shared/routingPolicy";
import type { TaskRecord } from "../storage/taskRecords";
import type { TaskService } from "./taskService";

/**
 * How the GM closes a task assigned to it (docs/task-graph.md, "A
 * task assigned to the GM"), said once for every place that serves
 * it: the hand-off wake and answer, the context row, DoneClose's refusal and
 * the settled wake's after-merge words.
 */
// i18n-exempt: served to the GM's model, never shown to a person
export const GM_TASK_CLOSE_WORDS =
  "Do it with your own tools, then close it with settle_task done, why finished, with evidence of what you changed and what shows it, and a closing sentence naming it; drop it with update_task drop and a reason when other work covers it.";

/**
 * Whether a task assigned to the GM is still its to do. Such a task
 * stays open until it closes, whether or not a start handed it over
 * (`TaskStarts.handToGm`).
 */
export function liveGmTask(record: TaskRecord): boolean {
  return assignedToGm(record) && record.kind === "work" && record.status === "open";
}

/**
 * Every live task assigned to the GM, oldest first: its context and
 * Heartbeat's standing list read them.
 */
export function liveGmTasks(tasks: TaskService): TaskRecord[] {
  return tasks
    .listOpen()
    .filter(liveGmTask)
    .sort((a, b) => a.createdAt - b.createdAt);
}
