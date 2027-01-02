/**
 * Review an earlier task and R11, under docs/managed-policy.md's "A change is
 * applied at once, whichever way it goes": a Studio actions or policy change
 * while a Claude helper's conversation is open takes hold at its next turn,
 * which lets the conversation go with its words unspent, and its reopen
 * starts under the approval as it is now. Drives a real StudioSupervisor
 * through the studio harness (tests/helpers/studioHarness.ts).
 */
import { FULL_ACCESS, type StudioApproval } from "@shared/approvalMode";
import { expect, it } from "vitest";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { studioApprovalNote } from "../pi/piResources";

fakeStudioTimersEachTest();

it("lets a Claude conversation go before its next turn once the studio's approval changes, and reopens it under the new one", async () => {
  const CLAUDE_ID = "0f3a2c1e-5b6d-4e7f-8a9b-0c1d2e3f4a5b";
  const helper = fakeHelper({
    sessionId: CLAUDE_ID,
    resume: { backend: "claude", sessionId: CLAUDE_ID },
  });
  let approval: StudioApproval = FULL_ACCESS;
  const { supervisor, sessionSpecs, inbox } = setup(helper, {
    alsoServes: ["claude"],
    bind: async (accountId) => ({ backend: "claude", accountId: accountId ?? "acct" }),
    studioApproval: () => approval,
  });
  const { taskId } = await supervisor.intake.commission({
    title: "Trim the log",
    intent: intentOf("trim it"),
  });
  await tick();
  await endTurn(helper, taskId);
  expect(sessionSpecs).toHaveLength(1);
  const note = studioApprovalNote("auto");
  expect(sessionSpecs[0]?.instructions.base).not.toContain(note);
  const prompts = helper.promptCalls.length;

  approval = {
    mode: "auto",
    autoReview: { environment: [], allow: [], soft_deny: ["Never push to main"], hard_deny: [] },
  };
  await supervisor.steer.steerHelper(taskId, "carry on");
  await tick();
  // No turn reached the conversation opened under Full access; its words wait unspent.
  expect(helper.promptCalls.length).toBe(prompts);
  expect(helper.dispose).toHaveBeenCalled();
  expect(inbox.allFor(taskId).map((row) => row.text)).toContainEqual(
    expect.stringContaining("carry on"),
  );

  await supervisor.watch.sweepTaskLane(taskId, Date.now());
  await tick();
  await supervisor.watch.sweepTaskLane(taskId, Date.now() + 60_000);
  await tick();
  expect(sessionSpecs).toHaveLength(2);
  expect(sessionSpecs[1]?.instructions.base).toContain(note);
  expect(helper.promptCalls.slice(prompts).join("\n")).toContain("carry on");
});
