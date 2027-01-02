import { chmodSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { playtestPlanSchema } from "@shared/playtest";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { HostGameDesktop } from "../host";
import { judge } from "./judge";
import { play } from "./runner";
import { longestPlay, windowsGames } from "./windowsGame";

/**
 * When the runner may press a key on the person's own screen
 * (docs/playtest.md, "Windows games"), against a stand-in for Windows'
 * desktop. `tests/fixtures/playtest/windows/trial.ts` plays a real game.
 */

const plan = playtestPlanSchema.parse({
  name: "Square",
  target: "windows",
  start: { program: "game.exe" },
  seed: 7,
  steps: [
    { forMs: 100, picture: "start" },
    { key: "ArrowLeft", forMs: 400, picture: "left" },
    { forMs: 300 },
    { key: "ArrowRight", forMs: 400, picture: "right" },
  ],
  limits: { firstPictureMs: 3_000, minFps: 1 },
});

function setUp(script = "exec sleep 20") {
  const gameDir = scratchDir("heygm-windows-game-");
  writeFileSync(join(gameDir, "game.exe"), `#!/bin/sh\n${script}\n`);
  chmodSync(join(gameDir, "game.exe"), 0o755);
  const area = { id: 7, x: 10, y: 20, width: 200, height: 100 };
  const state = { front: true, shown: true, idle: 10_000, mouseHeld: true, opening: false };
  let openedAt = 0;
  const pressed: string[] = [];
  let game = 0;
  let frame = 0;
  const desktop: HostGameDesktop = {
    idleMs: () => state.idle,
    hold: (pid) => {
      game = pid;
      return {
        pids: () => [pid],
        memoryMb: () => 20,
        end: () => {
          try {
            process.kill(pid, "SIGKILL");
          } catch {}
        },
      };
    },
    biggestWindow: () => {
      if (state.shown) openedAt ||= Date.now();
      return state.shown ? area : null;
    },
    area: () => (state.shown ? area : null),
    frontPid: () => (state.front ? game : 1),
    bringToFront: vi.fn(),
    hung: () => false,
    askToClose: vi.fn(() => {
      process.kill(game, "SIGTERM");
    }),
    key: ({ virtualKey }, down) => pressed.push(`${virtualKey} ${down ? "down" : "up"}`),
    pointer: () => {},
    button: () => {},
    pointerAt: () => ({ x: 1, y: 2 }),
    freeMouse: vi.fn(() => {
      state.mouseHeld = false;
    }),
    camera: () => ({
      take: async (_x, _y, into) => {
        frame++;
        into.fill(0);
        openedAt ||= Date.now();
        // What is behind a new window shows through it, then only its own black.
        if (state.opening && Date.now() - openedAt > 200) return;
        into.fill(255, 0, 400 + (frame % 200) * 4);
      },
      close: async () => {},
    }),
    picture: async () => Buffer.alloc(0),
    graphics: () => "Stand-in graphics card",
  };
  const run = async (how: { spareMs?: number; signal?: AbortSignal } = {}) => {
    const seen = await play(windowsGames(desktop, how.spareMs), {
      plan,
      gameDir,
      withoutInput: false,
      signal: how.signal ?? new AbortController().signal,
    });
    const { checks } = judge(plan, seen);
    return {
      seen,
      failed: checks.filter((check) => check.result === "failed").map((check) => check.id),
      unsure: checks.filter((check) => check.result === "could-not-tell").map((check) => check.id),
    };
  };
  const pressedLeft = () => vi.waitFor(() => expect(pressed).toContain("37 down"), 5_000);
  return { desktop, state, pressed, run, pressedLeft };
}

// The stand-in game is a shell script.
describe.skipIf(process.platform === "win32")("a Windows game on the person's screen", () => {
  it("presses the plan's keys and always frees the mouse", async () => {
    const { desktop, state, pressed, run } = setUp();
    const { failed } = await run();
    expect(failed).toEqual([]);
    expect(pressed).toEqual(["37 down", "37 up", "39 down", "39 up"]);
    expect(state.mouseHeld).toBe(false);
    // The pointer goes back to where the person left it.
    expect(desktop.freeMouse).toHaveBeenLastCalledWith({ x: 1, y: 2 });
  });

  it("lets go and presses nothing more once the person switches away", async () => {
    const { state, pressed, run, pressedLeft } = setUp();
    const running = run();
    await pressedLeft();
    state.front = false;
    const { failed, unsure, seen } = await running;
    expect(pressed).toEqual(["37 down", "37 up"]);
    expect(state.mouseHeld).toBe(false);
    expect(failed).toEqual([]);
    expect(unsure).toContain("steps-done");
    expect(seen.end).toBeNull();
  });

  it("blames nobody for a key cut short when the game comes straight back", async () => {
    const { state, pressed, run, pressedLeft } = setUp();
    const running = run();
    await pressedLeft();
    state.front = false;
    await vi.waitFor(() => expect(pressed).toContain("37 up"));
    state.front = true;
    const { failed, unsure } = await running;
    expect(failed).toEqual([]);
    expect(unsure).toContain("steps-done");
    expect(pressed).not.toContain("39 down");
  });

  it("waits for a game that closes one window before it opens the next", async () => {
    const { state, run, pressed } = setUp();
    const running = run();
    await vi.waitFor(() => expect(pressed).toContain("37 up"), 5_000);
    state.shown = false;
    setTimeout(() => {
      state.shown = true;
    }, 900);
    expect((await running).seen.stepsDone).toBe(plan.steps.length);
  });

  it("presses nothing in a game Windows never brings to the front", async () => {
    const { desktop, state, pressed, run } = setUp();
    state.front = false;
    const { failed, unsure } = await run();
    expect(desktop.bringToFront).toHaveBeenCalled();
    expect(pressed).toEqual([]);
    expect(failed).toEqual([]);
    expect(unsure).toContain("first-picture");
  });

  it("ends the game at the fixed time, and does not blame the game for it", async () => {
    const { state, run, pressedLeft } = setUp();
    // Everything the plan needs, less enough to end while the first key is held.
    const running = run({ spareMs: 700 - longestPlay(plan, 0) });
    await Promise.race([pressedLeft().catch(() => {}), running]);
    const { seen } = await running;
    expect(seen.end).toBeNull();
    expect(seen.doubt).toBe("The test reached its fixed end time.");
    expect(state.mouseHeld).toBe(false);
  });

  it("says a game that ended by itself did", async () => {
    const { run } = setUp("sleep 0.5; exit 3");
    const { seen, failed } = await run();
    expect(seen.end?.code).toBe(3);
    expect(failed).toContain("stays-open");
  });

  it("starts nothing while the keyboard is in use", async () => {
    const { state, pressed, run } = setUp();
    state.idle = 0;
    const stop = new AbortController();
    const running = run({ signal: stop.signal });
    setTimeout(() => stop.abort(), 300);
    await expect(running).rejects.toThrow("The test was stopped before it began.");
    expect(pressed).toEqual([]);
  });

  it("does not take what shows through a window that is still opening for the game's picture", async () => {
    const { state, run } = setUp();
    state.opening = true;
    expect((await run()).failed).toContain("first-picture");
  });

  it("does not count that wait as the game's loading", async () => {
    const { state, run } = setUp();
    state.idle = 0;
    setTimeout(() => {
      state.idle = 10_000;
    }, 1_200);
    const { seen } = await run();
    expect((seen.firstPictureAt ?? Number.POSITIVE_INFINITY) - seen.startedAt).toBeLessThan(1_000);
  });
});
