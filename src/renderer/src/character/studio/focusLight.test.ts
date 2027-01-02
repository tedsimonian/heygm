import { describe, expect, it } from "vitest";
import { type FocusLightState, lightFrame, OUT_OF_FOCUS_LIGHT, restedLight } from "./focusLight";
import type { HelperFrame, StageFrame } from "./stageFrame";

/**
 * The project focus on the stage (the person's staged settings:
 * studio of other projects dim to a quarter of their light, nothing hides or
 * moves).
 */

const helper = (id: string, x: number): HelperFrame => ({
  id,
  x,
  y: 0,
  size: 40,
  alpha: 0.9,
  status: "working",
  phase: "landed",
  leaveMode: null,
  wait: null,
  asks: false,
  stumbledAt: 0,
  seed: 0.5,
});

const staged = (): StageFrame => ({
  studio: [helper("t-site-1", -60), helper("t-site-2", 0), helper("t-app", 60)],
  links: [],
  working: 3,
  idle: 0,
  scene: { halfWidth: 640, halfHeight: 280 },
});

const projectOf = (taskId: string) =>
  ({ "t-site-1": "p-site", "t-site-2": "p-site", "t-app": "p-app" })[taskId];

const alphaOf = (frame: StageFrame, id: string) => frame.studio.find((c) => c.id === id)?.alpha;

describe("lightFrame", () => {
  it("dims only the studio of other projects, and keeps every helper where it was", () => {
    const frame = staged();
    const lit = lightFrame(frame, { project: "p-site", projectOf }, new Map(), 0, 0);
    expect(lit.studio.map((c) => [c.id, c.x, c.y])).toEqual(
      frame.studio.map((c) => [c.id, c.x, c.y]),
    );
    expect(alphaOf(lit, "t-site-1")).toBe(alphaOf(frame, "t-site-1"));
    expect(alphaOf(lit, "t-site-2")).toBe(alphaOf(frame, "t-site-2"));
    expect(alphaOf(lit, "t-app")).toBeCloseTo((alphaOf(frame, "t-app") ?? 0) * OUT_OF_FOCUS_LIGHT);
  });

  it("lights every helper with no project focused, and one whose project it does not know", () => {
    const frame = staged();
    expect(lightFrame(frame, { project: null, projectOf }, new Map(), 0, 0)).toBe(frame);
    const unknown = lightFrame(
      frame,
      { project: "p-site", projectOf: () => undefined },
      new Map(),
      0,
      0,
    );
    expect(unknown).toBe(frame);
  });

  it("eases the light over the move and back, and cuts with no duration (reduced motion)", () => {
    const frame = staged();
    const state: FocusLightState = new Map();
    const full = alphaOf(frame, "t-app") ?? 0;
    lightFrame(frame, { project: null, projectOf }, state, 0, 360);
    const half = lightFrame(frame, { project: "p-site", projectOf }, state, 180, 360);
    expect(alphaOf(half, "t-app")).toBeCloseTo((full * (1 + OUT_OF_FOCUS_LIGHT)) / 2);
    const dim = lightFrame(frame, { project: "p-site", projectOf }, state, 180, 360);
    expect(alphaOf(dim, "t-app")).toBeCloseTo(full * OUT_OF_FOCUS_LIGHT);
    const back = lightFrame(frame, { project: null, projectOf }, state, 1, 0);
    expect(alphaOf(back, "t-app")).toBe(full);
  });
});

// The person's approved plan: while a helper's summary is open,
// the stage lights that helper's project with the same light, nothing moved.
describe("restedLight", () => {
  it("lights the project of the helper whose summary is open", () => {
    const frame = staged();
    const lit = lightFrame(
      frame,
      restedLight({ project: null, projectOf }, "t-app"),
      new Map(),
      0,
      0,
    );
    expect(alphaOf(lit, "t-app")).toBe(alphaOf(frame, "t-app"));
    expect(alphaOf(lit, "t-site-1")).toBeCloseTo(
      (alphaOf(frame, "t-site-1") ?? 0) * OUT_OF_FOCUS_LIGHT,
    );
  });

  it("gives way over a held focus while the summary is open, and puts it back after", () => {
    const held = { project: "p-site", projectOf };
    expect(restedLight(held, "t-app").project).toBe("p-app");
    expect(restedLight(held, null).project).toBe("p-site");
  });

  it("keeps the window's light for a helper whose project the board does not name", () => {
    const held = { project: "p-site", projectOf };
    expect(restedLight(held, "t-unknown").project).toBe("p-site");
    expect(restedLight({ project: null, projectOf }, "t-unknown").project).toBeNull();
  });
});
