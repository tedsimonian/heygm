import { describe, expect, it, vi } from "vitest";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import type { OverAskFacts } from "../placed/overAskNotice";
import { renderWake, type TypedWake } from "./wakes";

fakeStudioTimersEachTest();

// An approved plan: "a Claude helper waiting on its own run has that command moved to
// the background first, so it hears at once", falling back to the ordinary steer
// (docs/heavy-runs.md, "A run past its ask").
const hold = "a6e8e1e1-dbb5-4011-91a1-3c13579224e0";
const facts: OverAskFacts = {
  kind: "heavy-run-over-ask",
  label: "MacBook Pro",
  hold,
  demand: { cpu: 4, memoryBytes: 9_437_184_000 },
  use: { resource: "memory", times: 1, heldBytes: 19_327_352_832, footprint: true, overMs: 60_000 },
};
const wake: TypedWake & { facts: OverAskFacts } = {
  once: `heavy-run-over-ask:macbook:${hold}:memory:1`,
  facts,
};

/** A helper whose turn runs, with what its client answers when asked to move its commands. */
async function working(backgroundCommands?: () => Promise<boolean>) {
  const helper = fakeHelper();
  const did: string[] = [];
  const steer = helper.steer.getMockImplementation();
  helper.steer.mockImplementation(async (text, images, order) => {
    did.push(text);
    await steer?.(text, images, order);
  });
  if (backgroundCommands)
    helper.backgroundCommands = () => {
      did.push("moved");
      return backgroundCommands();
    };
  const h = setup(helper);
  const { taskId } = await h.supervisor.intake.commission({
    title: "Voice the reel",
    intent: intentOf("Voice the reel"),
  });
  await tick();
  return { h, taskId, did, helper };
}

describe("a run past its ask reaches its helper", () => {
  it("moves the command its turn waits on first, and the wake says so", async () => {
    const { h, taskId, did } = await working(async () => true);
    await h.supervisor.steer.heavyRunOverAsk(taskId, wake);
    expect(did).toEqual(["moved", renderWake({ facts: { ...facts, moved: true } })]);
  });

  it.each<[string, (() => Promise<boolean>) | undefined]>([
    ["has nothing to move", async () => false],
    ["refuses", () => Promise.reject(new Error("no such task"))],
    ["is not Claude's", undefined],
  ])("steers as any wake when its client %s", async (_case, answer) => {
    const { h, taskId, did } = await working(answer);
    await h.supervisor.steer.heavyRunOverAsk(taskId, wake);
    expect(did.at(-1)).toBe(renderWake({ facts }));
  });

  it("steers after five seconds when no answer comes back", async () => {
    const { h, taskId, did } = await working(() => new Promise(() => {}));
    const sent = h.supervisor.steer.heavyRunOverAsk(taskId, wake);
    await vi.advanceTimersByTimeAsync(4_900);
    expect(did).toEqual(["moved"]);
    await vi.advanceTimersByTimeAsync(200);
    await sent;
    expect(did).toEqual(["moved", renderWake({ facts })]);
  });

  it("tells one level once, however often the home sees it, and moves nothing for a told one", async () => {
    const { h, taskId, did } = await working(async () => true);
    await h.supervisor.steer.heavyRunOverAsk(taskId, wake);
    await h.supervisor.steer.heavyRunOverAsk(taskId, wake);
    expect(did).toHaveLength(2);
  });

  it("moves nothing for a helper whose turn has ended", async () => {
    const { h, taskId, did, helper } = await working(async () => true);
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    await h.supervisor.steer.heavyRunOverAsk(taskId, wake);
    await tick();
    expect(did).toEqual([]);
    expect(helper.promptCalls.at(-1)).toBe(renderWake({ facts }));
  });
});
