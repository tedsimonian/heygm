import type { AfterMergeStep, GmStepRow } from "@shared/afterMerge";
import { said, saidLine } from "@shared/i18n/said";
import { shortTaskTitle } from "@shared/taskTitle";
import type { TaskService } from "./taskService";
import { keyOrId, type TaskWriter } from "./taskWriter";

/** A merged story's gm step with the id its row takes. */
export type GmStepSource = {
  id: string;
  index: number;
  revision: number;
  step: AfterMergeStep;
};

/**
 * Files each gm step of a merged story once, as a task assigned to
 * the GM (`WorkShape.doer`; part 1 of a plan, the person's
 * "Keep it listed for the GM, and on Heartbeat's list", and their
 * "build it" on its first version: such a task is assigned to the
 * GM, its waits are links, and starting it asks the GM to do it;
 * docs/task-graph.md, "After-merge steps"). It runs inside a merged or
 * landed close's transaction, beside the required actions, so no merge path
 * hands a step over without its task. The task is when-ready, with a
 * `blocks` link from each task the step's `blockedBy` names. One with
 * nothing open to wait for is handed to the GM at once, with no
 * wake; the ready sweep hands the rest when what they wait for closes. It
 * stays listed in the GM's context and on the standing list until
 * the GM closes it with settle_task done or drops it with a reason.
 * Its id comes from the story's change, revision and the step's place, so a
 * restart, a second activation or a step the GM already closed
 * files nothing again. No host code judges whether the step is done.
 */
export function fileGmSteps(
  writer: TaskWriter,
  tasks: TaskService,
  sourceId: string,
  steps: readonly GmStepSource[],
): void {
  if (steps.length === 0) return;
  const source = writer.mustGet(sourceId);
  const at = writer.now();
  const change = `"${source.title}" (${keyOrId(source)})`;
  for (const { id, index, revision, step } of steps) {
    if (tasks.get(id)) continue;
    const title = (step.title ?? "").trim();
    const goal = (step.goal ?? "").trim();
    const why = step.why?.trim();
    tasks.create({
      id,
      kind: "work",
      title: shortTaskTitle(title),
      goal,
      prompt: "",
      repoId: null,
      projectId: source.projectId,
      // The app filed it, so the person did not ask for its result (an earlier task change 2).
      shape: { kind: "unclear", kind_source: "none", internal_step: true, doer: "gm" },
      startPolicy: "when-ready",
      actor: "host",
      createdAt: at,
    });
    const mark: GmStepRow = {
      origin: sourceId,
      revision,
      index,
      title,
      goal,
      ...(why ? { why } : {}),
    };
    writer.writeDeliveryRecords(id, { gmStep: mark });
    // Related, as a required action is, never the discovered-from link a
    // helper step takes: that link keeps the person's message the origin
    // served underway (`AskThreads.workAfter`), and the GM's own
    // chore must not hold it.
    tasks.graph.insertLink(sourceId, id, "related", "host", at);
    let waits = false;
    for (const ref of step.blockedBy ?? []) {
      const blocker = tasks.resolve(ref);
      if (!blocker || blocker.id === id) continue;
      tasks.graph.insertLink(blocker.id, id, "blocks", "host", at);
      if (blocker.status !== "done") waits = true;
    }
    const line = saidLine(
      why ? said("feedGmStepFiledWhy", { change, why }) : said("feedGmStepFiled", { change }),
    );
    writer.addEvent({
      taskId: id,
      at,
      actor: "host",
      kind: "note",
      text: line.text,
      data: {
        said: line.said,
        ...(why ? { why } : {}),
        originId: sourceId,
        afterMerge: true,
        gmStep: true,
      },
      ref: sourceId,
      feed: false,
    });
    // A step with nothing open to wait for is handed over here, in the
    // close's transaction, with no wake: the settled wake or the
    // GM's own settle_task result already names it and how it closes, so
    // a ready-sweep wake would be a second word and, after settle_task, a
    // turn the person chose not to add ("No extra GM turns").
    if (!waits) tasks.starts.handToGm(id, "host");
  }
}
