import { type ChildProcess, spawn } from "node:child_process";
import { dirname } from "node:path";
import type { PlaytestKey, PlaytestPlan } from "@shared/playtest";
import type { HostGameDesktop, HostGameWindow, HostWindowId } from "../host";
import { hostEnv } from "../hostEnv";
import { CouldNotTell, NotTested, now, pause, type RunningGame, type StartGame } from "./game";
import { gameFile } from "./gameFiles";
import { LogLines } from "./logLines";
import type { Picture } from "./picture";

/**
 * A Windows game in a window the person can see (docs/playtest.md, "Windows
 * games"). It is never hidden: a game that takes the mouse in a window nobody
 * sees leaves the person without one. A key is pressed only while the game is
 * in front; as it leaves the front every key is let go, the mouse is freed
 * and the test ends. A fixed time ends it whatever happens.
 */

/** Never pop up while the person is typing. */
const IDLE_MS = 3_000;
const IDLE_WAIT_MS = 120_000;
const WATCH_MS = 50;
/** A game that closes itself leaves the front first: wait this long before blaming the person. */
const LEAVES_MS = 500;
/** A game may close its first window before it opens the next. */
const BETWEEN_WINDOWS_MS = 3_000;
const ASK_FRONT_MS = 500;
/** Windows fades a new window in, and what is behind it shows through until then. */
const OPENS_MS = 400;
const CLOSE_MS = 2_000;
/** For what a plan does not count: pictures, waits for the front, the quit key and closing. */
const SPARE_MS = 60_000;
/** An exit code from here on is Windows' own word for a crash. */
const CRASH_CODES_FROM = 0xc0000000;
/** Look no more often than this, so the looking itself does not slow the game. */
const LOOK_MS = 8;

const VIRTUAL_KEYS: Partial<Record<PlaytestKey, { virtualKey: number; extended?: true }>> = {
  ArrowLeft: { virtualKey: 0x25, extended: true },
  ArrowUp: { virtualKey: 0x26, extended: true },
  ArrowRight: { virtualKey: 0x27, extended: true },
  ArrowDown: { virtualKey: 0x28, extended: true },
  Space: { virtualKey: 0x20 },
  Enter: { virtualKey: 0x0d },
  Escape: { virtualKey: 0x1b },
  Tab: { virtualKey: 0x09 },
  Shift: { virtualKey: 0x10 },
  Control: { virtualKey: 0x11 },
  Backspace: { virtualKey: 0x08 },
};
const keyOf = (key: PlaytestKey): { virtualKey: number; extended: boolean } => ({
  extended: false,
  // A letter's or a digit's code is its capital's.
  ...(VIRTUAL_KEYS[key] ?? { virtualKey: key.toUpperCase().charCodeAt(0) }),
});

/** Windows draws with these when it has no graphics card's own driver. */
const DRAWN_BY_PROCESSOR = /basic (display|render)|remote display|indirect display/i;

/** The longest a plan may hold the screen, which the person is told before they agree. */
export function longestPlay(plan: PlaytestPlan, spareMs = SPARE_MS): number {
  const steps = plan.steps.reduce(
    (sum, step) => sum + step.forMs + (step.waitFor?.withinMs ?? 0),
    0,
  );
  return plan.limits.firstPictureMs + steps + spareMs;
}

const pictureOf = ({ width, height }: HostGameWindow, bgra: Buffer): Picture => {
  const rgb = Buffer.allocUnsafe(width * height * 3);
  for (let from = 0, to = 0; to < rgb.length; from += 4, to += 3) {
    rgb[to] = bgra[from + 2] ?? 0;
    rgb[to + 1] = bgra[from + 1] ?? 0;
    rgb[to + 2] = bgra[from] ?? 0;
  }
  return { width, height, rgb };
};

async function untilIdle(desktop: HostGameDesktop, signal: AbortSignal): Promise<void> {
  const until = now() + IDLE_WAIT_MS;
  while (desktop.idleMs() < IDLE_MS) {
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    if (signal.aborted) throw new NotTested("The test was stopped before it began.");
    if (now() > until)
      throw new NotTested(
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        "The keyboard and mouse were in use for 2 minutes, so the game was not started.",
      );
    await pause(200);
  }
}

export const windowsGames =
  (desktop: HostGameDesktop, spareMs?: number): StartGame =>
  async ({ plan, gameDir, signal }) => {
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    if (!("program" in plan.start)) throw new NotTested("The plan names no program to start.");
    const program = await gameFile(gameDir, plan.start.program);
    await untilIdle(desktop, signal);
    const pointerBefore = desktop.pointerAt();
    const log = new LogLines();
    let end: ReturnType<RunningGame["ended"]> = null;
    let endedHere = false;
    const startedAt = now();
    const child: ChildProcess = spawn(program, plan.start.args, {
      cwd: dirname(program),
      env: {
        ...hostEnv(),
        ...plan.start.env,
        PYTHONUNBUFFERED: "1",
        ...(plan.seed === null ? {} : { HEYGM_SEED: String(plan.seed) }),
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    const gone = new Promise<void>((resolve) => {
      child.once("error", (error) => {
        log.add(`The program could not start: ${error.message}\n`);
        end ??= { at: now(), code: 127, signal: null };
        resolve();
      });
      child.once("exit", (code, ended) => {
        // A game this test ended did not end by itself.
        if (!endedHere)
          end ??= {
            at: now(),
            code,
            signal: code !== null && code >= CRASH_CODES_FROM ? "crashed" : ended,
          };
        resolve();
      });
    });
    child.stdout?.on("data", (chunk: Buffer) => log.add(chunk.toString("utf8")));
    child.stderr?.on("data", (chunk: Buffer) => log.add(chunk.toString("utf8")));

    let held: ReturnType<HostGameDesktop["hold"]> | null = null;
    if (child.pid !== undefined)
      try {
        held = desktop.hold(child.pid);
      } catch (error) {
        // A game that could not be ended for certain is not played.
        child.kill();
        if (end === null)
          throw new NotTested(
            // i18n-exempt: the report, served to the studio (docs/playtest.md)
            `The game was not played: ${error instanceof Error ? error.message : String(error)}`,
          );
      }

    let window: HostGameWindow | null = null;
    let wasInFront = false;
    let leftAt: number | null = null;
    let cutShort = false;
    let doubt: string | null = null;
    let askedFrontAt = 0;
    let stopped = false;
    const keys = new Set<PlaytestKey>();
    let button = false;

    /** Where the game's window is, while it is in front and shown; it may be another window than before. */
    const shown = (): HostGameWindow | null => {
      const pids = held?.pids() ?? [];
      if (!pids.includes(desktop.frontPid())) return null;
      const area = window && desktop.area(window.id);
      if (area) return area;
      const other = desktop.biggestWindow(pids);
      window = other ?? window;
      return other;
    };
    const inFront = (): boolean => shown() !== null;
    /** Lets every key go and frees the mouse, at any time; true when something was held. */
    const letGo = (): boolean => {
      const holding = keys.size > 0 || button;
      for (const key of [...keys]) {
        keys.delete(key);
        try {
          desktop.key(keyOf(key), false);
        } catch {}
      }
      if (button) {
        button = false;
        try {
          desktop.button(false);
        } catch {}
      }
      desktop.freeMouse(null);
      return holding;
    };
    const endGame = (): void => {
      endedHere = true;
      held?.end();
      desktop.freeMouse(pointerBefore);
    };
    const watch = setInterval(() => {
      if (!wasInFront || end !== null || doubt !== null) return;
      if (inFront()) {
        leftAt = null;
        // A key let go halfway through its step says nothing of the game.
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        if (cutShort) doubt = "The game's window left the front while a key was held.";
        return;
      }
      const holding = letGo();
      // Windows puts a window of its own over a game that stopped answering.
      if (window && desktop.hung(window.id)) return;
      leftAt ??= now();
      cutShort = holding || cutShort;
      const windowless = desktop.biggestWindow(held?.pids() ?? []) === null;
      if (now() - leftAt >= (windowless ? BETWEEN_WINDOWS_MS : LEAVES_MS))
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        doubt = "The game's window left the front, so the test stopped and pressed nothing more.";
    }, WATCH_MS);
    const lastCall = setTimeout(
      () => {
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        doubt ??= "The test reached its fixed end time.";
        letGo();
        endGame();
      },
      longestPlay(plan, spareMs),
    );

    /** Waits until the game may be played; `watch` ends the wait when that does not come. */
    const mayPlay = async (): Promise<void> => {
      while (doubt === null && end === null && !inFront()) {
        if (window && desktop.hung(window.id))
          throw new Error("The game did not answer Windows any more.");
        await pause(10);
      }
      if (doubt !== null) throw new CouldNotTell(doubt);
    };

    // The newest picture, and when each different one was first seen.
    const frames: number[] = [];
    let looks = 0;
    let lookedSince = 0;
    let newest: { area: HostGameWindow; bgra: Buffer } | null = null;
    let looking: Promise<void> | null = null;
    const look = async (): Promise<void> => {
      let camera: ReturnType<HostGameDesktop["camera"]> | null = null;
      let size = "";
      let openId: HostWindowId = 0;
      let openedAt = 0;
      let spare: Buffer = Buffer.alloc(0);
      try {
        while (!stopped && end === null && doubt === null) {
          const began = now();
          const area = shown();
          if (!area) {
            await pause(WATCH_MS);
            continue;
          }
          if (openId !== area.id) {
            openId = area.id;
            openedAt = began;
          }
          if (began - openedAt < OPENS_MS) {
            await pause(OPENS_MS - (began - openedAt));
            continue;
          }
          if (size !== `${area.width}x${area.height}`) {
            await camera?.close();
            camera = desktop.camera(area.width, area.height);
            size = `${area.width}x${area.height}`;
            spare = Buffer.alloc(area.width * area.height * 4);
            newest = null;
          }
          await camera?.take(area.x, area.y, spare);
          // The game may have left the front while the picture was taken: then it shows something else.
          if (inFront()) {
            if (looks === 0) lookedSince = began;
            looks++;
            if (!newest?.bgra.equals(spare)) {
              const old: Buffer = newest?.bgra ?? Buffer.alloc(spare.length);
              newest = { area, bgra: spare };
              spare = old;
              frames.push(now());
            }
          }
          await pause(LOOK_MS - (now() - began));
        }
      } catch (error) {
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        doubt ??= `No picture could be taken: ${error instanceof Error ? error.message : String(error)}`;
      } finally {
        await camera?.close();
      }
    };

    return {
      startedAt,
      ready: async () => {
        if (!inFront()) {
          window = desktop.biggestWindow(held?.pids() ?? []);
          if (!window) return false;
          // Windows may still refuse.
          if (!wasInFront && now() - askedFrontAt > ASK_FRONT_MS) {
            // Politely first: that is enough where this app was in front.
            desktop.bringToFront(window.id, askedFrontAt > 0);
            askedFrontAt = now();
          }
          return false;
        }
        wasInFront = true;
        looking ??= look();
        return newest !== null;
      },
      picture: async () => {
        await mayPlay();
        // The next picture that is taken, so it shows what the last key did.
        const after = looks + 2;
        while (looks < after && doubt === null && end === null) await pause(4);
        if (doubt !== null) throw new CouldNotTell(doubt);
        // i18n-exempt: the report, served to the studio (docs/playtest.md)
        if (!newest) throw new CouldNotTell("The game has no window.");
        return pictureOf(newest.area, newest.bgra);
      },
      key: async (key, down) => {
        if (!down) {
          if (keys.delete(key)) desktop.key(keyOf(key), false);
          return;
        }
        await mayPlay();
        if (end !== null) return;
        keys.add(key);
        desktop.key(keyOf(key), true);
      },
      press: async (at, down) => {
        if (!down) {
          if (button) desktop.button(false);
          button = false;
          return;
        }
        await mayPlay();
        const area = shown();
        if (!area) return;
        desktop.pointer(
          Math.round(area.x + at.x * (area.width - 1)),
          Math.round(area.y + at.y * (area.height - 1)),
        );
        button = true;
        desktop.button(true);
      },
      frames: () => frames,
      looksPerSecond: () =>
        looks === 0 ? null : (looks * 1_000) / Math.max(1, (end?.at ?? now()) - lookedSince),
      ended: () => end,
      memoryMb: async () => {
        await mayPlay();
        return held?.memoryMb() ?? null;
      },
      log: () => log.lines(),
      doubt: () =>
        doubt ??
        (window && !wasInFront
          ? // i18n-exempt: the report, served to the studio (docs/playtest.md)
            "Windows did not bring the game to the front, so nothing was pressed."
          : null),
      drawnBy: async () => {
        const name = desktop.graphics();
        return { name, graphicsCard: name === "" ? null : !DRAWN_BY_PROCESSOR.test(name) };
      },
      stop: async () => {
        clearInterval(watch);
        clearTimeout(lastCall);
        stopped = true;
        letGo();
        try {
          if (end === null && !endedHere && window) {
            desktop.askToClose(window.id);
            await Promise.race([gone, pause(CLOSE_MS)]);
          }
        } finally {
          endGame();
        }
        await Promise.race([Promise.all([gone, looking]), pause(5_000)]);
      },
    };
  };
