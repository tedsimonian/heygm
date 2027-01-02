import { type ChildProcess, execFile, spawn } from "node:child_process";
import { readFile, realpath, rm } from "node:fs/promises";
import { join, sep } from "node:path";
import { promisify } from "node:util";
import type { HostGameDesktop } from "../../host";
import { hostEnv } from "../../hostEnv";
import { hostPlatform } from "../../platform";
import { openScreen } from "../../playtest/linuxGame";
import { decodePng, type Picture } from "../../playtest/picture";
import { type Window, X11 } from "../../playtest/x11";

/** The game's own programs, and the one window of theirs that is pictured. */
export type Desk = {
  child: ChildProcess;
  /** The biggest window the game shows now, and nothing else on the screen; null while it has none. */
  picture: () => Promise<Picture | null>;
  /** Leaves a title screen, where no key can reach the person's own work. */
  press?: () => Promise<void>;
  /** Ends the game and everything it started. */
  close: () => Promise<void>;
};

export type GameStart = { file: string; args: readonly string[]; shell: boolean; folder: string };
type OpenDesk = (start: GameStart, env: Record<string, string>) => Promise<Desk>;

const run = promisify(execFile);
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

function startGame({ file, args, shell, folder }: GameStart, env: NodeJS.ProcessEnv): ChildProcess {
  const windows = hostPlatform() === "win32";
  const child = spawn(file, [...args], {
    cwd: folder,
    env,
    shell,
    // Its own group, so that all of it ends together; Windows' job does that there.
    detached: !windows,
    // Hides the shell alone: a game started hidden would never show its window.
    windowsHide: shell,
    stdio: "ignore",
  });
  child.on("error", () => {});
  return child;
}

const endGroup = ({ pid }: ChildProcess): void => {
  if (pid === undefined) return;
  try {
    process.kill(-pid, "SIGKILL");
  } catch {} // It ended by itself.
};

/** Linux: a hidden screen of the game's own, so nothing shows on the person's (docs/playtest.md, "Linux games"). */
export const linuxDesk: OpenDesk = async (start, own) => {
  const screen = await openScreen({ width: 1280, height: 720 });
  let x: X11 | undefined;
  try {
    x = await X11.open(screen.display);
    const env: NodeJS.ProcessEnv = { ...hostEnv(), ...own };
    // A game that finds the person's own screen or sound would use it.
    for (const name of [
      "WAYLAND_DISPLAY",
      "XAUTHORITY",
      "PULSE_SERVER",
      "DBUS_SESSION_BUS_ADDRESS",
    ])
      delete env[name];
    Object.assign(env, {
      DISPLAY: `:${screen.display}`,
      XDG_SESSION_TYPE: "x11",
      GDK_BACKEND: "x11",
      SDL_VIDEODRIVER: "x11",
      SDL_AUDIODRIVER: "dummy",
    });
    const display = x;
    const child = startGame(start, env);
    let window: Window | null = null;
    return {
      child,
      picture: async () => {
        window = await display.biggestWindow();
        return window && display.picture(window);
      },
      press: async () => {
        if (!window) return;
        display.focus(window.id);
        const tap = async (way: (down: boolean) => void) => {
          way(true);
          await pause(80);
          way(false);
        };
        for (const key of [0xff0d, 0x20]) await tap((down) => display.key(key, down));
        display.pointer(window.x + (window.width >> 1), window.y + (window.height >> 1));
        await tap((down) => display.button(down));
      },
      close: async () => {
        endGroup(child);
        display.close();
        screen.child.kill("SIGTERM");
      },
    };
  } catch (error) {
    x?.close();
    screen.child.kill("SIGTERM");
    throw error;
  }
};

/** Windows: a job holds all the game starts, and Windows draws the one window again into a picture. */
export const windowsDesk =
  (desktop: HostGameDesktop): OpenDesk =>
  async (start, own) => {
    const pointer = desktop.pointerAt();
    const child = startGame(start, { ...hostEnv(), ...own });
    if (child.pid === undefined) throw new Error("The game did not start.");
    let held: ReturnType<HostGameDesktop["hold"]>;
    try {
      held = desktop.hold(child.pid);
    } catch (error) {
      child.kill();
      throw error;
    }
    return {
      child,
      picture: async () => {
        const window = desktop.biggestWindow(held.pids());
        if (!window) return null;
        const bgra = await desktop.picture(window);
        const rgb = Buffer.allocUnsafe(window.width * window.height * 3);
        for (let from = 0, to = 0; to < rgb.length; from += 4, to += 3) {
          rgb[to] = bgra[from + 2] ?? 0;
          rgb[to + 1] = bgra[from + 1] ?? 0;
          rgb[to + 2] = bgra[from] ?? 0;
        }
        return { width: window.width, height: window.height, rgb };
      },
      close: async () => {
        held.end();
        // A game that caught the mouse gives it back where it was.
        desktop.freeMouse(pointer);
      },
    };
  };

/** Every window on the screen with its program, without its picture or its title. */
// i18n-exempt: a script for macOS
const WINDOWS_SCRIPT = `ObjC.import("CoreGraphics");
JSON.stringify(ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo(17, 0)))
  .filter((one) => one.kCGWindowLayer === 0)
  .map((one) => ({ id: one.kCGWindowNumber, pid: one.kCGWindowOwnerPID,
    size: one.kCGWindowBounds.Width * one.kCGWindowBounds.Height })))`;
const SMALLEST = 100 * 100;

/** A Mac: its own `screencapture` takes one window by its number, once the person let HeyGM in. */
export const macDesk: OpenDesk = async (start, own) => {
  const env = { ...hostEnv(), ...own };
  const folder = `${await realpath(start.folder)}${sep}`;
  const child = startGame(start, env);
  /** What the game started, and a program of the copy that the Mac itself opened for it. */
  const programs = async (): Promise<number[]> => {
    const { stdout } = await run("/bin/ps", ["-axo", "pid=,ppid=,comm="], { env });
    const all = stdout.split("\n").flatMap((line) => {
      const [, pid, parent, path = ""] = /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line) ?? [];
      return pid ? [{ pid: Number(pid), parent: Number(parent), path }] : [];
    });
    const ours = new Set(all.flatMap(({ pid, path }) => (path.startsWith(folder) ? [pid] : [])));
    if (child.pid !== undefined) ours.add(child.pid);
    for (let before = -1; before !== ours.size; ) {
      before = ours.size;
      for (const { pid, parent } of all) if (ours.has(parent)) ours.add(pid);
    }
    return [...ours];
  };
  return {
    child,
    picture: async () => {
      const pids = await programs();
      const { stdout } = await run(
        "/usr/bin/osascript",
        ["-l", "JavaScript", "-e", WINDOWS_SCRIPT],
        { env },
      );
      const windows = JSON.parse(stdout) as { id: number; pid: number; size: number }[];
      const [window] = windows
        .filter(({ pid, size }) => pids.includes(pid) && size >= SMALLEST)
        .sort((a, b) => b.size - a.size);
      if (!window) return null;
      const file = join(start.folder, "heygm-picture.png");
      await run("/usr/sbin/screencapture", ["-x", "-o", `-l${window.id}`, file], { env });
      try {
        return decodePng(await readFile(file));
      } finally {
        await rm(file, { force: true });
      }
    },
    close: async () => {
      const pids = await programs().catch(() => []);
      endGroup(child);
      for (const pid of pids)
        try {
          process.kill(pid, "SIGKILL");
        } catch {} // It ended with the others.
    },
  };
};
