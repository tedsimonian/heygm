/**
 * Audit row 1: guidance and stop during dependency preparation must survive
 * until a real turn owns them. Drive the public supervisor with its real
 * inbox and records; only the dependency completion and model are controlled.
 */
import { describe, expect, it, vi } from "vitest";
import { deferred } from "../../../tests/helpers/deferred";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";

fakeStudioTimersEachTest();

describe("a helper preparing its first turn (audit row 1)", () => {
  async function preparing() {
    const helper = fakeHelper();
    const h = setup(helper);
    const install = deferred<{ outcome: "skipped" }>();
    vi.mocked(h.workspace.installDependencies).mockReturnValue(install.promise);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Repair the dependency install",
      intent: intentOf("Fix the dependency install and check the result"),
    });
    await tick();
    expect(h.workspace.installDependencies).toHaveBeenCalled();
    expect(helper.promptCalls).toEqual([]);
    return { ...h, helper, install, taskId };
  }

  it("keeps a steer pending until a real turn reads it, then acknowledges every row", async () => {
    const h = await preparing();
    const guidance = "Keep the lockfile unchanged";
    await h.supervisor.steer.steerHelper(h.taskId, guidance);
    await h.supervisor.watch.sweepInbox(Date.now());
    expect(h.helper.steer).not.toHaveBeenCalled();
    expect(h.inbox.pending(h.taskId).some((row) => row.text === guidance)).toBe(true);
    h.install.resolve({ outcome: "skipped" });
    await tick();
    expect(h.helper.promptCalls).toHaveLength(1);
    h.helper.finishPrompt();
    await tick();
    expect(h.helper.promptCalls.at(-1)).toContain(guidance);
    h.helper.finishPrompt();
    await tick();
    expect(h.inbox.allFor(h.taskId)).toEqual([]);
    expect(h.inbox.inFlight(h.taskId)).toEqual([]);
    expect(h.tasks.get(h.taskId)?.status).toBe("active");
    console.info("Preparation steer readings", {
      modelSteersBeforePrompt: h.helper.steer.mock.calls.length,
      prompts: h.helper.promptCalls.length,
      guidanceRead: h.helper.promptCalls.at(-1),
      remainingRows: h.inbox.allFor(h.taskId),
    });
  });

  it("honors stop during install without starting a prompt or losing its brief", async () => {
    const h = await preparing();
    await h.supervisor.sessions.interruptHelper(h.taskId, "interrupt");
    h.install.resolve({ outcome: "skipped" });
    await tick();
    await h.supervisor.watch.sweepInbox(Date.now());
    expect(h.helper.promptCalls).toEqual([]);
    expect(h.inbox.inFlight(h.taskId)).toEqual([]);
    expect(h.inbox.allFor(h.taskId)).toHaveLength(1);
    expect(h.tasks.get(h.taskId)?.status).toBe("active");
    expect(h.supervisor.facts.studioStatus(h.taskId)[0]?.status).toBe("idle");
    const stopped = h.tasks.get(h.taskId);
    if (!stopped) throw new Error("The stopped task must remain on its record");
    expect(h.supervisor.postures.workPosture(stopped)).toEqual({
      state: "idle",
      reason: "inactive",
    });
    console.info("Preparation stop readings", {
      promptsAfterStopAndSweep: h.helper.promptCalls,
      inFlight: h.inbox.inFlight(h.taskId),
      pendingBriefs: h.inbox.allFor(h.taskId).length,
      status: h.supervisor.facts.studioStatus(h.taskId)[0]?.status,
    });
    await h.supervisor.steer.steerHelper(h.taskId, "Continue the repair");
    await tick();
    expect(h.helper.promptCalls).toHaveLength(1);
    expect(h.helper.promptCalls[0]).toContain("Continue the repair");
    expect(h.helper.promptCalls[0]).toContain("Fix the dependency install and check the result");
    h.helper.finishPrompt();
    await tick();
    expect(h.inbox.allFor(h.taskId)).toEqual([]);
    expect(h.inbox.inFlight(h.taskId)).toEqual([]);
  });

  it("releases a settle waiting for preparation when stop ends that preparation", async () => {
    const h = await preparing();
    let released = false;
    const boundary = h.supervisor.settling.locks
      .claim(h.taskId, "land")
      .waitForTurnEnd({
        mode: "land",
        actor: "person",
        requestedAt: Date.now(),
        proceedWithOpen: false,
      })
      .then(() => {
        released = true;
      });
    await h.supervisor.sessions.interruptHelper(h.taskId, "interrupt");
    h.install.resolve({ outcome: "skipped" });
    await tick();
    expect(released).toBe(true);
    await boundary;
    expect(h.helper.promptCalls).toEqual([]);
    expect(h.supervisor.settling.locks.working(h.taskId)).toBe(false);
  });

  it("closes a cancelled preparation once and records the guidance that never ran", async () => {
    const h = await preparing();
    const guidance = "Keep the lockfile unchanged";
    await h.supervisor.steer.steerHelper(h.taskId, guidance);
    const unservedRows = [...h.inbox.allFor(h.taskId), ...h.inbox.inFlight(h.taskId)];
    await h.supervisor.sessions.interruptHelper(h.taskId, "cancel");
    h.install.resolve({ outcome: "skipped" });
    await tick();
    await h.supervisor.watch.sweepInbox(Date.now());
    expect(h.helper.promptCalls).toEqual([]);
    expect(h.inbox.allFor(h.taskId)).toEqual([]);
    expect(h.inbox.inFlight(h.taskId)).toEqual([]);
    expect(h.tasks.get(h.taskId)).toMatchObject({ status: "dropped", closedReason: "cancelled" });
    expect(h.tasks.timeline(h.taskId)).toContainEqual(
      expect.objectContaining({
        text: expect.stringContaining(guidance),
        data: expect.objectContaining({ undelivered: unservedRows.length }),
      }),
    );
    console.info("Preparation cancel readings", {
      prompts: h.helper.promptCalls,
      remainingRows: h.inbox.allFor(h.taskId),
      status: h.tasks.get(h.taskId)?.status,
      unserved: h.tasks.timeline(h.taskId).find((event) => event.data?.undelivered)?.data,
    });
  });
});
