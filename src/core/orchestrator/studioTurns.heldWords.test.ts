/**
 * A helper's retry after its provider failed the turn (issue #703: each
 * retry of a provider-failed turn appended the same handoff to the
 * conversation again, until it reached about 390 turns and 154 MB and the
 * app ran out of memory building one request). The expected behavior is the
 * approved fix's (docs/inbox.md, "The honest retry"): a retry does not add
 * the words its conversation already holds, it says the provider failed the
 * last turn in their place, rows that arrived since go as usual, and a
 * conversation that never heard the words gets them whole (ten failures with
 * a real Pi session: studioTurns.heldWords.realSession.test.ts). Each case drives
 * a real StudioSupervisor through the studio harness (tests/helpers/studioHarness.ts),
 * playing the session's reads as a real session reports them (`input_read`).
 */
import { expect, it, vi } from "vitest";
import {
  type FakeHelper,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  readPrompt,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { PROVIDER_FAILED_RETRY_LINE } from "./wakes";

fakeStudioTimersEachTest();

const GOAL = "read every log part and report";
const GUIDANCE = "include the second log folder too";
/** An outage as Codex words it: no refusal, so the honest retry backs off forever. */
const OUTAGE = "Codex error: An error occurred while processing your request. Please try again.";

/** The provider fails the running turn after the conversation took its input. */
async function failAtProvider(helper: FakeHelper, taskId: string): Promise<void> {
  helper.emit({ type: "turn_failed", taskId, error: OUTAGE });
  helper.emit({ type: "turn_end", taskId });
  helper.finishPrompt();
  await tick();
}

/** Longer than the honest retry's longest backoff, then the lane's sweep the minute ticker runs. */
async function waitOutRetry(supervisor: ReturnType<typeof setup>["supervisor"]): Promise<void> {
  await vi.advanceTimersByTimeAsync(16 * 60_000);
  await supervisor.watch.sweepInbox(Date.now());
  await tick();
}

const carrying = (prompts: readonly string[], words: string) =>
  prompts.filter((prompt) => prompt.includes(words));

it("sends whole the rows the conversation never read, beside the line for those it holds", async () => {
  const helper = fakeHelper();
  const { supervisor } = setup(helper);
  const { taskId } = await supervisor.intake.commission({
    title: "Read the big logs",
    intent: intentOf(GOAL),
  });
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
  // The guidance arrives while the turn runs, and no request takes it before the provider fails.
  helper.holdSteers();
  readPrompt(helper);
  await supervisor.steer.steerHelper(taskId, GUIDANCE);
  await failAtProvider(helper, taskId);
  await waitOutRetry(supervisor);
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(2));
  const retry = helper.promptCalls[1] ?? "";
  expect(retry).toContain(PROVIDER_FAILED_RETRY_LINE);
  expect(retry).toContain(GUIDANCE);
  expect(retry).not.toContain(GOAL);

  // That retry's conversation now holds both: the next one carries neither.
  readPrompt(helper);
  await failAtProvider(helper, taskId);
  await waitOutRetry(supervisor);
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(3));
  expect(helper.promptCalls[2]).toContain(PROVIDER_FAILED_RETRY_LINE);
  expect(carrying(helper.promptCalls, GOAL)).toHaveLength(1);
  expect(carrying(helper.promptCalls, GUIDANCE)).toHaveLength(1);
});

it("sends the words again whole when the conversation never read the failed prompt", async () => {
  const helper = fakeHelper();
  const { supervisor } = setup(helper);
  const { taskId } = await supervisor.intake.commission({
    title: "Read the big logs",
    intent: intentOf(GOAL),
  });
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
  await failAtProvider(helper, taskId);
  await waitOutRetry(supervisor);
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(2));
  expect(helper.promptCalls[1]).toContain(GOAL);
  expect(helper.promptCalls[1]).not.toContain(PROVIDER_FAILED_RETRY_LINE);
});

it("gives a fresh conversation the words its full one held", async () => {
  const helper = fakeHelper();
  const fresh = fakeHelper({
    sessionId: "s2",
    resume: { backend: "pi", sessionFile: "/tmp/s2.jsonl" },
  });
  const { supervisor } = setup(helper, { helpers: [fresh] });
  const { taskId } = await supervisor.intake.commission({
    title: "Read the big logs",
    intent: intentOf(GOAL),
  });
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
  readPrompt(helper);
  await failAtProvider(helper, taskId);
  await waitOutRetry(supervisor);
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(2));
  expect(helper.promptCalls[1]).not.toContain(GOAL);
  // The retry meets the model's context limit: the helper goes on in a fresh conversation.
  readPrompt(helper);
  helper.emit({
    type: "turn_failed",
    taskId,
    error: "This request exceeds the context window.",
    contextOverflow: true,
  });
  helper.emit({ type: "turn_end", taskId });
  helper.finishPrompt();
  await tick();
  await vi.waitFor(() => expect(fresh.promptCalls).toHaveLength(1));
  expect(fresh.promptCalls[0]).toContain(GOAL);
  expect(fresh.promptCalls[0]).not.toContain(PROVIDER_FAILED_RETRY_LINE);
});

it("keeps the brief's words held when the guidance's own turn fails during the brief's backoff", async () => {
  const helper = fakeHelper();
  const { supervisor } = setup(helper);
  const { taskId } = await supervisor.intake.commission({
    title: "Read the big logs",
    intent: intentOf(GOAL),
  });
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
  readPrompt(helper);
  await failAtProvider(helper, taskId);
  // The brief now waits out its own backoff; the guidance is due at once and runs alone.
  await supervisor.steer.steerHelper(taskId, GUIDANCE);
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(2));
  expect(helper.promptCalls[1]).toContain(GUIDANCE);
  expect(helper.promptCalls[1]).not.toContain(GOAL);
  readPrompt(helper);
  // The brief comes due while the guidance's turn runs: its words are held, so no steer carries them.
  await vi.advanceTimersByTimeAsync(5 * 60_000);
  await supervisor.watch.sweepInbox(Date.now());
  await tick();
  expect(helper.steers.filter((steer) => steer.text.includes(GOAL))).toEqual([]);
  await failAtProvider(helper, taskId);
  await waitOutRetry(supervisor);
  await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(3));
  expect(helper.promptCalls[2]).toContain(PROVIDER_FAILED_RETRY_LINE);
  expect(helper.promptCalls[2]).not.toContain(GOAL);
  expect(helper.promptCalls[2]).not.toContain(GUIDANCE);
});
