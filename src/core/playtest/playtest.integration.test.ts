import { chmodSync, cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type PlaytestPlan, playtestPlanSchema } from "@shared/playtest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { chromePages, chromeProgram } from "../../../tests/helpers/playtestPages";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { judge } from "./judge";
import { findProgram, startLinuxGame } from "./linuxGame";
import { play } from "./runner";
import { webGames } from "./webGame";

/**
 * The runner against real games (docs/playtest.md, "Tests"): a good build
 * passes, and each build broken on purpose is caught for the right reason.
 */
// Each case plays about five seconds of a game (docs/test-cohorts.md budget).
vi.setConfig({ testTimeout: 40_000 });

const fixtures = resolve(import.meta.dirname, "../../../tests/fixtures/playtest");
const chrome = chromeProgram();

const moves = (direction: "left" | "right", before: string, after: string) => ({
  kind: "moves" as const,
  id: `moves-${direction}`,
  before,
  after,
  color: [0, 255, 0] as [number, number, number],
  direction,
  atLeastPx: 40,
});
const steps = [
  { forMs: 300, picture: "start" },
  { key: "ArrowLeft" as const, forMs: 700, picture: "left" },
  { key: "ArrowRight" as const, forMs: 1_200, picture: "right" },
  { forMs: 2_600, picture: "end" },
];
const checks = [moves("left", "start", "left"), moves("right", "left", "right")];

async function result(
  start: Parameters<typeof play>[0],
  plan: PlaytestPlan,
  gameDir: string,
  withoutInput = false,
) {
  const run = await play(start, {
    plan,
    gameDir,
    withoutInput,
    signal: new AbortController().signal,
  });
  const judged = judge(plan, run);
  const not = (kind: string) =>
    judged.checks.filter((check) => check.result === kind).map((check) => check.id);
  return { ...judged, failed: not("failed"), unsure: not("could-not-tell"), run };
}

describe.skipIf(!chrome)("a web game", () => {
  const start = webGames(chromePages(chrome));
  const web = playtestPlanSchema.parse({
    name: "Catch",
    target: "web",
    start: { folder: "web" },
    seed: 7,
    screen: { width: 640, height: 360 },
    steps,
    checks,
    limits: { firstPictureMs: 8_000, minFps: 20, frozenMs: 1_500, maxMemoryMb: 500 },
  });
  const gameDir = (fault: string): string => {
    const folder = scratchDir("heygm-playtest-web-");
    cpSync(join(fixtures, "web"), join(folder, "web"), { recursive: true });
    const page = join(folder, "web/index.html");
    writeFileSync(
      page,
      readFileSync(page, "utf8").replace(
        "<canvas",
        () => `<script>globalThis.FAULT = "${fault}";</script><canvas`,
      ),
    );
    return folder;
  };

  // A computer's very first Chrome reads itself from disk, which can outlast a
  // game's limit when five start at once: that wait is no game's own.
  beforeAll(async () => {
    const plan = playtestPlanSchema.parse({
      ...web,
      steps: [{ forMs: 200, picture: "start" }],
      checks: [],
      limits: { ...web.limits, firstPictureMs: 45_000 },
    });
    await result(start, plan, gameDir(""));
  }, 60_000);

  it.concurrent("passes when it works", async () => {
    const { failed, unsure, numbers } = await result(start, web, gameDir(""));
    expect({ failed, unsure }).toEqual({ failed: [], unsure: [] });
    expect(numbers.fps).toBeGreaterThan(20);
  });

  it.concurrent("hears a press", async () => {
    const plan = playtestPlanSchema.parse({
      ...web,
      steps: [
        { forMs: 200, picture: "before" },
        { press: { x: 0.5, y: 0.5 }, forMs: 300 },
        { forMs: 200, picture: "after" },
      ],
      checks: [{ kind: "changes", id: "reacts", before: "before", after: "after", atLeast: 0.2 }],
    });
    expect((await result(start, plan, gameDir(""))).failed).toEqual([]);
    expect((await result(start, plan, gameDir(""), true)).failed).toEqual(["reacts"]);
  });

  it.concurrent("does not take a splash screen for a loaded game", async () => {
    const waiting = (withinMs: number) =>
      playtestPlanSchema.parse({
        ...web,
        steps: [{ waitFor: { id: "world-loads", color: [0, 255, 0], withinMs } }, ...steps],
      });
    // Its still splash lasts longer than a freeze may, and is not one.
    const loads = await result(start, waiting(8_000), gameDir("loads"));
    expect({ failed: loads.failed, unsure: loads.unsure }).toEqual({ failed: [], unsure: [] });
    expect(loads.run.waits[0]).toMatchObject({ found: true });
    const never = await result(start, waiting(2_000), gameDir("never-loads"));
    expect(never.failed).toEqual(["steps-done", "world-loads"]);
  });

  it.concurrent.each([
    ["throw", ["no-freeze", "clean-log"], []],
    ["freeze", ["no-freeze"], []],
    // The page still answers, and only the game's own loop has stopped.
    ["stall", ["no-freeze"], []],
    ["blank", ["first-picture"], []],
    ["deaf", ["moves-left", "moves-right"], []],
    ["slow", [], ["frame-rate"]],
    ["outside", [], ["own-files"]],
  ] as const)("catches %s", async (fault, failed, unsure) => {
    const seen = await result(start, web, gameDir(fault));
    expect(seen).toMatchObject({
      failed: expect.arrayContaining([...failed]),
      unsure: expect.arrayContaining([...unsure]),
    });
    if (failed.length === 0) expect(seen.failed).toEqual([]);
  });
});

describe.skipIf(process.platform !== "linux" || !(await findProgram("Xvfb")))(
  "a Linux game",
  () => {
    const linux = (fault: string) =>
      playtestPlanSchema.parse({
        name: "Square",
        target: "linux",
        start: { program: "build/game.mjs", env: { FAULT: fault } },
        seed: 7,
        screen: { width: 640, height: 480 },
        steps,
        checks,
        quitKey: "Escape",
        limits: { firstPictureMs: 4_000, frozenMs: 1_500, maxMemoryMb: 500 },
      });
    const gameDir = scratchDir("heygm-playtest-linux-");
    mkdirSync(join(gameDir, "build"));
    cpSync(join(fixtures, "x11-game.mjs"), join(gameDir, "build/game.mjs"));
    chmodSync(join(gameDir, "build/game.mjs"), 0o755);

    it.concurrent("passes when it works, and closes with its key", async () => {
      const { failed, unsure, run } = await result(startLinuxGame, linux(""), gameDir);
      expect({ failed, unsure, log: run.log }).toEqual({ failed: [], unsure: [], log: ["seed 7"] });
    });

    it.concurrent("fails its own checks when the keys are left out", async () => {
      const { failed } = await result(startLinuxGame, linux(""), gameDir, true);
      expect(failed).toEqual(["moves-left", "moves-right"]);
    });

    it.concurrent.each([
      ["crash", ["stays-open"], []],
      ["exception", ["stays-open", "clean-log"], []],
      ["freeze", ["no-freeze"], []],
      ["blank", ["first-picture"], []],
      ["deaf", ["moves-left", "moves-right"], []],
      ["leak", ["memory-growth"], []],
      // Drawn without a graphics card, a slow game is a doubt, never a pass.
      ["slow", [], ["frame-rate"]],
    ] as const)("catches %s", async (fault, failed, unsure) => {
      const seen = await result(startLinuxGame, linux(fault), gameDir);
      expect(seen.failed).toEqual(expect.arrayContaining([...failed]));
      expect(seen.unsure).toEqual(expect.arrayContaining([...unsure]));
    });
  },
);
