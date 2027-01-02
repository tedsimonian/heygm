/**
 * Steering a helper as `StudioSteer` does it (docs/inbox.md): a backend
 * that cannot take words mid-turn, a steer that lands after the run's last
 * look at its queue, the Helper tab's composer, and the spark when
 * something reaches a helper.
 * Each case drives a real StudioSupervisor through the studio harness
 * (tests/helpers/studioHarness.ts) and reads what it answers, the cards and the record.
 */
import type { Card } from "@shared/cards";
import type { GmEvent } from "@shared/events";
import { HELPER_TAB_VIA } from "@shared/provenance";
import { describe, expect, it, vi } from "vitest";
import {
  fakeHelper,
  fakeQueuedSteerHelper,
  fakeStudioTimersEachTest,
  intentOf,
  queuedGuidanceLines,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { seedTask } from "../tasks/seedTask";
import { CARD_CLOSED_STEER_PREFIX } from "./personWakes";

fakeStudioTimersEachTest();

describe("steering a helper whose backend cannot take it mid-turn", () => {
  it("queues the guidance for the next turn, says so, and delivers it", async () => {
    const helper = fakeQueuedSteerHelper();
    const { supervisor, ops, tasks } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Do the thing"),
    });
    await tick();

    // Mid-turn: the running turn cannot hear this.
    const delivery = await supervisor.steer.steerHelper(taskId, "use the other library");
    // The caller is told it was queued rather than applied - the person's
    // phase-8 decision, and the whole difference between honest and not.
    expect(delivery).toBe("queued-next-turn");
    // Nothing was pushed at the running turn: this backend would have thrown.
    expect(helper.steer).not.toHaveBeenCalled();
    expect(helper.promptCalls).toHaveLength(1);
    expect(helper.promptCalls[0]).toContain("Do the thing");

    helper.finishPrompt();
    await tick();

    expect(helper.promptCalls).toHaveLength(2);
    expect(helper.promptCalls[1]).toBe("use the other library");
    // Said in the feed as the task's own line, never as a GM wake (WI-5).
    expect(queuedGuidanceLines(tasks, taskId)).toHaveLength(1);
    expect(ops).toEqual([]);
  });

  it("delivers everything that queued during one turn, in order", async () => {
    const helper = fakeQueuedSteerHelper();
    const { supervisor } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();

    expect(await supervisor.steer.steerHelper(taskId, "first")).toBe("queued-next-turn");
    expect(await supervisor.steer.steerHelper(taskId, "second")).toBe("queued-next-turn");
    helper.finishPrompt();
    await tick();

    expect(helper.promptCalls[1]).toBe("first\n\nsecond");
  });

  it("delivers the queued guidance after an interrupt, not instead of it", async () => {
    const helper = fakeQueuedSteerHelper();
    const { supervisor } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();

    await supervisor.steer.steerHelper(taskId, "stop and do this instead");
    await supervisor.sessions.interruptHelper(taskId, "interrupt");
    helper.failPrompt("The turn was interrupted.");
    await tick();

    // An interrupted turn is still a turn that ended, and the task stays
    // steerable - so the queued guidance is what comes next.
    expect(helper.promptCalls).toHaveLength(2);
    expect(helper.promptCalls[0]).toContain("Start");
    expect(helper.promptCalls[1]).toBe("stop and do this instead");
  });

  it("says so when a task ends before its queued guidance could be delivered", async () => {
    const helper = fakeQueuedSteerHelper();
    const { supervisor, ops, tasks } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();

    await supervisor.steer.steerHelper(taskId, "one more thing");
    helper.failPrompt("the helper crashed");
    await tick();

    // Never silently dropped: the task's own timeline keeps the guidance and
    // says it was never delivered, as a feed line - not a GM wake (WI-5).
    const note = tasks.timeline(taskId).find((event) => event.text.includes("never delivered"));
    expect(note).toMatchObject({ kind: "note", feed: true });
    expect(note?.text).toContain("one more thing");
    expect(ops.some((line) => line.includes("never delivered"))).toBe(false);
    expect(helper.promptCalls).toHaveLength(1);
    expect(helper.promptCalls[0]).toContain("Start");
  });

  it("still steers a native backend into the running turn", async () => {
    const helper = fakeHelper();
    const { supervisor } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();

    // The fallback is for backends that need it, and for nobody else.
    expect(await supervisor.steer.steerHelper(taskId, "also make it blue")).toBe("mid-turn");
    expect(helper.steer).toHaveBeenCalledWith(
      "also make it blue",
      undefined,
      expect.stringMatching(/^rows:\d+:/),
    );
  });
});

describe("a steer that lands after the run's last look at its queue", () => {
  it("goes back on the lane, its attempt unspent, and is the helper's next turn", async () => {
    const helper = fakeHelper();
    const { supervisor, inbox, tasks } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();

    // The run has made its last check of the queue: the session accepts the
    // steer, and the turn ends without reading it.
    helper.holdSteers();
    expect(await supervisor.steer.steerHelper(taskId, "also make it blue")).toBe("mid-turn");
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();

    // Taken back from the session, never acknowledged as handled: it is
    // the next turn, announced as queued guidance.
    expect(helper.promptCalls).toHaveLength(2);
    expect(helper.promptCalls[1]).toBe("also make it blue");
    expect(queuedGuidanceLines(tasks, taskId)).toHaveLength(1);
    // Its row rides that turn on its first attempt: the one no turn read was given back.
    expect(inbox.inFlight(taskId).map((row) => row.attempts)).toEqual([1]);
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    expect(inbox.inFlight(taskId)).toEqual([]);
    expect(inbox.allFor(taskId)).toEqual([]);
    expect(helper.promptCalls).toHaveLength(2);
  });

  it("takes back only the steers the turn never read, the newest", async () => {
    const helper = fakeHelper();
    const { supervisor, inbox } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();

    // The first steer reaches the running turn; the second lands in its tail.
    await supervisor.steer.steerHelper(taskId, "first");
    helper.holdSteers();
    await supervisor.steer.steerHelper(taskId, "second");
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();

    expect(helper.promptCalls.slice(1)).toEqual(["second"]);
    // The first was handled by the turn that read it; only the second rides on.
    expect(inbox.inFlight(taskId).map((row) => row.attempts)).toEqual([1]);
  });

  it("says a steer no turn read was never delivered when the task ends first", async () => {
    const helper = fakeHelper();
    const { supervisor, tasks, ops } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();

    helper.holdSteers();
    await supervisor.steer.steerHelper(taskId, "one more thing");
    helper.failPrompt("the helper crashed");
    await tick();

    const note = tasks.timeline(taskId).find((event) => event.text.includes("never delivered"));
    expect(note).toMatchObject({ kind: "note", feed: true });
    expect(note?.text).toContain("one more thing");
    expect(ops.some((line) => line.includes("never delivered"))).toBe(false);
  });
});

describe("the Helper tab's composer (docs/task-card-tabs.md, Typing)", () => {
  it("steers the helper with the person's words, recorded with its origin, and says so once in the feed", async () => {
    const helper = fakeHelper();
    const { supervisor, events, tasks } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Count the rivets",
      intent: intentOf("count the rivets"),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    expect(
      await supervisor.steer.steerFromHelperTab(taskId, "  count the starboard hatch too "),
    ).toEqual({
      ok: true,
    });
    // Into the running turn, as a reply under its card goes: GM is not in the loop.
    expect(helper.steer).toHaveBeenCalledWith(
      expect.stringContaining("count the starboard hatch too"),
      undefined,
      expect.stringMatching(/^rows:\d+:/),
    );
    const steered = tasks.timeline(taskId).findLast((event) => event.kind === "steered");
    expect(steered?.actor).toBe("person");
    expect(steered?.data).toMatchObject({ via: HELPER_TAB_VIA, outcome: "mid-turn" });
    const span = steered?.data?.words as { from: number; to: number };
    expect(steered?.text.slice(span.from, span.to)).toBe("count the starboard hatch too");
    const told = events.filter(
      (event) => event.type === "gm_note" && event.text.includes("Count the rivets"),
    );
    expect(told).toHaveLength(1);
    expect(told[0]).not.toHaveProperty("taskId");
    expect(supervisor.facts.turnStartedAt(taskId)).toEqual(expect.any(Number));
    await supervisor.sessions.interruptHelper(taskId, "cancel");
    await tick();
  });

  it("refuses in words, and writes nothing, where no helper can be told anything", async () => {
    const helper = fakeHelper();
    const { supervisor, tasks } = setup(helper);
    seedTask(tasks, { id: "queued", title: "Not started", status: "queued" });
    expect(await supervisor.steer.steerFromHelperTab("queued", "go")).toMatchObject({
      ok: false,
    });
    expect(await supervisor.steer.steerFromHelperTab("queued", "   ")).toMatchObject({
      ok: false,
    });
    seedTask(tasks, { id: "closed", title: "Closed", status: "idle" });
    tasks.close("closed", { status: "done", reason: "merged", actor: "host" });
    expect(await supervisor.steer.steerFromHelperTab("closed", "go")).toMatchObject({
      ok: false,
    });
    expect(
      [...tasks.timeline("queued"), ...tasks.timeline("closed")].some(
        (event) => event.kind === "steered",
      ),
    ).toBe(false);
  });

  it("interrupts the running turn as the person and keeps the task steerable; with no turn running it refuses", async () => {
    const helper = fakeHelper();
    const { supervisor, tasks } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Count the hatches",
      intent: intentOf("count the hatches"),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    expect(await supervisor.steer.interruptFromHelperTab(taskId)).toEqual({ ok: true });
    expect(helper.aborts).toHaveLength(1);
    const interrupted = tasks.timeline(taskId).filter((event) => event.kind === "interrupted");
    expect(
      interrupted.map((event) => [event.actor, event.data?.via, event.data?.mode]),
    ).toContainEqual(["person", HELPER_TAB_VIA, "interrupt"]);
    helper.failPrompt("aborted");
    await tick();
    expect(tasks.get(taskId)?.status).toBe("active");
    expect(supervisor.facts.turnStartedAt(taskId)).toBeNull();
    expect(await supervisor.steer.interruptFromHelperTab(taskId)).toMatchObject({ ok: false });
    await supervisor.sessions.interruptHelper(taskId, "cancel");
    await tick();
  });
});

/**
 * The person's plan: every action that reaches a helper is
 * announced as it reaches it, and the center draws one spark then. Its own
 * work - a job's result - is announced by nobody.
 */
describe("the spark when something reaches a helper", () => {
  const sparks = (events: readonly GmEvent[], taskId: string) =>
    events.filter(
      (event) => event.type === "task_event" && event.reached === true && event.taskId === taskId,
    ).length;

  async function idleHelper(helper = fakeHelper()) {
    const harness = setup(helper);
    const { taskId } = await harness.supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    return { ...harness, helper, taskId };
  }

  it("sparks a message steered into the running turn once, as it goes in", async () => {
    const helper = fakeHelper();
    const { supervisor, events } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();
    expect(sparks(events, taskId)).toBe(0);
    expect(await supervisor.steer.steerHelper(taskId, "also make it blue")).toBe("mid-turn");
    expect(helper.steer).toHaveBeenCalledTimes(1);
    expect(sparks(events, taskId)).toBe(1);
  });

  it("sparks a message queued behind the turn when the next turn takes it, not when it is sent", async () => {
    const helper = fakeQueuedSteerHelper();
    const { supervisor, events } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();
    expect(await supervisor.steer.steerHelper(taskId, "use the other library")).toBe(
      "queued-next-turn",
    );
    expect(sparks(events, taskId)).toBe(0);
    helper.finishPrompt();
    await tick();
    expect(helper.promptCalls.at(-1)).toBe("use the other library");
    expect(sparks(events, taskId)).toBe(1);
  });

  it("sparks a message to an idle helper as its turn starts", async () => {
    const { supervisor, events, helper, taskId } = await idleHelper();
    await supervisor.steer.steerHelper(taskId, "and the docs");
    await tick();
    expect(helper.promptCalls.at(-1)).toBe("and the docs");
    expect(sparks(events, taskId)).toBe(1);
  });

  it("draws nothing for the helper's own job result", async () => {
    const { supervisor, events, helper, taskId } = await idleHelper();
    supervisor.watch.deliverJobResult(taskId, {
      facts: {
        kind: "job-exit",
        to: "helper",
        jobId: "j1",
        command: "make",
        exitCode: 0,
        durationMs: 1000,
      },
    });
    await tick();
    expect(helper.promptCalls.at(-1)).toContain("make");
    expect(sparks(events, taskId)).toBe(0);
  });

  it("sparks the GM's interrupt and the person's Stop, each once", async () => {
    const helper = fakeHelper();
    const { supervisor, events } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();
    await supervisor.sessions.interruptHelper(taskId, "interrupt");
    expect(sparks(events, taskId)).toBe(1);
    helper.failPrompt("The turn was interrupted.");
    await tick();
    await supervisor.steer.steerHelper(taskId, "go on");
    await tick();
    const before = sparks(events, taskId);
    expect(await supervisor.steer.interruptFromHelperTab(taskId)).toEqual({ ok: true });
    expect(sparks(events, taskId)).toBe(before + 1);
  });

  it("sparks a cancel once, before the task closes", async () => {
    const { supervisor, events, tasks, taskId } = await idleHelper();
    await supervisor.sessions.interruptHelper(taskId, "cancel");
    await tick();
    expect(tasks.get(taskId)?.status).toBe("dropped");
    expect(sparks(events, taskId)).toBe(1);
  });

  it("sparks a settle once, before the task closes", async () => {
    const { supervisor, events, tasks, taskId } = await idleHelper();
    await supervisor.settling.closing.closeTask(taskId, {
      status: "done",
      reason: "answered",
      actor: "person",
    });
    expect(tasks.get(taskId)?.status).toBe("done");
    expect(sparks(events, taskId)).toBe(1);
  });

  it("tells the helper its card closed as a duplicate, with a spark", async () => {
    const { supervisor, events, helper, specs, cards, taskId } = await idleHelper();
    specs[0]?.onCard?.({ title: "First note", body: "<p>Version 1.2 is out.</p>", actions: [] });
    await tick();
    specs[0]?.onCard?.({ title: "Second note", body: "<p>Version 1.2 is out.</p>", actions: [] });
    await tick();
    const first = cards().find((card) => card.title === "First note") as Card;
    const second = cards().find((card) => card.title === "Second note") as Card;
    const before = sparks(events, taskId);
    expect(
      supervisor.flagDuplicate({ cardId: second.id, duplicateOf: first.id, note: "same news" }),
    ).toMatchObject({ status: "flagged" });
    await tick();
    expect(helper.promptCalls.at(-1)).toBe(
      `${CARD_CLOSED_STEER_PREFIX}"Second note" (${second.id}) as a duplicate of "First note" (${first.id}), without choosing.`,
    );
    expect(sparks(events, taskId)).toBe(before + 1);
  });

  it("sparks a new wait on a staffed task, which its helper never hears", async () => {
    const { supervisor, events, tasks, taskId } = await idleHelper();
    const planned = seedTask(tasks, { id: "t-later", title: "Later", status: "queued" });
    expect(supervisor.intake.linkTasks(planned.id, taskId, "blocks")).toMatch(/^Recorded/);
    expect(sparks(events, taskId)).toBe(1);
    // Only a helper on the ring has a place for a spark.
    expect(sparks(events, planned.id)).toBe(0);
  });
});
