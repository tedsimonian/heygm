import { type ChildProcess, spawn } from "node:child_process";
import { constants } from "node:fs";
import { access, readdir, readFile } from "node:fs/promises";
import { delimiter, dirname, join } from "node:path";
import type { Readable } from "node:stream";
import type { PlaytestKey } from "@shared/playtest";
import { hostEnv } from "../hostEnv";
import { CouldNotTell, NotTested, now, type RunningGame, type StartGame } from "./game";
import { gameFile } from "./gameFiles";
import { LogLines } from "./logLines";
import { type Window, X11 } from "./x11";

/**
 * A Linux game on a hidden screen of its own (Xvfb), so a test never takes
 * the person's keyboard or covers their work. The hidden screen has no
 * graphics card, which the report says.
 */

const KEY_SYMBOLS: Partial<Record<PlaytestKey, number>> = {
  ArrowLeft: 0xff51,
  ArrowUp: 0xff52,
  ArrowRight: 0xff53,
  ArrowDown: 0xff54,
  Space: 0x20,
  Enter: 0xff0d,
  Escape: 0xff1b,
  Tab: 0xff09,
  Shift: 0xffe1,
  Control: 0xffe3,
  Backspace: 0xff08,
};

export async function findProgram(
  name: string,
  path = hostEnv().PATH ?? "",
): Promise<string | null> {
  for (const folder of path.split(delimiter)) {
    if (!folder) continue;
    const file = join(folder, name);
    try {
      await access(file, constants.X_OK);
      return file;
    } catch {}
  }
  return null;
}

/** Resident memory of every program in one process group, in MB. */
async function groupMemory(group: number): Promise<number | null> {
  const names = (await readdir("/proc")).filter((name) => /^\d+$/.test(name));
  const pages = await Promise.all(
    names.map(async (name) => {
      try {
        const stat = await readFile(`/proc/${name}/stat`, "utf8");
        // The name may hold spaces and brackets, so the fields count from its last bracket.
        const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
        if (Number(fields[2]) !== group) return null;
        return Number((await readFile(`/proc/${name}/statm`, "utf8")).split(" ")[1]);
      } catch {
        return null; // The program ended while it was read.
      }
    }),
  );
  const own = pages.filter((each) => each !== null);
  return own.length === 0 ? null : (own.reduce((sum, each) => sum + each, 0) * 4_096) / 1e6;
}

const gone = (child: ChildProcess): boolean =>
  child.exitCode !== null || child.signalCode !== null || child.pid === undefined;

function ended(child: ChildProcess, ms: number): Promise<void> {
  if (gone(child)) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/** A hidden screen of its own; end its `child` when done. */
export async function openScreen(size: { width: number; height: number }) {
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  const program = await findProgram("Xvfb");
  if (!program)
    throw new NotTested(
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      "Linux games are tested on a hidden screen, and this computer has no Xvfb to make one.",
    );
  const child = spawn(
    program,
    ["-displayfd", "3", "-screen", "0", `${size.width}x${size.height}x24`, "-nolisten", "tcp"],
    { env: hostEnv(), stdio: ["ignore", "ignore", "ignore", "pipe"] },
  );
  const display = await new Promise<number>((resolve, reject) => {
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    const refuse = () => reject(new NotTested("The hidden screen did not start."));
    const timer = setTimeout(refuse, 10_000);
    child.once("error", refuse);
    child.once("exit", refuse);
    let said = "";
    (child.stdio[3] as Readable).on("data", (chunk: Buffer) => {
      said += chunk.toString("latin1");
      if (!said.includes("\n")) return;
      clearTimeout(timer);
      child.off("exit", refuse);
      resolve(Number(said.trim()));
    });
  }).catch((error: unknown) => {
    child.kill("SIGKILL");
    throw error;
  });
  return { child, display };
}

// i18n-exempt: the report, served to the studio (docs/playtest.md)
export const startLinuxGame: StartGame = async ({ plan, gameDir }) => {
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  if (!("program" in plan.start)) throw new NotTested("The plan names no program to start.");
  const program = await gameFile(gameDir, plan.start.program);
  const screen = await openScreen(plan.screen);
  const log = new LogLines();
  let x: X11 | undefined;
  let game: ChildProcess | undefined;
  let end: ReturnType<RunningGame["ended"]> = null;
  const stop = async (): Promise<void> => {
    if (game?.pid !== undefined) {
      // Its whole group, so nothing the game started is left behind.
      try {
        process.kill(-game.pid, "SIGKILL");
      } catch {}
      await ended(game, 5_000);
    }
    x?.close();
    screen.child.kill("SIGTERM");
    await ended(screen.child, 2_000);
    if (!gone(screen.child)) screen.child.kill("SIGKILL");
  };
  try {
    x = await X11.open(screen.display);
    const env = hostEnv();
    // A game that finds the person's own screen or sound would use it.
    for (const name of ["WAYLAND_DISPLAY", "XAUTHORITY", "PULSE_SERVER"]) delete env[name];
    game = spawn(program, plan.start.args, {
      cwd: dirname(program),
      env: {
        ...env,
        ...plan.start.env,
        DISPLAY: `:${screen.display}`,
        XDG_SESSION_TYPE: "x11",
        GDK_BACKEND: "x11",
        SDL_VIDEODRIVER: "x11",
        SDL_AUDIODRIVER: "dummy",
        PYTHONUNBUFFERED: "1",
        ...(plan.seed === null ? {} : { HEYGM_SEED: String(plan.seed) }),
      },
      stdio: ["ignore", "pipe", "pipe"],
      detached: true,
    });
  } catch (error) {
    await stop();
    throw error;
  }
  const screenNow = x;
  const child = game;
  child.once("error", (error) => {
    log.add(`The program could not start: ${error.message}\n`);
    end ??= { at: now(), code: 127, signal: null };
  });
  child.once("exit", (code, signal) => {
    end ??= { at: now(), code, signal };
  });
  child.stdout?.on("data", (chunk: Buffer) => log.add(chunk.toString("utf8")));
  child.stderr?.on("data", (chunk: Buffer) => log.add(chunk.toString("utf8")));

  let window: Window | null = null;
  const frames: number[] = [];
  return {
    ready: async () => {
      const biggest = await screenNow.biggestWindow();
      if (biggest && biggest.id !== window?.id) {
        // A splash screen gives way to the game: follow the newest biggest window.
        screenNow.watch(biggest.id, (area, whole) => {
          // Only a whole redraw is a frame; a big picture may arrive in strips, the first at the top.
          if (biggest.id !== window?.id || area.y > 0 || area.width < whole.width * 0.9) return;
          frames.push(now());
        });
        screenNow.focus(biggest.id);
        screenNow.pointer(
          biggest.x + Math.floor(biggest.width / 2),
          biggest.y + Math.floor(biggest.height / 2),
        );
      }
      window = biggest;
      return window !== null;
    },
    picture: async () => {
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      if (!window) throw new CouldNotTell("The game has no window.");
      window = await screenNow.geometry(window.id);
      return screenNow.picture(window);
    },
    key: async (key, down) => {
      screenNow.key(KEY_SYMBOLS[key] ?? key.charCodeAt(0), down);
    },
    press: async (at, down) => {
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      if (!window) throw new CouldNotTell("The game has no window.");
      screenNow.pointer(
        Math.round(window.x + at.x * (window.width - 1)),
        Math.round(window.y + at.y * (window.height - 1)),
      );
      screenNow.button(down);
    },
    frames: () => frames,
    ended: () => end,
    memoryMb: async () => (child.pid === undefined ? null : groupMemory(child.pid)),
    log: () => log.lines(),
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    drawnBy: async () => ({ name: "a hidden screen (Xvfb)", graphicsCard: false }),
    stop,
  };
};

/** Used by the engine check, which names what a Linux test needs. */
// i18n-exempt: a program's name
export const linuxScreenProgram = (): Promise<string | null> => findProgram("Xvfb");
