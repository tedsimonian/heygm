/**
 * A helper whose fresh conversation overflows the model's context too
 * (a user report: a task stayed stuck for good after its second "This
 * request exceeds the context window", every wake failed the same way, and
 * only a replacement task got it going). The expected behavior: its next
 * wake opens a new conversation instead of sending into the full one, the
 * GM can restart it with update_task unstick restart, and the words
 * the GM and the person read say the conversation is replaced.
 * Each case drives a real StudioSupervisor through the studio harness.
 */
import { describe, expect, it, vi } from "vitest";
import {
  idleLadderHarness,
  minutes,
  settle,
  wakesThroughInbox,
} from "../../../tests/helpers/idleLadderHarness";
import {
  type FakeHelper,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
} from "../../../tests/helpers/studioHarness";
import { SUPERVISOR_STEER } from "./studioRuntime";

fakeStudioTimersEachTest();

/** The refusal the report saw on each failed turn, as a custom connection words it. */
const OVERFLOW = "This request exceeds the context window. Shorten it before trying again.";

/** One turn ending as Pi ends it after its own overflow compact-and-retry failed. */
async function overflow(helper: FakeHelper, taskId: string): Promise<void> {
  helper.emit({ type: "turn_failed", taskId, error: OVERFLOW, contextOverflow: true });
  helper.emit({ type: "turn_end", taskId });
  helper.finishPrompt();
  await settle();
  await vi.advanceTimersByTimeAsync(80);
}

/** Every turn and steer a conversation was handed. */
const heard = (helper: FakeHelper) => helper.promptCalls.length + helper.steer.mock.calls.length;

describe("a helper whose fresh conversation overflows too", () => {
  const { clock, clockedSetup } = idleLadderHarness();

  /** The report's state: the first overflow recovered, the fresh conversation's first turn overflowed. */
  async function twiceOverflowed() {
    const first = fakeHelper();
    const fresh = fakeHelper({
      sessionId: "s2",
      resume: { backend: "pi", sessionFile: "/tmp/s2.jsonl" },
    });
    const third = fakeHelper({
      sessionId: "s3",
      resume: { backend: "pi", sessionFile: "/tmp/s3.jsonl" },
    });
    const h = wakesThroughInbox(clockedSetup(first, { helpers: [fresh, third] }));
    const { taskId } = await h.supervisor.intake.commission({
      title: "Read the big logs",
      intent: intentOf("read every log part and report"),
    });
    await vi.waitFor(() => expect(first.promptCalls).toHaveLength(1));
    await overflow(first, taskId);
    await vi.waitFor(() => expect(fresh.promptCalls).toHaveLength(1));
    await overflow(fresh, taskId);
    const overflowWakes = () => h.ops.filter((line) => line.includes(OVERFLOW));
    return { ...h, first, fresh, third, taskId, overflowWakes };
  }

  /** The wake went to a third conversation that opened fresh, and none into the full one. */
  async function openedThird(h: Awaited<ReturnType<typeof twiceOverflowed>>, before: number) {
    await vi.waitFor(() => expect(h.sessionSpecs).toHaveLength(3));
    const opened = h.sessionSpecs[2]?.shape;
    expect(opened?.turns === "rolling" && opened.record.resume).toBeUndefined();
    await vi.waitFor(() => expect(h.third.promptCalls).toHaveLength(1));
    expect(heard(h.fresh)).toBe(before);
    expect(h.fresh.dispose).toHaveBeenCalled();
  }

  it("tells the GM its conversation is replaced, with the restart it can use", async () => {
    const h = await twiceOverflowed();
    const told = h.overflowWakes();
    expect(told).toHaveLength(1);
    expect(told[0]).toContain("new conversation");
    expect(told[0]).toContain("unstick restart");
    expect(told[0]).not.toContain("you can retry");
  });

  it("opens a new conversation for a check result instead of sending into the full one", async () => {
    const h = await twiceOverflowed();
    const before = heard(h.fresh);
    await h.supervisor.steer.steerInternal(h.taskId, "Checks passed.", SUPERVISOR_STEER);
    await settle();
    await openedThird(h, before);
    expect(h.third.promptCalls[0]).toContain("Checks passed.");
    expect(h.overflowWakes()).toHaveLength(1);
  });

  it("opens a new conversation for a background job's result", async () => {
    const h = await twiceOverflowed();
    const before = heard(h.fresh);
    h.supervisor.watch.deliverJobResult(h.taskId, "[job] the background wait ended");
    await settle();
    await openedThird(h, before);
    expect(h.third.promptCalls[0]).toContain("the background wait ended");
  });

  it("opens a new conversation for the person's reply under a helper card", async () => {
    const h = await twiceOverflowed();
    h.supervisor.cards.put({
      id: "card-which-folder",
      taskId: h.taskId,
      author: "helper",
      title: "Which log folder should the report cover?",
      body: "<p>The first folder, or both.</p>",
      meta: "studio",
      status: "ready",
      priority: 10,
      createdAt: Date.now(),
      actions: [
        { id: "both", label: "Both folders", default: true },
        { id: "first", label: "The first folder" },
      ],
    });
    await settle();
    const before = heard(h.fresh);
    h.supervisor.cardActions.replyToCard("card-which-folder", "Why not just the first?");
    await settle();
    await openedThird(h, before);
    expect(h.third.promptCalls[0]).toContain("Why not just the first?");
  });

  it("opens a new conversation for the person's answer on a helper card", async () => {
    const h = await twiceOverflowed();
    h.supervisor.cards.put({
      id: "card-which-folder",
      taskId: h.taskId,
      author: "helper",
      title: "Which log folder should the report cover?",
      body: "<p>The first folder, or both.</p>",
      meta: "studio",
      status: "ready",
      priority: 10,
      createdAt: Date.now(),
      actions: [
        { id: "both", label: "Both folders", default: true },
        { id: "first", label: "The first folder" },
      ],
    });
    await settle();
    const before = heard(h.fresh);
    h.supervisor.cardActions.act("card-which-folder", "both");
    await settle();
    await openedThird(h, before);
  });

  it("says on the stall card that the conversation is replaced, and its Nudge opens a new one", async () => {
    const h = await twiceOverflowed();
    const idleSince = h.tasks.get(h.taskId)?.idleSince ?? clock.now;
    for (const step of [10, 20, 50, 80]) {
      clock.now = idleSince + minutes(step);
      h.supervisor.watch.reconcileIdle(clock.now);
      await settle();
      await vi.advanceTimersByTimeAsync(80);
    }
    const stall = h.supervisor.cards.get(`card-stall-${h.taskId}`);
    expect(stall?.body).toContain("the conversation grew too long for the model");
    expect(stall?.body).toContain("new conversation");
    expect(stall?.body).not.toContain("try again");
    const before = heard(h.fresh);
    h.supervisor.cardActions.act(`card-stall-${h.taskId}`, "nudge");
    await settle();
    await openedThird(h, before);
  });

  it("lets the GM restart it with update_task unstick restart", async () => {
    const h = await twiceOverflowed();
    const before = heard(h.fresh);
    const answer = await h.supervisor.turns.unstick(h.taskId, "restart");
    expect(answer.ok).toBe(true);
    await openedThird(h, before);
  });
});
