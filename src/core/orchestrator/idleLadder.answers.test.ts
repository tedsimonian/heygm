import type { Card } from "@shared/cards";
import { describe, expect, it, vi } from "vitest";
import {
  idleLadderHarness,
  settle,
  wakesThroughInbox,
} from "../../../tests/helpers/idleLadderHarness";
import {
  askedOn,
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
} from "../../../tests/helpers/studioHarness";

// What the product spawns runs at this run's own priority, as in the idle
// ladder's other files (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeStudioTimersEachTest();

// A finished answer's report wakes the GM once per task, not once
// per reply, and an open decision keeps it on the person's turn
// (docs/report-sort.md rows 1f and 1).
describe("a finished answer's one wake", () => {
  const { clockedSetup } = idleLadderHarness();

  // A review: an open decision keeps a finished report on row 1
  // with no wake, so its receipt promises no read by the GM.
  it("a finished report beside its own open decision wakes nobody and its receipt promises no read", async () => {
    const helper = fakeHelper();
    const { supervisor, ops, sorts, specs } = wakesThroughInbox(clockedSetup(helper));
    const { taskId } = await supervisor.intake.commission({
      title: "Release",
      intent: intentOf("cut the release"),
    });
    await settle();
    specs[0]?.onCard?.({
      title: "Publish version 1.2?",
      body: "<p>Version 1.2 is built and ready to publish.</p>",
      actions: [
        { id: "publish", label: "Publish", default: true },
        { id: "wait", label: "Not now" },
      ],
    });
    await settle();
    const opsBefore = ops.length;
    const receipt = specs[0]?.onReport?.("Version 1.2 is ready to publish.", undefined, {
      finished: true,
    });
    expect(receipt).toContain("finished does not close your task while it is up");
    expect(receipt).not.toContain("the GM reads a finish once");
    await endTurn(helper, taskId);
    expect(sorts.at(-1)).toEqual({ taskId, verdict: "routine", rule: "person-card" });
    expect(ops.slice(opsBefore)).toEqual([]);
  });

  // A review: a saved answer waits for Done on every report, so
  // its once-per-task wake must hold for later reports that do
  // not repeat finished, too.
  it("a saved answer wakes the GM once, and later reports under it wake nobody", async () => {
    const helper = fakeHelper();
    const { supervisor, ops, sorts, specs, tasks } = wakesThroughInbox(clockedSetup(helper));
    const { taskId } = await supervisor.intake.commission({
      title: "Release check",
      intent: { ...intentOf("check the release page"), constraints: [{ kind: "read-only" }] },
    });
    await settle();
    expect(tasks.get(taskId)?.shape).toMatchObject({ deliverable: "answer" });
    specs[0]?.onCard?.({
      title: "The release page lists 1.2",
      body: "<p>The release page lists version 1.2 with its date.</p>",
      actions: [],
      answering: true,
    });
    await settle();
    specs[0]?.onReport?.("The release page lists 1.2.", undefined, { finished: true });
    await endTurn(helper, taskId);
    const note = supervisor.cards.answerNoteForTask(taskId) as Card;
    expect(note).toBeDefined();
    expect(sorts.at(-1)).toEqual({ taskId, verdict: "person", rule: "answer-up" });
    const answerWakes = () =>
      ops.filter((line) => line.includes("saved answer waits for the user's Done"));
    expect(answerWakes()).toHaveLength(1);

    for (const [question, answer] of [
      ["which date?", "It lists October 20."],
      ["is the link right?", "The link opens the 1.2 page."],
    ]) {
      supervisor.cardActions.replyToCard(note.id, question as string);
      await settle();
      specs[0]?.onReply?.({
        cardId: note.id,
        text: answer as string,
        answersMessage: askedOn(supervisor, note.id),
      });
      specs[0]?.onReport?.(answer as string);
      await endTurn(helper, taskId);
      expect(sorts.at(-1)).toEqual({ taskId, verdict: "routine", rule: "person-card" });
    }
    expect(answerWakes()).toHaveLength(1);
  });
});
