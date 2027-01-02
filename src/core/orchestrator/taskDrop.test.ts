/**
 * The one drop (a plan, piece 4; the person's pick "Also fold the
 * three into one drop, as a fourth piece after the close"): Discard and the
 * person's Drop task, on started and never-started work, end a task by
 * one set of rules. Each case drives a real StudioSupervisor through the studio
 * harness (tests/helpers/studioHarness.ts) and reads the record it leaves.
 */

import { dropReviewKeys } from "@shared/recordDrop";
import { describe, expect, it, vi } from "vitest";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { discardedText } from "./settleWords";

fakeStudioTimersEachTest();

async function idleTask(harness: ReturnType<typeof setup>, helper: ReturnType<typeof fakeHelper>) {
  const { taskId } = await harness.supervisor.intake.commission({
    title: "Sketch the reef",
    intent: intentOf("sketch it"),
  });
  await tick();
  helper.finishPrompt();
  await tick();
  return taskId;
}

describe("the one drop", () => {
  it("keeps a copy whose work cannot be saved on Discard, says so, and removes it on the next drop", async () => {
    const helper = fakeHelper();
    const harness = setup(helper);
    const { supervisor, tasks, workspace } = harness;
    const taskId = await idleTask(harness, helper);
    vi.mocked(workspace.retireTaskWorktree).mockResolvedValueOnce({
      outcome: "kept",
      reason: "the working copy could not be read",
    });

    expect(await supervisor.settling.settle.settleTask(taskId, "discard")).toBe(discardedText());
    await tick();
    // Before the fold, a discard removed a copy it could not save; Drop task
    // kept it. The one drop keeps it, so no work is lost.
    expect(tasks.get(taskId)).toMatchObject({
      status: "dropped",
      closedReason: "discarded",
      workspaceState: "present",
    });
    expect(workspace.removeTaskWorktree).not.toHaveBeenCalled();
    expect(tasks.timeline(taskId).at(-1)).toMatchObject({
      kind: "note",
      text: "working copy kept - its work could not be saved first; discard to remove it",
    });

    expect(await supervisor.settling.settle.settleTask(taskId, "discard")).toBe(discardedText());
    await tick();
    expect(workspace.removeTaskWorktree).toHaveBeenCalledWith(expect.objectContaining({ taskId }));
    expect(tasks.get(taskId)).toMatchObject({ status: "dropped", workspaceState: "removed" });
  });

  it("closes the task's own open pull request before the person's Drop task on started work closes it", async () => {
    const helper = fakeHelper();
    const statusAtPullClose: (string | undefined)[] = [];
    let harness: ReturnType<typeof setup> | undefined;
    const closePullRequest = vi.fn(async (id: string) => {
      statusAtPullClose.push(harness?.tasks.get(id)?.status);
      return { ok: true, text: "Closed PR #9 on GitHub." };
    });
    harness = setup(helper, { closePullRequest });
    const { supervisor, tasks } = harness;
    const taskId = await idleTask(harness, helper);
    vi.spyOn(supervisor.facts, "taskDelivery").mockReturnValue("direct-pr");

    expect(supervisor.hostOps.runTaskOp(taskId, "stop-task")).toBeUndefined();
    await vi.waitFor(() => expect(tasks.get(taskId)?.status).toBe("dropped"));
    expect(closePullRequest).toHaveBeenCalledWith(taskId);
    expect(statusAtPullClose).toEqual(["active"]);
    expect(
      tasks
        .timeline(taskId)
        .find((event) => event.kind === "status" && event.data?.status === "dropped"),
    ).toMatchObject({
      actor: "person",
      data: { via: "task-card", reason: "cancelled" },
    });
  });

  it("holds the GM's own drop on open parts, and keeps them planned on the person's", async () => {
    const helper = fakeHelper();
    const harness = setup(helper);
    const { supervisor, tasks } = harness;
    const parentId = await idleTask(harness, helper);
    const part = supervisor.intake.plan({
      title: "Mark the bar",
      intent: intentOf("mark it"),
      parent: parentId,
    });

    const held = await supervisor.settling.settle.settleTask(parentId, "discard");
    expect(held).toContain(part.key);
    expect(tasks.get(parentId)?.status).toBe("active");

    const outcome = await supervisor.settling.settle.reportCardSettle(parentId, "discard");
    expect(outcome).toMatchObject({ ok: true, text: discardedText() });
    expect(tasks.get(parentId)).toMatchObject({ status: "dropped", closedReason: "discarded" });
    expect(tasks.get(part.id)?.status).toBe("open");
  });

  it("drops never-started work with an open part from the record, which stays planned, and refuses a changed review", async () => {
    const helper = fakeHelper();
    const { supervisor, tasks } = setup(helper);
    const parent = supervisor.intake.plan({ title: "Chart the coast", intent: intentOf("all") });
    const part = supervisor.intake.plan({
      title: "Sound the channel",
      intent: intentOf("part"),
      parent: parent.id,
    });
    const review = dropReviewKeys(tasks.dropEffects(parent.id));
    expect(review.parts).toEqual([part.key]);

    expect(supervisor.hostOps.runTaskOp(parent.id, "drop-task", { ...review, parts: [] })).toBe(
      "This task changed. Review it again before dropping it.",
    );
    expect(tasks.get(parent.id)?.status).toBe("open");

    expect(supervisor.hostOps.runTaskOp(parent.id, "drop-task", review)).toBeUndefined();
    expect(tasks.get(parent.id)).toMatchObject({ status: "dropped", closedReason: "cancelled" });
    expect(tasks.get(part.id)?.status).toBe("open");
  });
});
