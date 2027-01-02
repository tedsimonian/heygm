/**
 * The studio and GM harnesses' `tick()` never waits on the real clock
 * (docs/test-cohorts.md, "The fence"): on fake timers it moves them by its
 * step, and on real timers it refuses rather than sleep.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { tick as gmTick } from "./gmHarness";
import { tick as studioTick } from "./studioHarness";

afterEach(() => {
  vi.useRealTimers();
});

describe.each([
  { harness: "studio", tick: studioTick, step: 80, fakes: "fakeStudioTimersEachTest()" },
  { harness: "GM", tick: gmTick, step: 100, fakes: "fakeClockEachTest()" },
])("the $harness harness's tick", ({ tick, step, fakes }) => {
  it("moves the fake clock by its step and fires only the timers due", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    const start = Date.now();
    const fired: string[] = [];
    setTimeout(() => fired.push("due"), step);
    setTimeout(() => fired.push("after"), step + 1);
    await tick();
    expect(Date.now() - start).toBe(step);
    expect(fired).toEqual(["due"]);
  });

  it("refuses to run on real timers and names the fake clock to call", async () => {
    vi.useRealTimers();
    await expect(tick()).rejects.toThrow(fakes);
  });
});
