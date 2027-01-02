/**
 * The "still moving" witness as `StudioFacts.servesTurn` reads it
 * (docs/report-sort.md, docs/inbox.md): only lane rows a turn would serve,
 * due or tried inside `SERVABLE_BOUND_MS`, keep a report quiet. The intent
 * is an earlier task: a policy notice the builder had already heard sat on
 * its lane for 31 hours, and the witness read it as guidance still coming,
 * so neither the report sort nor the idle ladder ever woke the GM.
 * Each case drives a real StudioSupervisor through the studio harness
 * (tests/helpers/studioHarness.ts).
 */

import { describe, expect, it, vi } from "vitest";
import { idleLadderHarness, idleWakes, minutes } from "../../../tests/helpers/idleLadderHarness";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { INBOX_BACKOFF_MS } from "../storage/inboxStore";
import { IDLE_NUDGE_TEXT } from "./idleWakes";
import { SERVABLE_BOUND_MS } from "./studioFacts";

fakeStudioTimersEachTest();

describe("StudioFacts.servesTurn", () => {
  async function idleTask() {
    const helper = fakeHelper();
    const harness = setup(helper);
    const { taskId } = await harness.supervisor.intake.commission({
      title: "Careful change",
      intent: intentOf("Build the change"),
    });
    await tick();
    return { ...harness, helper, taskId };
  }

  it("does not read a policy notice alone as the helper still moving", async () => {
    const { supervisor, tasks, inbox, helper, ops, sorts, taskId } = await idleTask();
    tasks.updateFields(taskId, { policies: { rigor: "reviewed" } }, "gm");
    const record = tasks.get(taskId);
    const policies = tasks.policiesOf(record);
    if (!record || !policies) throw new Error("The commissioned task has no policies");
    helper.emit({ type: "assistant_delta", taskId, text: "Committed; ready for review." });
    inbox.enqueue(taskId, {
      facts: {
        kind: "task-policies-changed",
        task: { id: taskId, key: record.key, title: record.title },
        policies,
      },
    });
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    // The notice is still on the lane, and the report woke the GM.
    expect(inbox.allFor(taskId).map((row) => row.facts?.kind)).toEqual(["task-policies-changed"]);
    expect(supervisor.facts.servesTurn(taskId, Date.now())).toBe(false);
    expect(sorts.at(-1)).toEqual({ taskId, verdict: "person", rule: "stopped" });
    expect(ops.filter((line) => line.includes("reported on task"))).toHaveLength(1);
  });

  it("counts guidance a turn would serve only while it is due or tried inside the bound", async () => {
    const { supervisor, inbox, helper, taskId } = await idleTask();
    helper.finishPrompt();
    await tick();
    // No tick after this: the sweep would serve the row at once.
    const created = Date.now();
    const id = inbox.enqueue(taskId, "Open the Careful code review before you report again.");
    expect(supervisor.facts.servesTurn(taskId, created)).toBe(true);
    expect(supervisor.facts.servesTurn(taskId, created + SERVABLE_BOUND_MS - 1)).toBe(true);
    expect(supervisor.facts.servesTurn(taskId, created + SERVABLE_BOUND_MS)).toBe(false);

    // Tried again 20 minutes on and refused by the provider: it waits out
    // its backoff and counts until the bound has passed since it fell due.
    const tried = created + 20 * 60_000;
    vi.setSystemTime(tried);
    inbox.markDelivered([id]);
    inbox.releaseAfterProviderFailure([id]);
    expect(supervisor.facts.servesTurn(taskId, tried + 60_000)).toBe(true);
    const due = tried + (INBOX_BACKOFF_MS[0] ?? 0);
    expect(supervisor.facts.servesTurn(taskId, due + SERVABLE_BOUND_MS - 1)).toBe(true);
    expect(supervisor.facts.servesTurn(taskId, due + SERVABLE_BOUND_MS)).toBe(false);
  });

  // An earlier task measured the presentation refresh decoding every leftover on a
  // started task's lane only for this witness to drop it.
  it("reads off the lane only the rows inside the bound, never the leftovers before it", async () => {
    const { supervisor, inbox, helper, taskId } = await idleTask();
    helper.finishPrompt();
    await tick();
    for (const words of ["Rebase first.", "Then run the gate.", "Then report."])
      inbox.enqueue(taskId, words);
    vi.setSystemTime(Date.now() + SERVABLE_BOUND_MS + 60_000);
    const fresh = inbox.enqueue(taskId, "Open the Careful code review before you report again.");
    const read = vi.spyOn(inbox, "deliverable");
    expect(supervisor.facts.servesTurn(taskId, Date.now())).toBe(true);
    expect(read.mock.results.map((result) => result.value)).toEqual([
      [expect.objectContaining({ id: fresh })],
    ]);
  });
});

// The approved earlier task plan: with only a notice on the lane "the stall
// steps climb (nudge at 10 minutes, wake at 20, stall card at step 3)".
describe("the idle ladder behind a notice alone", () => {
  const { stopped } = idleLadderHarness();

  it("reminds the helper at 10 idle minutes and wakes the GM at 20", async () => {
    const { tasks, inbox, helper, ops, sorts, taskId, at } = await stopped();
    const record = tasks.get(taskId);
    const policies = tasks.policiesOf(record);
    if (!record || !policies) throw new Error("The commissioned task has no policies");
    inbox.enqueue(taskId, {
      facts: {
        kind: "task-policies-changed",
        task: { id: taskId, key: record.key, title: record.title },
        policies,
      },
    });
    const promptsBefore = helper.promptCalls.length;

    await at(minutes(10) - 1);
    expect(helper.promptCalls).toHaveLength(promptsBefore);
    await at(minutes(10));
    // The nudge's turn serves the notice with it; that turn is still the
    // ladder acting, so the episode goes on.
    expect(helper.promptCalls.at(-1)).toContain(IDLE_NUDGE_TEXT);
    expect(sorts.at(-1)).toEqual({ taskId, verdict: "routine", rule: "idle-nudge" });
    await endTurn(helper, taskId);
    expect(inbox.allFor(taskId)).toEqual([]);
    expect(idleWakes(ops)).toHaveLength(0);

    await at(minutes(20) - 1);
    expect(idleWakes(ops)).toHaveLength(0);
    await at(minutes(20));
    expect(idleWakes(ops)).toHaveLength(1);
    expect(sorts.at(-1)).toEqual({ taskId, verdict: "person", rule: "idle-wake" });
  });
});
