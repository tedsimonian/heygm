import { describe, expect, it } from "vitest";
import { noSurfaceProof } from "../../../tests/helpers/liveValidation";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  reportTurn,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { seedDelivery } from "../../../tests/helpers/taskDelivery";
import { seedTask } from "../tasks/seedTask";
import { proofUnreadText } from "./reportWakes";

fakeStudioTimersEachTest();

// Recorded proof with no reader started is a fact the
// app holds, so the report that recorded it wakes the GM, as other
// typed waits do. An open review already reads it, so it wakes nobody then.
describe("recorded proof that waits for a reader", () => {
  const HEAD = "4be7c1d90a2f3e5b6c7d8e9f0a1b2c3d4e5f6a7b";
  const PUSHED = "1a2b3c4d5e6f708192a3b4c5d6e7f8091a2b3c4d";
  const unread = () => ({ ...noSurfaceProof(HEAD), reviews: [] });

  async function builderWithProof(checksRead = HEAD) {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Sort the Now panel",
      intent: intentOf("Sort the Now panel by whose turn it is"),
    });
    await tick();
    seedDelivery(h.tasks, taskId, {
      headSha: checksRead,
      validationHead: HEAD,
      liveValidation: unread(),
    });
    return { h, helper, taskId };
  }

  it("wakes the GM with the run and version when no review is open", async () => {
    const { h, helper, taskId } = await builderWithProof();
    await reportTurn(helper, taskId, "Recorded the live validation run.");
    const wake = h.ops.filter((line) => line.includes(`reported on task ${taskId}`)).at(-1);
    expect(wake).toContain(proofUnreadText({ run: 1, head: HEAD }));
    expect(h.sorts.filter((sort) => sort.taskId === taskId).at(-1)).toMatchObject({
      rule: "proof-unread",
      verdict: "person",
    });
  });

  it("wakes at the proof's version when the checks last read an older push", async () => {
    const { h, helper, taskId } = await builderWithProof(PUSHED);
    await reportTurn(helper, taskId, "Recorded the live validation run.");
    const wake = h.ops.filter((line) => line.includes(`reported on task ${taskId}`)).at(-1);
    expect(wake).toContain(proofUnreadText({ run: 1, head: HEAD }));
  });

  it("says nothing of it while a review of the task is open", async () => {
    const { h, helper, taskId } = await builderWithProof();
    seedTask(h.tasks, {
      id: "review-of-sort",
      parentId: taskId,
      title: "Review: Sort the Now panel",
      status: "running",
      shape: { kind: "review", kind_source: "host:review" },
    });
    await reportTurn(helper, taskId, "Recorded the live validation run.");
    expect(h.ops.join("\n")).not.toContain("waits for an independent reader");
    expect(h.sorts.filter((sort) => sort.taskId === taskId).at(-1)?.rule).not.toBe("proof-unread");
  });
});
