import type { FmEvent } from "@shared/events";
import type { TaskView } from "@shared/tasks";
import { describe, expect, it } from "vitest";
import {
  applyCrewDependencies,
  applyCrewEvent,
  crewStatusOf,
  reconcileCrew,
  seedCrew,
} from "./crewSignal";
import { AWAY_MS, CrewRoster, HOME_MS, type RosterFrame } from "./roster";

type Changed = Extract<FmEvent, { type: "task_changed" }>;

function changed(patch: Partial<Changed>): Changed {
  return {
    type: "task_changed",
    taskId: "t1",
    key: "SCR-1",
    kind: "work",
    status: "active",
    from: "open",
    activity: "starting",
    closedReason: null,
    seq: 1,
    ...patch,
  };
}

/** The core's announcement that something sent reached a crewmate (INF-759). */
function reached(taskId: string): FmEvent {
  return {
    type: "task_event",
    taskId,
    key: "SCR-1",
    kind: "reached",
    text: "",
    at: 0,
    feed: false,
    reached: true,
  };
}

function run(model: CrewRoster, from: number, until: number): RosterFrame {
  let frame = model.update(from);
  for (let t = from + 16; t <= until; t += 16) frame = model.update(t);
  return frame;
}

function view(patch: Partial<TaskView>): TaskView {
  return {
    id: "t1",
    key: "SCR-1",
    projectId: "scratch",
    parentId: null,
    kind: "work",
    title: "a task",
    goal: null,
    priority: 2,
    status: "active",
    activity: "running",
    closedReason: null,
    startPolicy: "when-ready",
    flags: { blocked: false, held: false, needsYou: false, ready: false },
    blockedBy: [],
    blocks: [],
    children: { total: 0, closed: 0 },
    assignee: "crewmate 1",
    model: null,
    tier: null,
    repo: null,
    delivery: null,
    outcomeSummary: null,
    waitingCardId: null,
    createdAt: 0,
    updatedAt: 0,
    startedAt: 0,
    closedAt: null,
    ...patch,
  };
}

describe("the crew from the task stream", () => {
  it("keeps older-home placement unknown until the board supplies the actual computer", () => {
    const model = new CrewRoster();
    model.configure([{ id: "peer", kind: "work", name: "Studio", pairedAt: 1, inReach: true }]);
    seedCrew(model, [view({})], 0);
    expect(model.multiple).toBe(false);
    seedCrew(model, [view({ executionDeviceId: "peer" })], 1);
    expect(model.multiple).toBe(true);
    expect(model.update(1, true).crew[0]?.computerId).toBe("peer");
  });

  it("uses the same posture on boot and live changes while the thread badge stays turn-only", () => {
    const m = new CrewRoster();
    seedCrew(m, [view({ activity: "idle", workPosture: { state: "active", reason: "job" } })], 0);
    expect(m.update(0).working).toBe(1);
    applyCrewEvent(
      m,
      changed({ activity: "idle", workPosture: { state: "idle", reason: "captain" } }),
      1,
    );
    expect(m.update(1).idle).toBe(1);
    applyCrewEvent(
      m,
      changed({ activity: "idle", workPosture: { state: "active", reason: "guidance" } }),
      2,
    );
    expect(m.update(2).working).toBe(1);
    expect(crewStatusOf("idle")).toBe("idle");
  });

  it("says what a working crewmate waits for, from boot and from a live change", () => {
    const m = new CrewRoster();
    const wait = () => m.update(0).crew[0]?.wait;
    seedCrew(m, [view({ activity: "idle", workPosture: { state: "active", reason: "job" } })], 0);
    expect(wait()).toBe("job");
    const live = (workPosture: TaskView["workPosture"]) =>
      applyCrewEvent(m, changed({ activity: "idle", workPosture }), 1);
    live({ state: "active", reason: "checks" });
    expect(wait()).toBe("checks");
    live({ state: "active", reason: "checks", batch: "waiting" });
    expect(wait()).toBe("batch");
    live({ state: "active", reason: "checks", batch: "in-batch" });
    expect(wait()).toBe("batch-running");
    expect(m.update(1).working).toBe(1);
    live({ state: "active", reason: "turn" });
    expect(wait()).toBeNull();
  });

  it("asks while its card waits on the person, a put-aside card included, and stops once answered", () => {
    const idle = {
      activity: "idle" as const,
      workPosture: { state: "idle" as const, reason: "captain" as const },
    };
    const m = new CrewRoster();
    seedCrew(m, [view({ ...idle, waitingCardId: "card-1" })], 0);
    expect(m.update(0).crew[0]).toMatchObject({ status: "idle", asks: true });
    applyCrewDependencies(m, [view({ ...idle, waitingCardId: null })]);
    expect(m.update(1).crew[0]?.asks).toBe(false);
    applyCrewDependencies(m, [view({ ...idle, minimizedCardId: "card-1" })]);
    expect(m.update(2).crew[0]?.asks).toBe(true);
  });

  it("moves the GM for a report and for what reaches a crewmate, never for a message only recorded", () => {
    const m = new CrewRoster();
    applyCrewEvent(m, changed({}), 0);
    run(m, 0, 2000);
    m.takeMove();
    applyCrewEvent(m, { type: "task_report", taskId: "t1", title: "x", crewmate: "c" }, 2000);
    expect(m.takeMove()).toBe(true);
    const recorded = { ...reached("t1"), kind: "steered" as const, reached: undefined };
    applyCrewEvent(m, recorded as FmEvent, 2100);
    expect(m.takeMove()).toBe(false);
    applyCrewEvent(m, reached("t1"), 2100);
    expect(m.takeMove()).toBe(true);
  });

  it("stumbles on a crewmate's failed turn, never on the GM's own", () => {
    const m = new CrewRoster();
    applyCrewEvent(m, changed({}), 0);
    const { version } = m;
    applyCrewEvent(m, { type: "turn_failed", taskId: "firstmate", error: "x" }, 2200);
    expect(m.version).toBe(version);
    applyCrewEvent(m, { type: "turn_failed", taskId: "t1", error: "x", crewmate: "c" }, 2200);
    expect(m.update(2300).crew[0]?.stumbledAt).toBe(2200);
  });

  it("draws every wait and review between two crewmates, on one computer or two", () => {
    const m = new CrewRoster();
    seedCrew(
      m,
      [
        view({ id: "a", key: "SCR-1", executionDeviceId: null }),
        view({ id: "b", key: "SCR-2", blockedBy: ["SCR-1"], executionDeviceId: "mini" }),
        view({ id: "c", key: "SCR-3", reviewOf: "a", executionDeviceId: null }),
        view({ id: "d", key: "SCR-4", blockedBy: ["SCR-9"], executionDeviceId: null }),
      ],
      0,
    );
    expect(m.update(0).links).toEqual([
      { kind: "review", fromId: "c", toId: "a" },
      { kind: "wait", fromId: "b", toId: "a" },
    ]);
  });

  it("reads working vs idle the way the core counts it", () => {
    expect(crewStatusOf("starting")).toBe("working");
    expect(crewStatusOf("running")).toBe("working");
    expect(crewStatusOf("idle")).toBe("idle");
    expect(crewStatusOf("interrupted")).toBe("idle");
    expect(crewStatusOf(null)).toBe("idle");
  });

  it("sends a crewmate out on task_started and follows its activity", () => {
    const m = new CrewRoster();
    applyCrewEvent(
      m,
      { type: "task_started", taskId: "t1", title: "x", machineId: "m", crewmate: "crewmate 1" },
      0,
    );
    expect(m.present()).toEqual(["t1"]);
    // The record's own write for the same dispatch is not a second spawn.
    applyCrewEvent(m, changed({ activity: "starting" }), 5);
    expect(m.present()).toEqual(["t1"]);
    applyCrewEvent(m, changed({ activity: "idle", from: "active" }), 10);
    expect(m.statusOf("t1")).toBe("idle");
  });

  it("only work tasks are crewmates", () => {
    const m = new CrewRoster();
    applyCrewEvent(m, changed({ kind: "question" }), 0);
    applyCrewEvent(m, changed({ kind: "operation" }), 0);
    expect(m.present()).toEqual([]);
  });

  it("brings a finished crewmate home and puts a dropped one away", () => {
    const m = new CrewRoster();
    applyCrewEvent(m, changed({ taskId: "a" }), 0);
    applyCrewEvent(m, changed({ taskId: "b" }), 0);
    run(m, 0, 2000);
    m.takeMove();
    applyCrewEvent(
      m,
      changed({ taskId: "a", status: "done", from: "active", closedReason: "landed" }),
      2000,
    );
    applyCrewEvent(
      m,
      changed({ taskId: "b", status: "dropped", from: "active", closedReason: "cancelled" }),
      2000,
    );
    const mid = m.update(2100);
    expect(mid.crew.find((c) => c.id === "a")?.leaveMode).toBe("home");
    expect(mid.crew.find((c) => c.id === "b")?.leaveMode).toBe("away");
    // The dropped one is put away quietly; the GM takes in the one that comes home.
    expect(run(m, 2116, 2000 + AWAY_MS + 40).crew.map((c) => c.id)).toEqual(["a"]);
    expect(m.takeMove()).toBe(false);
    expect(run(m, 2500, 2000 + HOME_MS + 40).crew).toEqual([]);
    expect(m.takeMove()).toBe(true);
    // A later write on the closed row changes nothing.
    applyCrewEvent(m, changed({ taskId: "a", status: "done", from: "done" }), 3000);
    expect(m.present()).toEqual([]);
  });

  // INF-2371: a start refused before its crewmate ran erases the task it was
  // born with, and the stream says nothing; the ring must not keep a
  // crewmate with no record behind it.
  it("lets a crewmate whose record a failed start erased drift away once the board catches up", () => {
    const m = new CrewRoster();
    m.configure([{ id: "mini", kind: "work", name: "Mac mini", pairedAt: 1, inReach: true }]);
    seedCrew(m, [view({ id: "kept", executionDeviceId: "mini" })], 0);
    reconcileCrew(m, { seq: 40, tasks: [view({ id: "kept", executionDeviceId: "mini" })] }, 0);
    // The record is born active on the Mac mini, then the start is refused.
    applyCrewEvent(m, changed({ taskId: "refused", seq: 42, executionDeviceId: "mini" }), 10);
    expect(m.present().sort()).toEqual(["kept", "refused"]);
    // A board built before the record was born says nothing about it.
    reconcileCrew(m, { seq: 41, tasks: [view({ id: "kept", executionDeviceId: "mini" })] }, 20);
    expect(m.present().sort()).toEqual(["kept", "refused"]);
    // The board after the erase no longer lists it: it drifts away, unreceived.
    m.update(20);
    m.takeMove();
    reconcileCrew(m, { seq: 43, tasks: [view({ id: "kept", executionDeviceId: "mini" })] }, 30);
    const mid = m.update(100);
    expect(mid.crew.find((c) => c.id === "refused")?.leaveMode).toBe("away");
    const end = run(m, 116, 30 + AWAY_MS + 40);
    expect(end.crew.map((c) => c.id)).toEqual(["kept"]);
    expect(m.takeMove()).toBe(false);
  });

  it("drops on a fresh board read a crewmate whose record went while nothing was listening", () => {
    const m = new CrewRoster();
    const first = { seq: 7, tasks: [view({ id: "a" }), view({ id: "gone" })] };
    seedCrew(m, first.tasks, 0);
    reconcileCrew(m, first, 0);
    // A view reconnecting reads the board again; "gone" was erased meanwhile.
    const again = { seq: 9, tasks: [view({ id: "a" })] };
    seedCrew(m, again.tasks, 1000);
    reconcileCrew(m, again, 1000);
    const end = run(m, 1000, 1000 + AWAY_MS + 40);
    expect(end.crew.map((c) => c.id)).toEqual(["a"]);
  });

  it("seeds the roster at boot in their places, with no send-off", () => {
    const m = new CrewRoster();
    seedCrew(
      m,
      [
        view({ id: "a", activity: "running" }),
        view({ id: "b", activity: "interrupted" }),
        view({ id: "c", status: "done", activity: null }),
        view({ id: "d", kind: "question" }),
      ],
      0,
    );
    const frame = m.update(16);
    expect(frame.crew.map((c) => [c.id, c.phase])).toEqual([
      ["a", "landed"],
      ["b", "landed"],
    ]);
    expect(frame.working).toBe(1);
    expect(frame.idle).toBe(1);
    expect(m.takeMove()).toBe(false);
  });

  // INF-3307's audit, row 14: a view reconnecting reads the board again
  // (store.ts resync); a crewmate already on the ring takes the board's look,
  // never keeps the one it had before the gap.
  it("takes each crewmate's current look from the board read after a reconnect", () => {
    const m = new CrewRoster();
    seedCrew(
      m,
      [
        view({ id: "a", activity: "running", tier: "premium" }),
        view({ id: "b", activity: "idle" }),
      ],
      0,
    );
    run(m, 0, 500);
    // While the window was away, a's turn ended, b ran a check, and a was re-routed.
    const again = {
      seq: 9,
      tasks: [
        view({
          id: "a",
          activity: "idle",
          workPosture: { state: "idle", reason: "captain" },
          tier: "medium",
        }),
        view({ id: "b", activity: "idle", workPosture: { state: "active", reason: "checks" } }),
      ],
    };
    seedCrew(m, again.tasks, 1000);
    reconcileCrew(m, again, 1000);
    const frame = run(m, 1000, 3000);
    expect(frame.crew.map((c) => [c.id, c.status, c.tier]).sort()).toEqual([
      ["a", "idle", "medium"],
      ["b", "working", undefined],
    ]);
    expect(frame.crew.find((c) => c.id === "b")?.wait).toBe("checks");
  });

  // INF-3307's audit, row 14: a crewmate sent away (a board that no longer
  // listed it, or its close) whose task is active again comes back, rather
  // than finishing its departure and leaving an active task off the ring.
  it("keeps a crewmate whose task is active again while it leaves", () => {
    const m = new CrewRoster();
    applyCrewEvent(m, changed({ taskId: "a", seq: 5 }), 0);
    run(m, 0, 2000);
    reconcileCrew(m, { seq: 6, tasks: [] }, 2000);
    expect(m.present()).toEqual([]);
    applyCrewEvent(m, changed({ taskId: "a", seq: 7, activity: "running" }), 2100);
    const live = run(m, 2100, 2100 + AWAY_MS + 2000);
    expect(live.crew.map((c) => [c.id, c.phase, c.status])).toEqual([["a", "landed", "working"]]);
  });

  it("keeps a crewmate the board read after a reconnect lists while it leaves", () => {
    const m = new CrewRoster();
    seedCrew(m, [view({ id: "a" })], 0);
    reconcileCrew(m, { seq: 6, tasks: [] }, 100);
    expect(m.present()).toEqual([]);
    const again = { seq: 8, tasks: [view({ id: "a", activity: "idle" })] };
    seedCrew(m, again.tasks, 200);
    reconcileCrew(m, again, 200);
    const live = run(m, 200, 200 + AWAY_MS + 2000);
    expect(live.crew.map((c) => [c.id, c.phase, c.status])).toEqual([["a", "landed", "idle"]]);
  });

  it("paints each crewmate's solid from the slot it is served on", () => {
    const m = new CrewRoster();
    // At boot the board says which slot each crewmate runs on; a row that
    // never routed (null) keeps the unknown solid.
    seedCrew(
      m,
      [
        view({ id: "p", tier: "premium" }),
        view({ id: "h", tier: "high" }),
        view({ id: "n", tier: null }),
      ],
      0,
    );
    let t = 16;
    /** The crewmate's tier as the painter sees it, a little later. */
    const tierOf = (id: string) => {
      t += 1000;
      return run(m, t - 984, t).crew.find((c) => c.id === id)?.tier;
    };
    expect(tierOf("p")).toBe("premium");
    expect(tierOf("h")).toBe("high");
    expect(tierOf("n")).toBeUndefined();

    // Live, the record's change carries it: a new crewmate arrives with its
    // solid, a re-route moves it, a change that says nothing leaves it, and
    // a row that lost its routing goes back to the unknown solid.
    applyCrewEvent(m, changed({ taskId: "l", tier: "low" }), t);
    expect(tierOf("l")).toBe("low");
    applyCrewEvent(m, changed({ taskId: "l", tier: "medium", activity: "running" }), t);
    expect(tierOf("l")).toBe("medium");
    applyCrewEvent(m, changed({ taskId: "l", activity: "idle" }), t);
    expect(tierOf("l")).toBe("medium");
    applyCrewEvent(m, changed({ taskId: "l", tier: null, activity: "running" }), t);
    expect(tierOf("l")).toBeUndefined();
  });

  it("a crewmate sent out before its slot is known takes its solid when the record says", () => {
    const m = new CrewRoster();
    applyCrewEvent(
      m,
      { type: "task_started", taskId: "t1", title: "x", machineId: "m", crewmate: "crewmate 1" },
      0,
    );
    expect(m.update(16).crew[0]?.tier).toBeUndefined();
    applyCrewEvent(m, changed({ tier: "high" }), 20);
    expect(m.update(36).crew[0]?.tier).toBe("high");
  });
});
