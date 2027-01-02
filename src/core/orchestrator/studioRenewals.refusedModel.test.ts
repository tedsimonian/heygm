/**
 * A model the plan leaves out (docs/quota.md, "A model the plan leaves
 * out"): the first refusal stops the retries and tells the GM the one way on,
 * and a move to a model that costs more waits for the user's yes. Each case
 * drives a real supervisor over the real router.
 */
import type { CutOff } from "@shared/authFailure";
import { offeringKey } from "@shared/modelSlots";
import { describe, expect, it, vi } from "vitest";
import { failTurn, settle } from "../../../tests/helpers/idleLadderHarness";
import { grok, sol, sonnet } from "../../../tests/helpers/levelPool";
import { startedOnGrok } from "../../../tests/helpers/startedOnGrok";
import { type FakeHelper, fakeStudioTimersEachTest } from "../../../tests/helpers/studioHarness";
import { createTaskTools } from "../pi/taskTools";
import { piToolsOf } from "../pi/toolSpec";
import { type GmTaskToolsHost, gmTaskTools } from "./gmTaskTools";

fakeStudioTimersEachTest();

const WORDS = "The model is not supported on this plan.";

/** A task whose account has just said it may not use the task's model. */
async function refused(options: { dearer?: boolean } = {}) {
  const noted: [string, CutOff][] = [];
  const h = await startedOnGrok({
    noteCutOff: (account, cutOff) => void noted.push([account, cutOff]),
    serveability: {
      cutOff: () => undefined,
      providerName: () => "xAI",
      refusesModel: (account, model) =>
        noted.some(([id, cutOff]) => id === account && cutOff.model === model),
    },
    costsMore: () => options.dearer === true,
  });
  // The account no longer offers it, so routing does not find it.
  h.left.set(offeringKey(grok), 0);
  const helper = h.opened[0] as FakeHelper;
  await failTurn(helper, h.taskId, WORDS, { cutOff: { class: "refused", model: grok.id } });
  await settle();
  return { ...h, helper, noted };
}

describe("a model the plan leaves out", () => {
  it("is kept on the account, and the first refusal tells the GM the one way on", async () => {
    const h = await refused();
    expect(h.noted).toEqual([["acct-grok", { class: "refused", model: grok.id }]]);
    expect(h.helper.promptCalls).toHaveLength(1);
    expect(h.inbox.stuck(h.taskId)).toBeDefined();
    const told = h.ops.filter((line) => line.includes("its account may not use"));
    expect(told).toHaveLength(1);
    expect(told[0]).toContain(`may not use ${grok.id}`);
    expect(told[0]).toContain("unstick move, to move it to");
    expect(told[0]).not.toContain("costs more");
  });

  it("moves at once to a model that costs no more", async () => {
    const h = await refused();
    expect(await h.supervisor.turns.unstick(h.taskId, "move")).toMatchObject({ ok: true });
    await vi.waitFor(() => expect(h.tasks.get(h.taskId)?.model).toBe(offeringKey(sol)));
    expect(h.inbox.stuck(h.taskId)).toBeUndefined();
  });

  it("asks the user before a model that costs more, and goes on with their yes", async () => {
    const h = await refused({ dearer: true });
    const told = h.ops.find((line) => line.includes("its account may not use"));
    expect(told).toContain("which costs more, so ask the user on a card first");

    const first = await h.supervisor.turns.unstick(h.taskId, "move");
    expect(first.ok).toBe(false);
    expect(first.text).toContain("costs more than the model");
    expect(first.text).toContain("Ask the user on a card");
    await settle();
    expect(h.tasks.get(h.taskId)?.model).toBe(offeringKey(grok));
    expect(h.opens).toHaveLength(1);

    const agreed = await h.supervisor.turns.unstick(h.taskId, "move", undefined, true);
    expect(agreed.ok).toBe(true);
    await vi.waitFor(() => expect(h.tasks.get(h.taskId)?.model).toBe(offeringKey(sol)));
  });

  it("takes the yes through update_task: only the user's cited words move it", async () => {
    const h = await refused({ dearer: true });
    const delegate = gmTaskTools({
      options: { supervisor: h.supervisor, tasks: h.tasks },
      turn: { replyFacts: {}, origin: "person-turn" },
      asks: { attach: () => {} },
      authority: () => ({ origin: "person-turn", typed: [], asked: ["Yes, go on with it"] }),
      noteDelivery: () => {},
    } as unknown as GmTaskToolsHost);
    const tool = piToolsOf(createTaskTools(delegate)).find(
      (entry) => entry.name === "update_task",
    ) as unknown as {
      execute(id: string, params: unknown): Promise<{ content: { text: string }[] }>;
    };
    const move = async (from?: string) =>
      (await tool.execute("edit", { task: h.taskId, unstick: "move", ...(from ? { from } : {}) }))
        .content[0]?.text;

    // The turn's own words may be about something else, so they never stand in for a yes.
    expect(await move()).toContain("costs more than the model");
    await expect(move("no-such-card")).resolves.toMatch(/no-such-card|names no|cannot/i);
    expect(h.tasks.get(h.taskId)?.model).toBe(offeringKey(grok));

    await move("turn");
    await vi.waitFor(() => expect(h.tasks.get(h.taskId)?.model).toBe(offeringKey(sol)));
  });

  it("says so when no model at its level is left, and names no allowance", async () => {
    const h = await refused();
    for (const model of [sol, sonnet]) h.left.set(offeringKey(model), 0);
    const answer = await h.supervisor.turns.unstick(h.taskId, "move");
    expect(answer.ok).toBe(false);
    expect(answer.text).toMatch(
      /^No model for high work can take .+ now, so it stays where it runs\.$/,
    );
  });
});
