/**
 * What the crew's watch (`CrewWatch`) does between turns (docs/inbox.md for
 * a job's result on a task's lane; docs/workspace.md for working copies no
 * record explains): a background job's result reaching a crewmate whose
 * conversation was let go, and the boot sweep of working copies no task
 * owns, keeping a live task's and saying which ones it could not save
 * first. These cases pin the behaviour no other test reaches. Each drives a
 * public door of the watch and reads what the crewmate heard, what the
 * working copies saw and the feed.
 */

import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  endTurn,
  fakeCrewmate,
  fakeCrewTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/crewHarness";
import type { TaskWorkspace } from "../workspace/workspaceService";

fakeCrewTimersEachTest();

describe("the crew's watch between turns, as CrewWatch keeps it", () => {
  it("resumes a crewmate whose conversation was let go to hand it a background job's result", async () => {
    const crewmate = fakeCrewmate();
    const h = setup(crewmate);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Count presses",
      intent: intentOf("make the meter count every press"),
    });
    await tick();
    await endTurn(crewmate, taskId, "The tests are running in the background.");
    expect(await h.supervisor.sessions.releaseConversation(taskId)).toBe(true);
    const opened = h.sessions.open.mock.calls.length;
    const prompts = crewmate.promptCalls.length;

    h.supervisor.watch.deliverJobResult(
      taskId,
      '[job] background job j1 finished: "pnpm test" exited 0',
    );
    await tick();

    expect(h.sessions.open.mock.calls.length).toBe(opened + 1);
    expect(crewmate.promptCalls).toHaveLength(prompts + 1);
    expect(crewmate.promptCalls.at(-1)).toContain('"pnpm test" exited 0');
    expect(h.events.filter((event) => event.type === "firstmate_note")).toEqual([]);
  });

  it("keeps a live task's working copy and one whose work could not be saved, and says which at boot", async () => {
    const crewmate = fakeCrewmate();
    const h = setup(crewmate);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Count presses",
      intent: intentOf("make the meter count every press"),
    });
    await tick();
    const orphan = (name: string): TaskWorkspace =>
      ({
        taskId: name,
        cwd: join(h.paths.worktreesDir, name),
        branch: `fm/task-${name}`,
        repoDir: h.paths.defaultWorkspaceDir,
      }) as TaskWorkspace;
    h.workspace.listWorktreeDirs = (() => [taskId, "stuck", "saved"]) as never;
    h.workspace.workspaceAt = (async (name: string) => orphan(name)) as never;
    const retired: string[] = [];
    h.workspace.retireTaskWorktree = (async (workspace: TaskWorkspace) => {
      retired.push(workspace.taskId);
      if (workspace.taskId === "stuck") throw new Error("the branch could not be saved");
      return { outcome: "removed" as const, kept: null };
    }) as never;

    await h.supervisor.watch.reconcileFleetHygiene();

    expect(retired).toEqual(["stuck", "saved"]);
    expect(h.events.filter((event) => event.type === "firstmate_note")).toEqual([
      {
        type: "firstmate_note",
        text: "1 working copy with no task is kept because its work could not be saved first: stuck.",
      },
    ]);
  });

  // A start on an empty record took every live task's copy and branch for a leftover one's.
  it("removes no working copy and no branch when the record knows none of the copies here", async () => {
    const h = setup(fakeCrewmate());
    h.workspace.listWorktreeDirs = (() => ["one", "two", "three"]) as never;
    h.workspace.workspaceAt = (async (name: string) => ({ taskId: name })) as never;
    const removed: string[] = [];
    h.workspace.retireTaskWorktree = (async (workspace: TaskWorkspace) => {
      removed.push(workspace.taskId);
      return { outcome: "removed" as const, kept: null };
    }) as never;
    h.workspace.listTaskBranches = (async () => {
      removed.push("a branch");
      return [];
    }) as never;

    await h.supervisor.watch.reconcileFleetHygiene();

    expect(removed).toEqual([]);
    expect(h.events.filter((event) => event.type === "firstmate_note")).toMatchObject([
      { text: expect.stringContaining("no branch was deleted: one, two, three") },
    ]);
  });

  // A steer to a computer that sleeps is answered only once it is back, and no task's lane was
  // swept until then.
  it("serves the other lanes while a steer waits for its answer, and gives a failed one's words back", async () => {
    const crewmate = fakeCrewmate();
    const h = setup(crewmate);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Count presses",
      intent: intentOf("make the meter count every press"),
    });
    await tick();
    let fail: (error: Error) => void = () => {};
    crewmate.steer.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        }),
    );
    h.inbox.enqueueWake(taskId, "the build is ready", "agent", "j1");
    const later = Date.now() + 60_000;
    let swept = false;
    void h.supervisor.watch.sweepInbox(later).then(() => {
      swept = true;
    });
    await tick();
    expect(crewmate.steer).toHaveBeenCalledTimes(1);
    expect(swept).toBe(true);
    // The words are on their way, so a next look never sends them twice.
    await h.supervisor.watch.sweepInbox(later);
    expect(crewmate.steer).toHaveBeenCalledTimes(1);
    fail(new Error("the computer could not answer"));
    await tick();
    expect(h.inbox.allFor(taskId)).toMatchObject([{ deliveredAt: null }]);
  });

  // With the sweep not waiting, the next minute's look sent a newer line past one still unanswered.
  it("sends a newer line only after an older one whose steer is unanswered, and together once it failed", async () => {
    const crewmate = fakeCrewmate();
    const h = setup(crewmate);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Count presses",
      intent: intentOf("make the meter count every press"),
    });
    await tick();
    let fail: (error: Error) => void = () => {};
    crewmate.steer.mockImplementationOnce(
      () =>
        new Promise((_, reject) => {
          fail = reject;
        }),
    );
    const sweep = (minutes: number) => h.supervisor.watch.sweepInbox(Date.now() + minutes * 60_000);
    h.inbox.enqueueWake(taskId, "paint the button red", "agent", "j1");
    await sweep(1);
    h.inbox.enqueueWake(taskId, "no, paint it blue", "agent", "j2");
    await sweep(2);
    expect(crewmate.steer).toHaveBeenCalledTimes(1);

    fail(new Error("the computer could not answer"));
    await tick();
    await sweep(60);
    expect(crewmate.steer).toHaveBeenCalledTimes(2);
    const told = String(crewmate.steer.mock.calls[1]?.[0]);
    expect(told).toContain("paint the button red");
    expect(told.indexOf("paint the button red")).toBeLessThan(told.indexOf("no, paint it blue"));
  });
});
