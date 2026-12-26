import { overallResult, playtestPlanSchema } from "@shared/playtest";
import { describe, expect, it } from "vitest";
import { growthPerSecond, judge, type Measured } from "./judge";

const plan = playtestPlanSchema.parse({
  name: "Start",
  target: "web",
  start: { folder: "." },
  seed: 1,
  steps: [{ picture: "one", forMs: 3_000 }],
});

function measured(more: Partial<Measured> = {}): Measured {
  const rgb = Buffer.alloc(32 * 32 * 3, 255);
  rgb.fill(0, 0, 1_024);
  const picture = { width: 32, height: 32, rgb };
  return {
    startedAt: 0,
    firstPictureAt: 500,
    endedAt: 3_500,
    end: null,
    doubt: null,
    unanswered: false,
    stepsDone: 1,
    waits: [],
    frames: Array.from({ length: 210 }, (_, index) => index * (1_000 / 60)),
    looksPerSecond: null,
    memory: Array.from({ length: 9 }, (_, index) => ({ at: index * 500, mb: 100 })),
    pictures: new Map([["one", picture]]),
    log: [],
    outside: [],
    graphicsCard: true,
    quit: undefined,
    ...more,
  };
}
const result = (more: Partial<Measured>, id: string) =>
  judge(plan, measured(more)).checks.find((check) => check.id === id)?.result;

describe("judging a run", () => {
  it("passes a game with nothing wrong", () => {
    const { checks } = judge(plan, measured());
    expect(checks.filter((check) => check.result !== "passed")).toEqual([]);
    expect(overallResult(checks)).toBe("passed");
  });

  it("never passes what it could not measure", () => {
    expect(result({ frames: null }, "no-freeze")).toBe("could-not-tell");
    expect(overallResult([])).toBe("not-tested");
    expect(overallResult([{ result: "passed" }, { result: "could-not-tell" }])).toBe(
      "could-not-tell",
    );
    expect(overallResult([{ result: "could-not-tell" }, { result: "failed" }])).toBe("failed");
  });

  it("fails a slow game, but cannot tell without a graphics card", () => {
    const frames = Array.from({ length: 35 }, (_, index) => index * 100);
    expect(result({ frames }, "frame-rate")).toBe("failed");
    expect(result({ frames, graphicsCard: false }, "frame-rate")).toBe("could-not-tell");
  });

  it("does not blame a game for what it could not do in time without a graphics card", () => {
    const reacts = playtestPlanSchema.parse({
      ...plan,
      steps: [{ picture: "one", forMs: 3_000 }, { picture: "two" }],
      checks: [{ kind: "changes", id: "reacts", before: "one", after: "two", atLeast: 0.5 }],
    });
    const same = [...measured().pictures.values()][0];
    if (!same) throw new Error("The stand-in run has no picture.");
    const pictures = new Map([
      ["one", same],
      ["two", same],
    ]);
    const frames = Array.from({ length: 35 }, (_, index) => index * 100);
    const reactsIn = (more: Partial<Measured>) =>
      judge(reacts, measured({ pictures, stepsDone: 2, ...more })).checks.find(
        (check) => check.id === "reacts",
      )?.result;
    expect(reactsIn({ graphicsCard: false })).toBe("failed");
    expect(reactsIn({ graphicsCard: true, frames })).toBe("failed");
    expect(reactsIn({ graphicsCard: false, frames })).toBe("could-not-tell");
  });

  it("fails on an error in the log, and not on a line that says there were none", () => {
    expect(result({ log: ["Uncaught TypeError: x is null"] }, "clean-log")).toBe("failed");
    expect(result({ log: ["Build finished: 0 errors"] }, "clean-log")).toBe("passed");
  });

  it("counts a loading screen neither as a freeze nor as slow play, and holds it to its own limit", () => {
    const loads = playtestPlanSchema.parse({
      ...plan,
      steps: [
        { waitFor: { id: "world-loads", color: [0, 255, 0], withinMs: 10_000 } },
        { picture: "one", forMs: 3_000 },
      ],
    });
    const run = (found: boolean) =>
      judge(
        loads,
        measured({
          stepsDone: found ? 2 : 0,
          endedAt: 13_500,
          waits: [{ id: "world-loads", from: 500, to: 10_500, found }],
          frames: Array.from({ length: 181 }, (_, index) => 10_500 + index * (1_000 / 60)),
          memory: Array.from({ length: 27 }, (_, index) => ({
            at: index * 500 + 500,
            mb: Math.min(400, 100 + index * 15),
          })),
        }),
      );
    const passed = run(true);
    expect(passed.checks.filter((check) => check.result === "failed")).toEqual([]);
    expect(passed.numbers.fps).toBeGreaterThan(55);
    expect(run(false).checks.find((check) => check.id === "world-loads")?.result).toBe("failed");
  });

  it("measures growth as a line through every reading", () => {
    expect(
      growthPerSecond([
        { at: 0, mb: 100 },
        { at: 1_000, mb: 110 },
        { at: 2_000, mb: 120 },
      ]),
    ).toBeCloseTo(10);
  });
});
