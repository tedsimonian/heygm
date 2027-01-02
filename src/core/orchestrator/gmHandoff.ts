import * as m from "@shared/i18n/messages.generated";
import type { TASK_CARD_VIA } from "@shared/provenance";
import { seatWords } from "../axi/appToolWords";
import type { TaskRecord } from "../storage/taskRecords";
import { GM_TASK_CLOSE_WORDS } from "../tasks/gmTasks";
import type { StudioCore } from "./studioCore";

/**
 * Hands a task assigned to the GM to it (docs/task-graph.md, "A task
 * assigned to the GM"), for every start path: the task stays open
 * with no session, and a start the GM did not make itself wakes it
 * with the task's key, goal and how to close it. The answer is for whoever
 * started it: the GM's tools read English, the person the catalog.
 */
export function handToGm(
  core: StudioCore,
  record: TaskRecord,
  start: { by: "person" | "gm" | "host"; from?: typeof TASK_CARD_VIA; panel?: string },
  handle = `${record.key || record.id} "${record.title}"`,
): string {
  const { by, from, panel } = start;
  if (!core.options.tasks.starts.handToGm(record.id, by, from, panel))
    return by === "gm"
      ? // i18n-exempt: served to the GM's start tools
        `${handle} was handed to you already. ${seatWords(GM_TASK_CLOSE_WORDS)}`
      : m.taskStartWithGm({ task: handle });
  if (by !== "gm")
    core.hooks().notifyOp(
      {
        facts: {
          kind: "gm-task-handed",
          task: { id: record.id, key: record.key || record.id, title: record.title },
          goal: record.goal ?? "",
          by,
        },
      },
      "agent",
      record.id,
    );
  core.facts.broadcastStudioCounts();
  core.intake.graphChanged();
  return by === "gm"
    ? // i18n-exempt: served to the GM's start tools
      `${handle} is assigned to you, so it is yours now and no helper starts on it. ${seatWords(GM_TASK_CLOSE_WORDS)}`
    : m.taskHandedToGm({ task: handle });
}
