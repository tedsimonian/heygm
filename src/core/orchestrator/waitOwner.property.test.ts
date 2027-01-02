/**
 * Formal verification, property test (an approved plan, part
 * owner-first). The rule, written from the plan before the code: no
 * standing-still card or stall card goes up while an owner other than the
 * person holds the wait and the GM recorded no person outcome;
 * with no owner, the person's card follows two unanswered wakes. The
 * person's words: "in general, the GM needs to try to resolve such
 * gaps by itself here, not letting a meaningless decision reach the user".
 *
 * Each case is a task graph generated from a fixed seed in the shapes real
 * records take, run on a real StudioSupervisor through the studio harness over a
 * generated run of clock passes, reading the cards and what the GM
 * was served. The expected owner is worked out from the generated inputs by
 * the rule below, never by the reader under test. A property test, since the
 * graphs, gates, stops and pass times together are too many to run each.
 */

import type { StudioStopOwner } from "@shared/studioStopOwners";
import { describe, expect, it } from "vitest";
import {
  idleLadderHarness,
  idleWakes,
  minutes,
  settle,
  wakesThroughInbox,
} from "../../../tests/helpers/idleLadderHarness";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
} from "../../../tests/helpers/studioHarness";
import type { TaskGate } from "../storage/taskRecords";
import { seedTask } from "../tasks/seedTask";
import { IDLE_IGNORED_MS, STALL_WAKE_MS } from "./idleLadder";
import { nextMoveCardId } from "./nextMove";

fakeStudioTimersEachTest();

const SEED = 0x15900;
const NEXT_MOVE_CASES = 160;
const LADDER_CASES = 48;
/** Past the job bound, then two ignored wakes and the card. */
const LADDER_HORIZON_MINUTES = 330;

/** A small seeded generator (mulberry32), so every run tries the same cases. */
function random(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)] as T;
  const chance = (p: number) => next() < p;
  return { pick, chance };
}

type Owner = "person" | "others" | "gm" | "outside" | "none";

type NextMoveCase = {
  state: "open-part" | "backlog";
  /** Live tasks it waits on in a chain, the nearest first. */
  chain: number;
  /** A wait on dropped work, which never clears (backlog only). */
  dead: boolean;
  gate: "none" | "at-time" | "quota-reset" | "person-card";
  job: boolean;
  assigned: boolean;
  stop: "none" | Exclude<StudioStopOwner, "task">;
  personStop: boolean;
  paused: boolean;
  /** Minutes since the start at each pass. */
  passes: number[];
};

const STEPS = [1, 5, 10, 17, 30, 45, 60] as const;

function passTimes(r: ReturnType<typeof random>, horizon: number): number[] {
  const passes: number[] = [];
  let at = 0;
  while (at < horizon) {
    at += r.pick(STEPS);
    passes.push(at);
  }
  return passes;
}

function nextMoveCases(): NextMoveCase[] {
  const r = random(SEED);
  // Room for the card when each pass comes as late as a step allows.
  const horizon = (STALL_WAKE_MS + 8 * IDLE_IGNORED_MS) / minutes(1);
  return Array.from({ length: NEXT_MOVE_CASES }, () => {
    const state = r.pick(["open-part", "backlog"] as const);
    return {
      state,
      chain: r.chance(0.3) ? r.pick([1, 2, 3]) : 0,
      dead: state === "backlog" && r.chance(0.15),
      gate: r.chance(0.5) ? "none" : r.pick(["at-time", "quota-reset", "person-card"] as const),
      job: r.chance(0.15),
      assigned: r.chance(0.2),
      stop:
        state === "backlog" && r.chance(0.5)
          ? r.pick(["gm", "outside", "person"] as const)
          : "none",
      personStop: r.chance(0.1),
      paused: r.chance(0.15),
      passes: passTimes(r, horizon),
    };
  });
}

/**
 * The owner the rule names: the person when they stopped it or a card of it
 * asks them; another owner when a live wait (any wait on open work), a time
 * gate, a quota reset on open work (only open work's start sweep ends one)
 * or a running job holds it; then its studio stop's owner; then the GM
 * for work assigned to it. A stop the person ends asks them nothing until a
 * card does, so it is no owner here.
 */
function ownerOf(c: NextMoveCase): Owner {
  if (c.personStop || c.gate === "person-card") return "person";
  if (
    c.chain > 0 ||
    c.job ||
    c.gate === "at-time" ||
    (c.gate === "quota-reset" && c.state === "open-part")
  )
    return "others";
  if (c.stop === "gm") return "gm";
  if (c.stop === "outside") return "outside";
  if (c.assigned) return "gm";
  return "none";
}

describe("no card asks the person about a wait another owner holds (property, HGM-15889)", () => {
  const { clock, clockedSetup, stopped } = idleLadderHarness();

  async function runNextMove(c: NextMoveCase) {
    const running = new Set<string>();
    const h = wakesThroughInbox(
      clockedSetup(fakeHelper(), { hasRunningJobs: (taskId) => running.has(taskId) }),
      c.paused ? "paused" : "live",
    );
    const start = clock.now;
    const shape = c.assigned ? { shape: { kind: "chore" as const, doer: "gm" as const } } : {};
    if (c.state === "open-part") {
      seedTask(h.tasks, {
        id: "main",
        title: "Move secrets behind one owner",
        status: "queued",
        startPolicy: "on-request",
        createdAt: start,
      });
      seedTask(h.tasks, {
        id: "first",
        title: "Add the secrets owner",
        parentId: "main",
        status: "running",
        createdAt: start,
      });
      seedTask(h.tasks, {
        id: "part",
        title: "Read secrets through the owner",
        parentId: "main",
        status: "queued",
        startPolicy: "on-request",
        createdAt: start,
        ...shape,
      });
    } else {
      seedTask(h.tasks, {
        id: "part",
        title: "Watch the nightly build",
        status: "idle",
        createdAt: start,
        ...shape,
      });
    }
    let waiter = "part";
    for (let link = 0; link < c.chain; link += 1) {
      const id = `wait-${link}`;
      seedTask(h.tasks, {
        id,
        title: `Prepare step ${link + 1}`,
        status: link === c.chain - 1 ? "running" : "queued",
        ...(link === c.chain - 1 ? {} : { startPolicy: "on-request" as const }),
        createdAt: start,
      });
      h.tasks.graph.link(id, waiter, "blocks", "gm");
      waiter = id;
    }
    if (c.dead) {
      seedTask(h.tasks, {
        id: "gone",
        title: "Old reply draft",
        status: "running",
        createdAt: start,
      });
      h.tasks.graph.link("gone", "part", "blocks", "gm");
      h.tasks.close("gone", { status: "dropped", reason: "superseded", actor: "host" });
    }
    if (c.state === "backlog") {
      if (c.stop === "none")
        h.supervisor.hostOps.moveToBacklog("part", {
          actor: "gm",
          via: "tool",
          decision: null,
        });
      else
        h.supervisor.hostOps.studioStop("part", {
          by: "helper",
          why: "the release must publish first",
          until: "the release is out",
          owner: c.stop,
        });
    }
    if (c.gate === "person-card") {
      // The GM's own question on it, kept on the person's stack.
      const card = h.supervisor.cards.addGmCard({
        taskId: "part",
        title: "The nightly build needs a decision",
        body: "<p>Should it go on?</p>",
        actions: [
          { id: "go", label: "Go on", default: true },
          { id: "wait", label: "Wait" },
        ],
      });
      h.supervisor.cards.closeOut({ kind: "gm" }, "turn-end");
      h.tasks.placement.setGate("part", { kind: "person", ref: card });
    } else if (c.gate !== "none") {
      const gate: TaskGate =
        c.gate === "at-time"
          ? { kind: "at-time", until: start + 24 * 60 * minutes(1), reason: "the nightly run" }
          : { kind: "quota-reset", ref: "bucket:anthropic" };
      h.tasks.placement.setGate("part", gate);
    }
    if (c.job) running.add("part");
    if (c.personStop) h.tasks.starts.declarePersonStop("part", "gm");
    await settle();
    const key = h.tasks.get("part")?.key;
    const wakes = () =>
      h.ops.filter(
        (line) =>
          line.includes(`task ${key} "`) &&
          (line.includes("is begun work") || line.includes("was stopped by")),
      ).length;
    let card: { at: number; wakes: number } | undefined;
    for (const pass of c.passes) {
      clock.now = start + minutes(pass);
      h.supervisor.watch.reconcileIdle(clock.now);
      await settle();
      if (!card && h.cards().some((shown) => shown.id === nextMoveCardId("part")))
        card = { at: pass, wakes: wakes() };
    }
    return { card, wakes: wakes() };
  }

  it(`raises the standing-still card only with no owner, after two unanswered wakes, in ${NEXT_MOVE_CASES} generated cases (seed ${SEED})`, async () => {
    const found: string[] = [];
    for (const [index, c] of nextMoveCases().entries()) {
      const owner = ownerOf(c);
      const run = await runNextMove(c);
      const label = `case ${index} ${JSON.stringify({ ...c, passes: c.passes.length })} owner=${owner}`;
      if (owner !== "none" && run.card)
        found.push(`${label}: card at ${run.card.at}m though ${owner} holds the wait`);
      if (owner === "none" && run.card && run.card.wakes < 2)
        found.push(`${label}: card at ${run.card.at}m after ${run.card.wakes} wake(s)`);
      // The other side of the rule: a silent GM is asked again, and
      // a wait nobody owns reaches the person once the GM is silent.
      if (owner === "gm" && !c.paused && run.wakes < 2)
        found.push(`${label}: told ${run.wakes} time(s) about a wait it owns`);
      if (owner === "none" && !c.paused && !run.card)
        found.push(`${label}: no card after ${run.wakes} unanswered wake(s)`);
      if (c.paused && run.card) found.push(`${label}: card while the GM held its wake`);
    }
    expect(found).toEqual([]);
  });

  type LadderCase = {
    /** Work it waits on: running, or filed on request and never started, which only a start begins. */
    blocker: "none" | "running" | "unstarted";
    job: boolean;
    /**
     * Its gate: a time, or its helper's own check-back, which a job's bound
     * ends; `check-back-wait` also declares a work wait with an
     * end, so no nudge goes and the ladder's rung 3 alone reads the bound.
     */
    gate: "none" | "timed" | "check-back" | "check-back-wait";
    passes: number[];
  };

  function ladderCases(): LadderCase[] {
    const r = random(SEED + 1);
    return Array.from({ length: LADDER_CASES }, () => ({
      blocker: r.chance(0.5) ? "none" : r.pick(["running", "unstarted"] as const),
      job: r.chance(0.25),
      gate: r.chance(0.4) ? "none" : r.pick(["timed", "check-back", "check-back-wait"] as const),
      passes: passTimes(r, LADDER_HORIZON_MINUTES),
    }));
  }

  /**
   * Another owner holds the idle task: live work it waits on, a running job,
   * or a time. A check-back with nothing running is a job's only inside the
   * bound a job has; past it, on this started work, the task has no owner and
   * the person's backstop stands, nudged or not.
   */
  const othersHold = (c: LadderCase) => c.blocker !== "none" || c.job || c.gate === "timed";

  it(`raises the stall card only when no owner but the person holds an idle task, in ${LADDER_CASES} generated cases (seed ${SEED + 1})`, async () => {
    const found: string[] = [];
    for (const [index, c] of ladderCases().entries()) {
      const running = new Set<string>();
      const h = await stopped({ hasRunningJobs: (taskId) => running.has(taskId) });
      if (c.blocker !== "none") {
        seedTask(h.tasks, {
          id: "blocker",
          title: "Publish the release",
          status: c.blocker === "running" ? "running" : "queued",
          ...(c.blocker === "unstarted" ? { startPolicy: "on-request" as const } : {}),
          createdAt: clock.now,
        });
        h.tasks.graph.link("blocker", h.taskId, "blocks", "gm");
      }
      if (c.gate === "timed")
        h.tasks.placement.setGate(h.taskId, {
          kind: "at-time",
          until: h.idleSince + 24 * 60 * minutes(1),
          reason: "the nightly run",
        });
      if (c.gate === "check-back" || c.gate === "check-back-wait")
        h.tasks.turns.recordReport(h.taskId, {
          text: "Waiting on the nightly run.",
          declared: {
            checkBack: { minutes: 24 * 60, waitingFor: "the nightly run" },
            ...(c.gate === "check-back-wait"
              ? {
                  workWait: {
                    observation: "The nightly run has not finished",
                    end: "The nightly run finishes",
                    cheapestWay: "Run the release checks by hand",
                  },
                }
              : {}),
          },
        });
      if (c.job) running.add(h.taskId);
      let card: { at: number; wakes: number } | undefined;
      for (const pass of c.passes) {
        const prompts = h.helper.promptCalls.length;
        await h.at(minutes(pass));
        // The nudge's own turn ends silently, as a helper's does.
        if (h.helper.promptCalls.length > prompts) await endTurn(h.helper, h.taskId);
        if (!card && h.cards().some((shown) => shown.id === `card-stall-${h.taskId}`))
          card = { at: pass, wakes: idleWakes(h.ops).length };
      }
      const label = `case ${index} ${JSON.stringify({ ...c, passes: c.passes.length })}`;
      if (othersHold(c) && card)
        found.push(`${label}: stall card at ${card.at}m though another owner holds it`);
      if (!othersHold(c) && card && card.wakes < 2)
        found.push(`${label}: stall card at ${card.at}m after ${card.wakes} wake(s)`);
      // The other side: with no other owner, a check-back past a job's
      // bound included, the person's backstop card comes.
      if (!othersHold(c) && !card)
        found.push(`${label}: no stall card by ${c.passes.at(-1)}m though no other owner holds it`);
    }
    expect(found).toEqual([]);
  });
});
