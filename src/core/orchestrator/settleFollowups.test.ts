/**
 * The rows a merge card carries for the follow-ups filed under its task
 * (`SettleFacts.followupNotice`, docs/task-graph.md): each row's word from
 * the record's links, status and start policy, and its hover sentence.
 * Each case drives a real StudioSupervisor through the studio harness
 * (tests/helpers/studioHarness.ts) and reads the card it puts up.
 */

import { describe, expect, it } from "vitest";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  SETTLE_MERGE,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { seedDelivery } from "../../../tests/helpers/taskDelivery";
import type { HelperSpec } from "./studioSession";

fakeStudioTimersEachTest();

describe("the follow-up rows on a merge card", () => {
  it("a settle card names the follow-ups filed under its task", async () => {
    const helper = fakeHelper();
    const { supervisor, specs, cards, tasks } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Fix the keychain prompt",
      intent: intentOf("fix the keychain thing"),
    });
    await tick();
    const spec = specs[0] as HelperSpec;
    spec.onFollowup?.({ title: "Flaky meter test", goal: "g", why: "w" });
    spec.onFollowup?.({ title: "Rotate the signing key", goal: "g", why: "w", blocksMe: true });
    spec.onFollowup?.({ title: "Continue: show it in Settings", goal: "g", why: "w" });
    spec.onFollowup?.({ title: "Retry the upload later", goal: "g", why: "w" });
    spec.onFollowup?.({ title: "Ship the docs page", goal: "g", why: "w" });
    const filed = (prefix: string) =>
      tasks.graph.discoveredFrom(taskId).find((t) => t.title.startsWith(prefix))?.id ?? "";
    // A studio filing waits on request, so this one waits for this merge and
    // then for the person's Start.
    tasks.graph.link(taskId, filed("Continue"), "blocks", "host");
    // Queued by its start policy, held so nothing starts it during the test.
    for (const queued of ["Retry", "Ship"]) {
      tasks.placement.setGate(filed(queued), { kind: "at-time", until: Date.now() + 60_000 });
      tasks.updateFields(filed(queued), { startPolicy: "when-ready" }, "host");
    }
    tasks.graph.link(taskId, filed("Ship"), "blocks", "host");
    tasks.updateFields(filed("Flaky"), { verdict: "Worth a look after the meter rewrite." }, "gm");
    helper.finishPrompt();
    await tick();
    supervisor.addGmCard({
      requiredActions: [],
      taskId,
      title: "Settle",
      body: "<p>Pick the course to take.</p><p>Both keep the helpers on schedule.</p>",
      actions: [{ id: "land", label: "Land locally", default: true, effect: SETTLE_MERGE }],
    });
    await tick();
    const body = cards().find((card) => card.taskId === taskId && card.actions.length > 0)?.body;
    expect(body).toContain("Filed while working on this");
    const rows = [
      ...(body ?? "").matchAll(
        /data-followup="(\w+)" title="([^"]*)"><span[^>]*>([^<]*)<\/span><span[^>]*>[^<]*<\/span><span[^>]*>(?:<svg[\s\S]*?<\/svg>)?([^<]*)</g,
      ),
    ];
    // Must close first leads, whatever the filing order. A follow-up waiting
    // for this merge reads its start policy: on request it waits
    // for your Start after the merge, when ready it starts. Then the Tasks
    // panel's own words: queued before backlog.
    expect(rows.map((row) => [row[1], row[3], row[4]])).toEqual([
      ["hold", "SCR-3", "must close first"],
      ["after", "SCR-6", "starts once this merges"],
      ["deferred", "SCR-4", "after this merges, waits for your Start"],
      ["queued", "SCR-5", "queued"],
      ["backlog", "SCR-2", "backlog"],
    ]);
    // Each studio filing's hover adds where it stands with the GM, as
    // its Backlog wait does: unread, or the GM's verdict (#690).
    const titles = Object.fromEntries(rows.map((row) => [row[3], row[2]]));
    expect(titles["SCR-4"]).toBe(
      "It waits for this to merge, then for your Start. It does not hold this merge up. Your GM has not looked at it yet.",
    );
    expect(titles["SCR-2"]).toBe(
      "It waits for your word to start. It does not hold this merge up. Your GM’s verdict: Worth a look after the meter rewrite.",
    );
    // A when-ready filing has no filing state, so its hover adds nothing.
    expect(titles["SCR-6"]).toBe(
      "It waits for this to merge, then starts. It does not hold this merge up.",
    );
    expect(body).toContain("Flaky meter test");
    // A card with no settle action says nothing: this is a landing decision.
    supervisor.addGmCard({
      taskId,
      title: "Something else",
      body: "<p>Pick the course to take.</p><p>Both keep the helpers on schedule.</p>",
      actions: [{ id: "keep-going", label: "Keep going", default: true }],
    });
    await tick();
    expect(cards().find((card) => card.title === "Something else")?.body).not.toContain(
      "Filed while working on this",
    );
  });

  it("a settle card reads a filed wait the person's words passed as free, as the close gate does", async () => {
    // The row reads the wait the way the close gate, the board's
    // flag and Blocked by do, so once the person's recorded override passes
    // it, the card stops saying the follow-up must close before this merge.
    const helper = fakeHelper();
    const { supervisor, specs, cards, tasks } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Fix the keychain prompt",
      intent: intentOf("fix the keychain thing"),
    });
    await tick();
    (specs[0] as HelperSpec).onFollowup?.({
      title: "Rotate the signing key",
      goal: "g",
      why: "w",
      blocksMe: true,
    });
    helper.finishPrompt();
    await tick();
    const offer = async () => {
      supervisor.addGmCard({
        id: "settle",
        requiredActions: [],
        taskId,
        title: "Settle",
        body: "<p>Pick the course to take.</p><p>Both keep the helpers on schedule.</p>",
        actions: [{ id: "land", label: "Land locally", default: true, effect: SETTLE_MERGE }],
      });
      await tick();
      const body =
        cards().find((card) => card.taskId === taskId && card.actions.length > 0)?.body ?? "";
      return [...body.matchAll(/data-followup="(\w+)"/g)].map((row) => row[1]);
    };
    expect(await offer()).toEqual(["hold"]);
    expect(tasks.graph.blockerRefusal(taskId)).toBeDefined();
    seedDelivery(tasks, taskId, {
      override: { words: "merge it, the key can wait", holds: ["waits"], until: "task", at: 1 },
    });
    expect(tasks.graph.blockerRefusal(taskId)).toBeUndefined();
    expect(await offer()).toEqual(["backlog"]);
  });
});
