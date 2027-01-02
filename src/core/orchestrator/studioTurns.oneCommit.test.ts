/**
 * A helper's turn end reaches the record in one commit. Every
 * commit runs every listener to a task change, so a turn end that saved its
 * report, its handled guidance, its idle state and its session one after
 * another ran them all four times, and three of those heard a turn that was
 * half over. Each case drives a real StudioSupervisor through the studio harness
 * and reads the record from a listener, as the app's own do.
 */
import { describe, expect, it, vi } from "vitest";
import { failTurn } from "../../../tests/helpers/idleLadderHarness";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { GM_RECIPIENT } from "../storage/inboxStore";
import { liveGates } from "../tasks/taskHolds";

fakeStudioTimersEachTest();

type Harness = ReturnType<typeof setup>;

/** A helper that ended its first turn and now runs one on guidance it was sent. */
async function onGuidance() {
  const helper = fakeHelper();
  const h = setup(helper);
  const { taskId } = await h.supervisor.intake.commission({
    title: "Chart the harbour",
    intent: intentOf("Chart the harbour"),
  });
  await tick();
  await endTurn(helper, taskId, "Charted the north side.");
  await h.supervisor.steer.steerHelper(taskId, "Now the south side.", "gm", {
    response: { mode: "expected" },
  });
  await tick();
  expect(h.tasks.get(taskId)).toMatchObject({ activity: "running", idleSince: null });
  return { ...h, helper, taskId };
}

/** What a listener reads of the task at each change that names it. */
function heardOf(h: Harness, taskId: string) {
  const heard: {
    events: string[];
    activity: string | null | undefined;
    idle: boolean;
    guidance: number;
    owed: number;
    gate: string | null;
  }[] = [];
  h.tasks.onChange((change) => {
    const record = h.tasks.get(taskId);
    if (!record || !change.taskIds.includes(taskId)) return;
    heard.push({
      events: change.events.filter((event) => event.taskId === taskId).map(({ kind }) => kind),
      activity: record.activity,
      idle: record.idleSince != null,
      guidance: h.inbox.allFor(taskId).length,
      owed: h.inbox.allFor(GM_RECIPIENT).filter((row) => row.facts?.kind === "response-missing")
        .length,
      gate: liveGates(record).decision?.reason ?? null,
    });
  });
  return heard;
}

describe("a turn's end on the record", () => {
  it("is heard once, with its report, its handled guidance and its idle state together", async () => {
    const h = await onGuidance();
    const heard = heardOf(h, h.taskId);
    const poke = vi.fn(() => {
      // The GM is woken for the missing answer once it can read it.
      expect(heard).toHaveLength(1);
    });
    h.supervisor.setGmHooks({ notifyOp: vi.fn(), retryConverse: vi.fn(), pokeInbox: poke });
    await h.specs[0]?.onReport?.("Charted the south side.", undefined, {
      wait: { reason: "Read the chart" },
    });
    heard.length = 0;

    await endTurn(h.helper, h.taskId);

    expect(heard[0]).toEqual({
      events: ["report"],
      activity: "idle",
      idle: true,
      guidance: 0,
      owed: 1,
      gate: "Read the chart",
    });
    expect(poke).toHaveBeenCalledTimes(1);
    expect(heard.slice(1).flatMap((change) => change.events)).not.toContain("report");
    expect(h.tasks.get(h.taskId)?.outcome).toBe("Charted the south side.");
  });

  it("is heard once when the provider failed it, its guidance kept for the retry", async () => {
    const h = await onGuidance();
    const heard = heardOf(h, h.taskId);

    await failTurn(h.helper, h.taskId, "API Error: 529 Overloaded");

    expect(heard[0]).toEqual({
      events: ["failed"],
      activity: "idle",
      idle: true,
      guidance: 1,
      owed: 0,
      gate: null,
    });
    // The retry owns this turn's guidance, so its idle episode opens past the nudge.
    expect(h.tasks.get(h.taskId)?.recoveryRung).toBe(1);
  });
});
