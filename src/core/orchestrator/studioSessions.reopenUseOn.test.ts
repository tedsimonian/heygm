/**
 * The person's account Use on ask (docs/subscriptions-tab.md, "Use on"), at
 * a helper's open conversation: a limit saved while it is open takes hold
 * at its next turn and its reopen, on this Mac. Each case drives a real
 * StudioSupervisor through the studio harness (tests/helpers/studioHarness.ts).
 */
import { placementUseOnWait } from "@shared/placement";
import { expect, it } from "vitest";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import type { AccountAttachment } from "./studioSupervisorOptions";

fakeStudioTimersEachTest();

// The person's account Use on ask (docs/subscriptions-tab.md, "Use on"):
// a limit saved while a conversation is open takes hold at its next turn,
// which runs on no account that now leaves its project out.
it("lets an open conversation go before its next turn once its account's Use on leaves the project out, and its reopen waits naming the project", async () => {
  const codex = { provider: "openai-codex", id: "gpt-5.5" };
  const helper = fakeHelper({ model: codex });
  let allowed = true;
  let checks = 0;
  let allowedChecks: number | undefined;
  // As `AccountSelector.reselectForResume` answers once Use on leaves the project its only
  // serving account: no account, and Use on named as why.
  const accounts: AccountAttachment = {
    selectForSpawn: () => "acct_work",
    reselectForResume: (_taskId, accountId) =>
      allowed
        ? { ...(accountId ? { accountId } : {}), changed: false }
        : { changed: true, leftOut: true },
    labelOf: () => "Work",
    allowsTask: () => {
      checks += 1;
      return allowed && (allowedChecks === undefined || checks <= allowedChecks);
    },
  };
  const { supervisor, specs, tasks, inbox, events } = setup(helper, {
    accounts,
    routedModel: codex,
  });
  const { taskId } = await supervisor.intake.commission({
    title: "Trim the log",
    intent: intentOf("trim it"),
  });
  await tick();
  await endTurn(helper, taskId);
  const project = tasks.get(taskId)?.projectId ?? "";
  expect(project).not.toBe("");
  const prompts = helper.promptCalls.length;

  allowed = false;
  await supervisor.steer.steerHelper(taskId, "carry on");
  await tick();
  // No turn reached the account, its conversation is let go, and the words wait unspent.
  expect(helper.promptCalls.length).toBe(prompts);
  expect(helper.dispose).toHaveBeenCalled();
  expect(inbox.allFor(taskId).map((row) => row.text)).toContainEqual(
    expect.stringContaining("carry on"),
  );
  // Letting go says no wait yet; the lane's reopen finds no account the project allows,
  // opens nothing, and says the Use on wait once.
  const said = () =>
    events.flatMap((event) =>
      event.type === "gm_note" && event.taskId === taskId ? [event.text] : [],
    );
  expect(said()).toEqual([]);
  await supervisor.watch.sweepTaskLane(taskId, Date.now());
  await tick();
  await supervisor.watch.sweepTaskLane(taskId, Date.now());
  await tick();
  expect(specs).toHaveLength(1);
  expect(said()).toEqual([`"Trim the log": ${placementUseOnWait(project).words}`]);

  // Its account allows the project again: the lane reopens it and the words reach it.
  allowed = true;
  await supervisor.watch.sweepTaskLane(taskId, Date.now());
  await tick();
  expect(specs).toHaveLength(2);
  await supervisor.watch.sweepTaskLane(taskId, Date.now() + 60_000);
  await tick();
  expect(helper.promptCalls.slice(prompts).join("\n")).toContain("carry on");
  await endTurn(helper, taskId);

  // A limit saved after the turn's first check, while it reads its review, still keeps the
  // turn off the account: the second check, just before the words are handed over, lets it go.
  const reopened = helper.promptCalls.length;
  allowedChecks = checks + 1;
  await supervisor.steer.steerHelper(taskId, "and the docs");
  await tick();
  expect(helper.promptCalls.length).toBe(reopened);
  expect(inbox.allFor(taskId).map((row) => row.text)).toContainEqual(
    expect.stringContaining("and the docs"),
  );
  // That turn had begun, so it ends: the task is idle, not left running.
  expect(tasks.get(taskId)?.activity).toBe("idle");
});

// The same ask: a conversation let go for Use on reopens on a sibling its project allows,
// and no line tells the person to change Settings when the task carries on.
it("reopens a conversation let go for Use on on an allowed sibling, saying no wait", async () => {
  const codex = { provider: "openai-codex", id: "gpt-5.5" };
  const helper = fakeHelper({ model: codex });
  let limited = false;
  const accounts: AccountAttachment = {
    selectForSpawn: () => "acct_work",
    reselectForResume: (_taskId, accountId) =>
      limited
        ? { accountId: "acct_home", changed: true }
        : { ...(accountId ? { accountId } : {}), changed: false },
    labelOf: (accountId) => (accountId === "acct_home" ? "Home" : "Work"),
    allowsTask: (accountId) => !limited || accountId !== "acct_work",
  };
  const { supervisor, sessionSpecs, events, tasks } = setup(helper, {
    accounts,
    routedModel: codex,
  });
  const { taskId } = await supervisor.intake.commission({
    title: "Trim the log",
    intent: intentOf("trim it"),
  });
  await tick();
  await endTurn(helper, taskId);
  const prompts = helper.promptCalls.length;

  limited = true;
  await supervisor.steer.steerHelper(taskId, "carry on");
  await tick();
  expect(helper.promptCalls.length).toBe(prompts);
  await supervisor.watch.sweepTaskLane(taskId, Date.now());
  await tick();
  await supervisor.watch.sweepTaskLane(taskId, Date.now() + 60_000);
  await tick();
  expect(sessionSpecs.at(-1)?.binding).toMatchObject({ accountId: "acct_home" });
  expect(helper.promptCalls.slice(prompts).join("\n")).toContain("carry on");
  const notes = events.flatMap((event) =>
    event.type === "gm_note" && event.taskId === taskId ? [event.text] : [],
  );
  const project = tasks.get(taskId)?.projectId ?? "";
  expect(notes).not.toContain(`"Trim the log": ${placementUseOnWait(project).words}`);
});
