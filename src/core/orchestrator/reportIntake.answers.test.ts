/**
 * What a helper reports as `ReportIntake` takes it in
 * (docs/report-sort.md): who owns an answer, the truthful report channel,
 * and the answers the person requested.
 * Each case drives a real StudioSupervisor through the studio harness
 * (tests/helpers/studioHarness.ts) and reads what it answers, the cards and the record.
 */
import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import {
  endTurn,
  type FakeHelper,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  served,
  setup,
  syncCardId,
  tick,
} from "../../../tests/helpers/studioHarness";
import { GM_RECIPIENT } from "../storage/inboxStore";
import type { TaskEvent } from "../storage/taskEventStore";
import type { TaskRecord } from "../storage/taskRecords";
import { legacyStateOf, seedTask } from "../tasks/seedTask";
import { taskFeedLine } from "../tasks/taskFeed";
import { PENDING_RESPONSES_END, PENDING_RESPONSES_OPENING } from "./reportWakes";
import type { HelperSpec } from "./studioSession";
import { QUIET_CARD_MS } from "./studioWatch";

fakeStudioTimersEachTest();

describe("studio report answer ownership", () => {
  /** Drive one helper turn to completion so the report wake is emitted. */
  async function reportOnce(helper: FakeHelper, taskId: string, text: string): Promise<void> {
    helper.emit({ type: "assistant_delta", taskId, text });
    helper.emit({ type: "turn_end", taskId, usage: { input: 10, output: 2 } });
    helper.finishPrompt();
    await tick();
  }

  it("tells GM in the report wake that the helper already carded the answer", async () => {
    const helper = fakeHelper();
    const { supervisor, ops, specs } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Check if PR 58 merged",
      intent: intentOf("check if pr 58 merged"),
    });
    await tick();
    specs[0]?.onCard?.({
      title: "PR 58 is merged",
      body: "<p>merged</p>",
      actions: [],
    });
    await tick();
    await reportOnce(helper, taskId, "PR 58 is merged.");
    const report = ops.find((text) => text.includes(`reported on task ${taskId}`));
    // WI-12: the wake names the helper's card by id - the fact; the
    // steer-not-answer rule stays in the GM's prompt (v2.0).
    expect(report).toMatch(
      /Its card on the user's screen: card-[\w-]+ \(note\) "PR 58 is merged"\.$/,
    );
    expect(report).not.toContain("steer the helper");
  });

  it("refs the report wake to its task so the consuming turn can place it", async () => {
    const helper = fakeHelper();
    const { supervisor } = setup(helper);
    const refs: Array<{ text: string; origin: string; ref?: string }> = [];
    supervisor.setGmHooks({
      notifyOp: (wake, origin, ref) => {
        refs.push({ text: served(wake), origin, ...(ref ? { ref } : {}) });
      },
      retryConverse: vi.fn(),
    });
    const { taskId } = await supervisor.intake.commission({
      title: "Check if PR 58 merged",
      intent: intentOf("check if pr 58 merged"),
    });
    await tick();
    await reportOnce(helper, taskId, "PR 58 is merged.");
    // The report is stamped a helper report on its task: that stamp, not the
    // wording, is what the consuming turn is classified by.
    expect(refs).toContainEqual(expect.objectContaining({ ref: taskId, origin: "helper-report" }));
  });

  it("refs distinct GM card wakes to their natural task without deduping either", () => {
    const { supervisor, tasks, inbox } = setup(fakeHelper());
    seedTask(tasks, { id: "work", title: "Work", status: "idle" });
    supervisor.setGmHooks({
      notifyOp: (text, origin, ref) => {
        inbox.enqueueWake(GM_RECIPIENT, text, origin, ref);
      },
      retryConverse: vi.fn(),
    });
    const choice = supervisor.addGmCard({
      taskId: "work",
      title: "Choose",
      body: "<p>Choose the course.</p><p>This keeps the work moving.</p>",
      actions: [{ id: "choose", label: "Choose it", default: true }],
    });
    const review = supervisor.addGmCard({
      taskId: "work",
      title: "Review",
      body: "<p>Review the detail.</p><p>This settles the review.</p>",
      actions: [{ id: "review", label: "Review it", default: true }],
    });

    supervisor.cardActions.act(choice, "choose");
    supervisor.cardActions.act(review, "review");

    expect(inbox.allFor(GM_RECIPIENT).map((row) => row.ref)).toEqual(["work", "work"]);
  });

  it("refs a standalone GM card wake to its open decision task", () => {
    const { supervisor, tasks, inbox } = setup(fakeHelper());
    supervisor.setGmHooks({
      notifyOp: (text, origin, ref) => {
        inbox.enqueueWake(GM_RECIPIENT, text, origin, ref);
      },
      retryConverse: vi.fn(),
    });
    const cardId = supervisor.addGmCard({
      title: "Choose",
      body: "<p>Choose the course.</p><p>This keeps the work moving.</p>",
      actions: [{ id: "choose", label: "Choose it", default: true }],
    });
    tasks.capture.fileDecision({ id: "decision-task", title: "Choose", cardId });

    supervisor.cardActions.act(cardId, "choose");

    expect(inbox.allFor(GM_RECIPIENT)).toEqual([expect.objectContaining({ ref: "decision-task" })]);
  });
});

describe("the truthful report channel (interaction P0, WI-1)", () => {
  /** Every wake this task earned the GM, in order (S7c: there is one lane). */
  function withSupervision(helper: FakeHelper) {
    const harness = setup(helper);
    return {
      ...harness,
      wakes: (taskId: string) =>
        harness.ops.filter((line) => line.includes(taskId)).map((payload) => ({ payload })),
    };
  }

  it("an empty-text turn end emits no wake and never re-sends the previous report", async () => {
    const helper = fakeHelper();
    const { supervisor, events, tasks, wakes } = withSupervision(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Find it",
      intent: intentOf("find"),
    });
    await tick();
    await endTurn(helper, taskId, "Found the cause: a stale cache key.");
    expect(wakes(taskId)).toHaveLength(1);

    // A background job result becomes a turn the helper ends silently.
    supervisor.watch.deliverJobResult(taskId, '[job] background job j1 finished: "make" exited 0');
    await tick();
    await endTurn(helper, taskId);

    expect(wakes(taskId)).toHaveLength(1);
    expect(events.filter((event) => event.type === "task_report")).toHaveLength(1);
    expect(tasks.get(taskId)?.outcome).toBe("Found the cause: a stale cache key.");
    expect(supervisor.facts.studioStatus(taskId)[0]?.lastReport).toBe(
      "Found the cause: a stale cache key.",
    );
  });

  it("text streamed ahead of the turn's tool calls is not its report", async () => {
    const helper = fakeHelper();
    const { supervisor, events, wakes } = withSupervision(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Plan",
      intent: intentOf("plan"),
    });
    await tick();
    // Pi ends one turn per assistant message: a self-brief with a tool call,
    // then an empty final message.
    helper.emit({ type: "assistant_delta", taskId, text: "Self-brief: goal, acceptance." });
    helper.emit({ type: "turn_end", taskId });
    await endTurn(helper, taskId);

    expect(wakes(taskId)).toHaveLength(0);
    expect(events.some((event) => event.type === "task_report")).toBe(false);
    expect(supervisor.facts.studioStatus(taskId)[0]?.lastReport).toBeUndefined();
  });

  it("an explicit report wakes exactly once and wins over the turn's final text", async () => {
    const helper = fakeHelper();
    const { supervisor, specs, tasks, wakes, events } = withSupervision(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Ship",
      intent: intentOf("ship"),
    });
    await tick();
    const spec = specs[0] as HelperSpec;
    // The receipt promises only what the sort will do: here the
    // Pi helper stops, so the report wakes; elsewhere it may not.
    expect(spec.onReport?.("Opened PR 97; every check is green.")).toBe(
      "Reported. It goes on your task's record when this turn ends; whether the GM is woken for it depends on your task's state. If the GM must act on it, report again with needs_gm.",
    );
    expect(wakes(taskId)).toHaveLength(0);
    await endTurn(helper, taskId, "Watching nothing else.");

    const [wake] = wakes(taskId);
    expect(wakes(taskId)).toHaveLength(1);
    expect(wake?.payload).toContain("Opened PR 97; every check is green.");
    expect(wake?.payload).not.toContain("Watching nothing else.");
    expect(tasks.get(taskId)?.outcome).toBe("Opened PR 97; every check is green.");

    // The headline is the report's own summary when it gave one, on the
    // record and on the feed's report line alike; a final text standing in
    // for a report never borrows one.
    expect(tasks.get(taskId)?.outcomeSummary).toBe("Opened PR 97; every check is green.");
    helper.emit({ type: "continuation_started" });
    spec.onReport?.(
      "Intent: ship the search.\nWhat changed: the search reads keys.",
      "  The search reads keys now.  ",
    );
    helper.emit({ type: "turn_end", taskId });
    helper.emit({ type: "continuation_ended" });
    await tick();
    expect(tasks.get(taskId)?.outcomeSummary).toBe("The search reads keys now.");
    expect(events.filter((event) => event.type === "task_report").at(-1)).toMatchObject({
      summary: "The search reads keys now.",
    });

    expect(() => spec.onReport?.("Done.")).toThrow(/Report refused: it has fewer than 2 words/);
    expect(() => spec.onReport?.("  ")).toThrow(/text is required/);
  });

  it("an implausible report is a failed turn, never an outcome, and the helper stays steerable", async () => {
    const helper = fakeHelper();
    const { supervisor, events, tasks, inbox, wakes } = withSupervision(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Meter",
      intent: intentOf("fix"),
    });
    await tick();
    await endTurn(helper, taskId, "RGCTXDataിക്ഷassistant to=functions.bash 新天天彩票?");

    expect(events.some((event) => event.type === "task_report")).toBe(false);
    expect(tasks.get(taskId)?.outcome ?? null).toBeNull();
    const failed = tasks
      .timeline(taskId)
      .filter((event) => event.kind === "failed" && event.text.includes("report was set aside"));
    expect(failed).toHaveLength(1);
    const [wake] = wakes(taskId);
    expect(wake?.payload).toContain("failed: its report was set aside because");
    // Activity says what the wake above did, never asking anyone to try again.
    expect(taskFeedLine(tasks.get(taskId) as TaskRecord, failed[0] as TaskEvent)?.text).toBe(
      "Problem: something went wrong - your GM is told",
    );
    expect(wake?.payload).toContain("still steerable");
    expect(wake?.payload).not.toContain("to=functions");
    // The brief it consumed reached the transcript: acked, not retried.
    expect(inbox.allFor(taskId)).toHaveLength(0);

    expect(legacyStateOf(tasks.get(taskId))).toBe("idle");
    await supervisor.steer.steerHelper(taskId, "say that again in plain words");
    await tick();
    expect(helper.promptCalls.at(-1)).toBe("say that again in plain words");
  });

  it("the quiet watchdog still fires for a helper that never reports", async () => {
    const helper = fakeHelper();
    const { supervisor, wakes } = withSupervision(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Quiet",
      intent: intentOf("go"),
    });
    await tick();
    await endTurn(helper, taskId);
    expect(wakes(taskId)).toHaveLength(0);

    await supervisor.steer.steerHelper(taskId, "keep going");
    await tick();
    supervisor.watch.checkQuietTasks(Date.now() + QUIET_CARD_MS);
    expect(supervisor.cards.snapshot()).toEqual([]);
    expect(wakes(taskId).map((row) => row.payload)).toEqual([
      expect.stringContaining("has produced no events"),
    ]);
  });
});

// An earlier task accepted plan, piece 1: the recorded remover answer must be
// submitted before continuing work can replace the ordinary turn report.
describe("HGM-2214 reliable requested answers", () => {
  it("queues the full path immediately while background work and the answering turn continue", async () => {
    const helper = fakeHelper();
    const h = setup(helper, { hasRunningJobs: () => true });
    const { taskId } = await h.supervisor.intake.commission({
      title: "Find remover",
      intent: intentOf("Find the full path on SHELL-PC"),
    });
    await tick();
    const poke = vi.fn();
    h.supervisor.setGmHooks({ notifyOp: vi.fn(), retryConverse: vi.fn(), pokeInbox: poke });
    await h.supervisor.steer.steerHelper(
      taskId,
      "What is the full path to setup/shell-pc/shell-pc-job-host-remove.cmd?",
      "gm",
      {
        response: { mode: "expected", sourceSession: "gm-session" },
      },
    );
    const request = h.inbox.pendingResponses(taskId)[0]!;
    expect(request).toMatchObject({ state: "pending", sourceSession: "gm-session" });
    expect(helper.steer.mock.calls[0]?.[0]).toContain(request.id);
    const text = "C:\\FleetCheckSetup\\shell-pc-job-host-remove.cmd";
    const declaration = {
      responses: [
        { requestId: request.id, responseId: "path-answer", status: "answered" as const },
      ],
    };
    const receipt = await h.specs[0]?.onReport?.(text, undefined, declaration);
    expect(receipt).toContain("queued immediately");
    expect(poke).toHaveBeenCalledOnce();
    expect(h.inbox.allFor(GM_RECIPIENT).map((row) => row.facts)).toEqual([
      expect.objectContaining({
        kind: "requested-response",
        excerpt: text,
        contributorTask: taskId,
      }),
    ]);
    await h.specs[0]?.onReport?.("The checks are still running.");
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    expect(h.inbox.savedResponse("path-answer")?.text).toBe(text);
    expect(h.inbox.allFor(GM_RECIPIENT)).toHaveLength(1);
    expect(h.inbox.pendingResponses(taskId)).toEqual([]);
    h.supervisor.disposeAll();
  });

  it("reports a consumed clean turn's missing answer but not guidance-only or unread tail steers", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Find remover",
      intent: intentOf("Find the full path"),
    });
    await tick();
    await h.supervisor.steer.steerHelper(taskId, "Please keep checking.", "gm", {
      response: { mode: "guidance-only" },
    });
    expect(h.inbox.pendingResponses(taskId)).toEqual([]);
    await h.supervisor.steer.steerHelper(taskId, "What is its full path?", "gm", {
      response: { mode: "expected" },
    });
    const consumed = h.inbox.pendingResponses(taskId)[0]!;
    helper.holdSteers();
    await h.supervisor.steer.steerHelper(taskId, "Did the tests finish?", "gm", {
      response: { mode: "expected" },
    });
    const unread = h.inbox.pendingResponses(taskId)[1]!;
    await h.specs[0]?.onReport?.("The checks are still running.");
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    expect(h.inbox.allFor(GM_RECIPIENT).map((row) => row.facts)).toEqual([
      expect.objectContaining({ kind: "response-missing", requestId: consumed.id }),
    ]);
    const nextInput = helper.promptCalls[1]!;
    expect(nextInput).toContain(unread.id);
    // The Claude refusal recovery journey requires kept guidance once.
    // Serving its current request does not need another copy in context.
    expect(nextInput.split(unread.body).length - 1).toBe(1);
    const snapshot = nextInput.slice(nextInput.indexOf(PENDING_RESPONSES_OPENING));
    expect(snapshot).toContain(consumed.id);
    expect(snapshot).not.toContain(unread.id);
    expect(snapshot).toContain(PENDING_RESPONSES_END);
    expect(h.inbox.pendingResponses(taskId)).toHaveLength(2);
    h.supervisor.disposeAll();
  });

  // Issue #703: every retry of a provider-failed turn re-added the snapshot to a conversation that
  // already held it (docs/inbox.md, "The honest retry").
  it("serves the pending-requests snapshot once to a conversation that read it, through a provider's failures", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Find remover",
      intent: intentOf("Find the full path"),
    });
    await tick();
    await h.supervisor.steer.steerHelper(taskId, "What is its full path?", "gm", {
      response: { mode: "expected" },
    });
    const asked = h.inbox.pendingResponses(taskId)[0]!;
    helper.holdSteers();
    await h.supervisor.steer.steerHelper(taskId, "Did the tests finish?", "gm", {
      response: { mode: "expected" },
    });
    await h.specs[0]?.onReport?.("The checks are still running.");
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(2));
    expect(helper.promptCalls[1]).toContain(PENDING_RESPONSES_OPENING);
    expect(helper.promptCalls[1]).toContain(asked.id);
    const readAndFail = async (calls: number) => {
      const text = helper.promptCalls.at(-1) ?? "";
      const order = helper.promptOrders.at(-1);
      helper.emit({
        type: "input_read",
        textSha256: createHash("sha256").update(text).digest("hex"),
        ...(order ? { order } : {}),
      });
      helper.emit({
        type: "turn_failed",
        taskId,
        error: "Codex error: An error occurred while processing your request. Please try again.",
      });
      helper.emit({ type: "turn_end", taskId });
      helper.finishPrompt();
      await tick();
      await vi.advanceTimersByTimeAsync(16 * 60_000);
      await h.supervisor.watch.sweepInbox(Date.now());
      await tick();
      await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(calls));
    };
    await readAndFail(3);
    await readAndFail(4);
    expect(
      helper.promptCalls.slice(2).filter((p) => p.includes(PENDING_RESPONSES_OPENING)),
    ).toEqual([]);
    expect(h.inbox.pendingResponses(taskId)).toHaveLength(2);
    h.supervisor.disposeAll();
  });

  it("keeps card references factual, refuses stale lifecycles, and sends explicit cancellation without new expectations", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Find remover",
      intent: intentOf("Find the full path"),
    });
    await tick();
    const cardId = syncCardId(
      await h.specs[0]?.onCard?.({
        id: "path-question",
        title: "Find the remover",
        body: "<p>The target path is being checked.</p>",
        actions: [],
      }),
    );
    expect(cardId).toBeDefined();
    const thread = h.supervisor.cardActions.replyToCard(cardId!, "What is the full path?");
    const card = h.cardStore.get(cardId!)!;
    const reference = {
      id: cardId!,
      lifecycle: card.lifecycleId!,
      messageId: thread.messages.findLast((message) => message.who === "person")!.id,
    };
    // A steer's wrong reference is refused with the card's current
    // lifecycle and person messages, the facts nothing else shows the GM.
    await expect(
      h.supervisor.steer.steerHelper(taskId, "Answer the path question.", "gm", {
        response: { mode: "expected", card: { ...reference, lifecycle: "resolved" } },
      }),
    ).rejects.toThrow(
      `Nothing changed. Card ${cardId}'s current lifecycle is ${reference.lifecycle}, with user messages ${reference.messageId}. Name one of those messages in response_context, or leave response_context out.`,
    );
    // The GM names only the card and the
    // person's message, never a lifecycle it is not shown. A message that
    // is not the person's on the card is still refused.
    await expect(
      h.supervisor.steer.steerHelper(taskId, "Answer the path question.", "gm", {
        response: { mode: "expected", card: { id: cardId!, messageId: reference.messageId + 1 } },
      }),
    ).rejects.toThrow(`with user messages ${reference.messageId}`);
    expect(h.inbox.pendingResponses(taskId)).toEqual([]);
    // The first try with the card and message is taken, and the request
    // records the card's current lifecycle the app filled in.
    await h.supervisor.steer.steerHelper(taskId, "Answer the path question.", "gm", {
      response: { mode: "expected", card: { id: cardId!, messageId: reference.messageId } },
    });
    const first = h.inbox.pendingResponses(taskId)[0]!;
    expect(first.card).toEqual(reference);
    const response = {
      requestId: first.id,
      responseId: "card-path-answer",
      status: "answered" as const,
    };
    await h.specs[0]?.onReport?.("The full path is verified.", undefined, {
      responses: [response],
    });
    await h.supervisor.steer.steerHelper(taskId, "Verify the result too.", "gm", {
      response: { mode: "expected", card: reference },
    });
    const pending = h.inbox.pendingResponses(taskId)[0]!;
    // The existing card writer records a new lifecycle; the old question
    // reference cannot silently answer a different reopened card.
    h.cardStore.upsert({ ...card, lifecycleId: "reopened-lifecycle" });
    await expect(
      Promise.resolve().then(() =>
        h.specs[0]?.onReport?.("A different result.", undefined, {
          responses: [{ requestId: pending.id, responseId: "stale-answer", status: "answered" }],
        }),
      ),
    ).rejects.toThrow("current lifecycle");
    expect(h.inbox.savedResponse("stale-answer")).toBeUndefined();
    // A retransmission of an already saved answer returns the prior result.
    await h.specs[0]?.onReport?.("The full path is verified.", undefined, {
      responses: [response],
    });
    expect(h.inbox.allFor(GM_RECIPIENT)).toHaveLength(1);
    await h.supervisor.steer.steerHelper(taskId, "That question no longer needs an answer.", "gm", {
      response: { mode: "guidance-only", cancel: [pending.id] },
    });
    expect(h.inbox.pendingResponses(taskId)).toEqual([]);
    expect(helper.steer.mock.calls.at(-1)?.[0]).toContain(
      `cancelled response requests ${pending.id}`,
    );
    h.supervisor.disposeAll();
  });

  it.each(["provider", "interrupt"] as const)(
    "does not call a %s-cut turn a missing response",
    async (cut) => {
      const helper = fakeHelper();
      const h = setup(helper);
      const { taskId } = await h.supervisor.intake.commission({
        title: "Find remover",
        intent: intentOf("Find the full path"),
      });
      await tick();
      await h.supervisor.steer.steerHelper(taskId, "What is its full path?", "gm", {
        response: { mode: "expected" },
      });
      if (cut === "provider")
        helper.emit({ type: "turn_failed", taskId, error: "provider unavailable" });
      else await h.supervisor.sessions.interruptHelper(taskId, "interrupt");
      helper.finishPrompt();
      await tick();
      expect(
        h.inbox.allFor(GM_RECIPIENT).filter((row) => row.facts?.kind === "response-missing"),
      ).toEqual([]);
      expect(h.inbox.pendingResponses(taskId)).toHaveLength(1);
      h.supervisor.disposeAll();
    },
  );
});
