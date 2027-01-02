/**
 * Time HeyGM was not running never starts paid work (docs/report-sort.md,
 * "Restarts and sleeps"): after an opening, or after the computer slept, the
 * nudge to a helper and the wakes of the GM wait their whole time again.
 * Each case drives a real StudioSupervisor on the host's one clock.
 */
import { describe, expect, it } from "vitest";
import {
  idleLadderHarness,
  idleWakes,
  minutes,
  settle,
} from "../../../tests/helpers/idleLadderHarness";
import { fakeStudioTimersEachTest } from "../../../tests/helpers/studioHarness";
import { Ticker } from "./ticker";

fakeStudioTimersEachTest();

const HOURS = minutes(60);

describe("the idle ladder after HeyGM was closed", () => {
  const { clock, stopped } = idleLadderHarness();

  it("nudges nobody and wakes nobody as it opens, then counts ten and twenty minutes from there", async () => {
    const { helper, ops, idleSince, at, supervisor } = await stopped();
    const prompts = helper.promptCalls.length;
    const closed = 3 * HOURS;
    clock.now = idleSince + closed;
    supervisor.watch.reopened(clock.now);
    await at(closed);
    await at(closed + minutes(9));
    expect(helper.promptCalls).toHaveLength(prompts);
    expect(idleWakes(ops)).toEqual([]);

    await at(closed + minutes(10));
    expect(helper.promptCalls).toHaveLength(prompts + 1);
  });

  it("keeps a nudge already sent, and wakes the GM ten minutes after the opening, naming only open time", async () => {
    const { tasks, taskId, ops, idleSince, at, supervisor } = await stopped();
    tasks.turns.recordRecovery(taskId, { rung: 1, count: 0, at: idleSince + minutes(10) });
    const closed = 3 * HOURS;
    supervisor.watch.reopened(idleSince + closed);
    await at(closed + minutes(9));
    expect(idleWakes(ops)).toEqual([]);

    await at(closed + minutes(10));
    expect(idleWakes(ops)).toHaveLength(1);
    expect(idleWakes(ops)[0]).toContain("has been idle for 10m");
  });

  it("counts a night the computer slept as closed time", async () => {
    const { helper, ops, idleSince, supervisor } = await stopped();
    const prompts = helper.promptCalls.length;
    const passes: ((now: number) => unknown)[] = [];
    const ticker = new Ticker({ now: () => clock.now, periodMs: minutes(1) });
    const register = ticker.register.bind(ticker);
    ticker.register = (...args: Parameters<Ticker["register"]>) => {
      if (args[0] === "idle-ladder") passes.push(args[2]);
      return register(...args);
    };
    supervisor.watch.startWatchdog(ticker, () => () => {});
    const pass = async (ms: number) => {
      clock.now = idleSince + ms;
      for (const run of passes) run(clock.now);
      await settle();
    };
    await pass(minutes(1));
    await pass(8 * HOURS);
    await pass(8 * HOURS + minutes(1));
    expect(helper.promptCalls).toHaveLength(prompts);
    expect(idleWakes(ops)).toEqual([]);

    for (let minute = 2; minute <= 10; minute++) await pass(8 * HOURS + minutes(minute));
    expect(helper.promptCalls).toHaveLength(prompts + 1);
    supervisor.watch.stopWatchdog?.();
  });
});
