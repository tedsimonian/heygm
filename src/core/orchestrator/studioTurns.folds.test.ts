/**
 * When a helper hears that its conversation folded into a summary, past
 * the plain next turn (`studioTurns.test.ts`): a fold inside a running turn,
 * and a fold no input told before the conversation reopened. An earlier task
 * pick 3, and the person's answers on its review: "Send the
 * line into the running turn when it folds" and "Save the untold fold on
 * the task record until it is told".
 */

import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  reboot,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";

fakeStudioTimersEachTest();

const FOLDED = "Your conversation was folded into a summary since your last input";

/** The session's word that it read `text`, as Pi's and Claude's sessions say it. */
const readOf = (text: string) => ({
  type: "input_read" as const,
  textSha256: createHash("sha256").update(text).digest("hex"),
});

async function foldingTask() {
  const saved = join(scratchDir("studio-fold"), "s1.jsonl");
  writeFileSync(saved, "");
  const helper = fakeHelper({ resume: { backend: "pi", sessionFile: saved } });
  const h = setup(helper);
  const { taskId } = await h.supervisor.intake.commission({
    title: "Fix the meter",
    intent: intentOf("Make the press meter count every press."),
  });
  await tick();
  const folds = () => helper.steers.filter((steer) => steer.text.includes(FOLDED));
  return { h, helper, saved, taskId, folds };
}

describe("a fold inside a running turn", () => {
  it.each([
    ["Pi's fold before the turn's next response", "goes-on"],
    ["Claude's fold, which cannot say whether the turn goes on", "unknown"],
  ] as const)(
    "steers the line into the turn once for %s, and the next turn carries none",
    async (_name, turn) => {
      const { h, helper, taskId, folds } = await foldingTask();
      helper.emit({ type: "request_started" });
      helper.emit({ type: "context_compacted", turn });
      await tick();
      expect(folds()).toHaveLength(1);
      expect(folds()[0]?.text).toContain(`tasks (key ${h.tasks.get(taskId)?.key})`);
      // The turn's next request reads it.
      helper.emit(readOf(folds()[0]?.text ?? ""));
      helper.emit({ type: "request_started" });
      helper.finishPrompt();
      await tick();
      await h.supervisor.steer.steerHelper(taskId, "Report when the meter passes.");
      await tick();
      expect(helper.promptCalls.at(-1)).not.toContain(FOLDED);
      expect(folds()).toHaveLength(1);
    },
  );

  it("steers the line ahead of the steers still queued where the session can", async () => {
    const { helper, folds } = await foldingTask();
    const first: string[] = [];
    helper.steerFirst = async (text) => {
      first.push(text);
    };
    helper.emit({ type: "request_started" });
    helper.emit({ type: "context_compacted", turn: "goes-on" });
    await tick();
    expect(first).toHaveLength(1);
    expect(first[0]).toContain(FOLDED);
    expect(folds()).toHaveLength(0);
  });

  // Outside issue #1509: Pi retries an overflow once per input it reads, and
  // a line steered after each retry fold let a turn that never fits fold
  // without end.
  it("steers one line after Pi's retry folds, and tells the next one on the next turn (#1509)", async () => {
    const { h, helper, taskId, folds } = await foldingTask();
    helper.emit({ type: "request_started" });
    helper.emit({ type: "context_compacted", turn: "goes-on", retry: true });
    await tick();
    expect(folds()).toHaveLength(1);
    helper.emit(readOf(folds()[0]?.text ?? ""));
    helper.emit({ type: "request_started" });
    helper.emit({ type: "context_compacted", turn: "goes-on", retry: true });
    await tick();
    expect(folds()).toHaveLength(1);
    helper.finishPrompt();
    await tick();
    await h.supervisor.steer.steerHelper(taskId, "Report when the meter passes.");
    await tick();
    expect(helper.promptCalls.at(-1)).toContain(FOLDED);
  });

  it("steers a retry fold's line again once the helper made a tool call since the last (#1509)", async () => {
    const { helper, taskId, folds } = await foldingTask();
    helper.emit({ type: "request_started" });
    helper.emit({ type: "context_compacted", turn: "goes-on", retry: true });
    await tick();
    helper.emit(readOf(folds()[0]?.text ?? ""));
    helper.emit({ type: "request_started" });
    helper.emit({ type: "tool_start", taskId, callId: "c1", toolName: "bash" });
    helper.emit({ type: "request_started" });
    helper.emit({ type: "context_compacted", turn: "goes-on", retry: true });
    await tick();
    expect(folds()).toHaveLength(2);
  });

  it("tells the line on the next turn when a request began before the steer was taken and the turn ended without it", async () => {
    const { h, helper, taskId, folds } = await foldingTask();
    helper.emit({ type: "request_started" });
    await h.supervisor.steer.steerHelper(taskId, "Count the long presses too.");
    await tick();
    helper.emit({ type: "request_started" });
    helper.holdSteers();
    helper.emit({ type: "context_compacted", turn: "goes-on" });
    await tick();
    expect(folds()).toHaveLength(1);
    // Pi's retry after the fold, or Claude's next step, began before the
    // queued line was taken; the turn then ends with it untaken.
    helper.emit({ type: "request_started" });
    helper.finishPrompt();
    await tick();
    await h.supervisor.steer.steerHelper(taskId, "Report when the meter passes.");
    await tick();
    const next = helper.promptCalls.at(-1) ?? "";
    expect(next.split(FOLDED)).toHaveLength(2);
    expect(next).not.toContain("Count the long presses too.");
  });

  it("leaves a fold after the turn's last request to the next turn, steering nothing", async () => {
    const { h, helper, taskId, folds } = await foldingTask();
    helper.emit({ type: "request_started" });
    helper.emit({ type: "context_compacted" });
    await tick();
    expect(folds()).toHaveLength(0);
    helper.finishPrompt();
    await tick();
    await h.supervisor.steer.steerHelper(taskId, "Report when the meter passes.");
    await tick();
    expect(helper.promptCalls.at(-1)).toContain(FOLDED);
  });

  it("tells a steered line no request took on the next turn, never handing it back as guidance", async () => {
    const { h, helper, taskId, folds } = await foldingTask();
    helper.emit({ type: "request_started" });
    // The GM's steer reached the running turn and was read.
    await h.supervisor.steer.steerHelper(taskId, "Count the long presses too.");
    await tick();
    helper.emit({ type: "request_started" });
    // The turn takes no further steer before it ends.
    helper.holdSteers();
    helper.emit({ type: "context_compacted", turn: "goes-on" });
    await tick();
    expect(folds()).toHaveLength(1);
    helper.finishPrompt();
    await tick();
    await h.supervisor.steer.steerHelper(taskId, "Report when the meter passes.");
    await tick();
    const next = helper.promptCalls.at(-1) ?? "";
    expect(next.split(FOLDED)).toHaveLength(2);
    expect(next).toContain("Report when the meter passes.");
    // The read steer is not mistaken for the untaken line and served again.
    expect(next).not.toContain("Count the long presses too.");
  });
});

describe("a fold no input told before the conversation reopened", () => {
  it("is told once on the first turn after the reopen, as weighed before it, and not on the turn after it", async () => {
    const { h, helper, saved, taskId } = await foldingTask();
    helper.emit({ type: "request_started" });
    // Pi's fold after the turn's last request: the next input would tell it.
    helper.emit({ type: "context_compacted" });
    helper.finishPrompt();
    await tick();
    await h.supervisor.disposeAll();

    const boot = fakeHelper({ resume: { backend: "pi", sessionFile: saved } });
    const fresh = reboot(
      h,
      vi.fn(async () => boot),
    );
    // A line's order is weighed before the conversation opens (`candidateFrameBytes`), with the
    // fold line the reopen then tells.
    const weighed = fresh.sessions.foldToTellOnOpen(taskId) ?? "";
    expect(weighed).toContain(FOLDED);
    await fresh.steer.steerHelper(taskId, "Carry on with the meter.");
    await tick();
    const first = boot.promptCalls.at(-1) ?? "";
    expect(first).toContain(weighed);
    expect(first).toContain(saved);
    boot.emit({ type: "request_started" });
    boot.finishPrompt();
    await tick();
    await fresh.steer.steerHelper(taskId, "Report when the meter passes.");
    await tick();
    expect(boot.promptCalls.at(-1)).not.toContain(FOLDED);
    await fresh.disposeAll();
  });

  it("is not told again after a reopen once a turn before it read the line", async () => {
    const { h, helper, saved, taskId } = await foldingTask();
    helper.emit({ type: "request_started" });
    helper.emit({ type: "context_compacted" });
    helper.finishPrompt();
    await tick();
    await h.supervisor.steer.steerHelper(taskId, "Count the long presses too.");
    await tick();
    expect(helper.promptCalls.at(-1)).toContain(FOLDED);
    helper.emit({ type: "request_started" });
    helper.finishPrompt();
    await tick();
    await h.supervisor.disposeAll();

    const boot = fakeHelper({ resume: { backend: "pi", sessionFile: saved } });
    const fresh = reboot(
      h,
      vi.fn(async () => boot),
    );
    expect(fresh.sessions.foldToTellOnOpen(taskId)).toBeUndefined();
    await fresh.steer.steerHelper(taskId, "Carry on with the meter.");
    await tick();
    expect(boot.promptCalls.at(-1)).not.toContain(FOLDED);
    await fresh.disposeAll();
  });

  it("is not told to a conversation that started over", async () => {
    const { h, helper, taskId } = await foldingTask();
    helper.emit({ type: "request_started" });
    helper.emit({ type: "context_compacted" });
    helper.finishPrompt();
    await tick();
    await h.supervisor.disposeAll();

    // The reopen could not open the old conversation and began a new one.
    const other = join(scratchDir("studio-fold"), "s2.jsonl");
    writeFileSync(other, "");
    const boot = fakeHelper({
      sessionId: "s2",
      resume: { backend: "pi", sessionFile: other },
    });
    const fresh = reboot(
      h,
      vi.fn(async () => boot),
    );
    await fresh.steer.steerHelper(taskId, "Carry on with the meter.");
    await tick();
    expect(boot.promptCalls.at(-1)).not.toContain(FOLDED);
    await fresh.disposeAll();
  });
});
