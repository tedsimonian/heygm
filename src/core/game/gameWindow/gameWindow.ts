import { execFile } from "node:child_process";
import { access, mkdir, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import type { EngineHere } from "@shared/engines";
import type { HostGameDesktop, HostScreenPictures } from "../../host";
import { hostEnv } from "../../hostEnv";
import { hostPlatform } from "../../platform";
import { linuxScreenProgram } from "../../playtest/linuxGame";
import { isBlank, type Picture } from "../../playtest/picture";
import { type Desk, type GameStart, linuxDesk, macDesk, windowsDesk } from "./desks";
import { copyGame } from "./gameCopy";
import { type Opener, openerIn } from "./opener";

/** A start command may build the game first. */
const SHOWS_WITHIN_MS = 180_000;
/** Long enough for an engine's own logo to go, or for a game to break in its first seconds. */
const LOOK_AFTER_MS = 3_000;
const READS_IN_MS = 120_000;
/** Nobody typed or moved the mouse for this long, so a window that opens takes no key. */
const STILL_MS = 3_000;

type Options = {
  /** Holds HeyGM's own copies, and nothing else. */
  folder: string;
  /** The engines the person let the app look for (docs/playtest.md, "The engine check"). */
  engines: () => Promise<readonly EngineHere[]>;
  /** Windows' own calls; absent elsewhere. */
  desktop?: HostGameDesktop | undefined;
  /** A Mac's own permission; absent elsewhere. */
  screen?: HostScreenPictures | undefined;
  lookAfterMs?: number;
  showsWithinMs?: number;
};

/**
 * A picture of a game in any engine (docs/game-path.md, "The game's own
 * window"): HeyGM opens its own copy of the game, takes a picture of that
 * one window and closes it. No model takes part.
 */
export class GameWindows {
  private readonly stopping = new Map<string, AbortController>();
  private readonly cleared: Promise<unknown>;
  private readonly platform = hostPlatform();
  /** The least time from one picture to the next: a window that shows disturbs, a hidden screen does not. */
  readonly everyMs = this.platform === "linux" ? 30_000 : 120_000;

  constructor(private readonly options: Options) {
    // Copies of a run that ended without closing.
    this.cleared = rm(options.folder, { recursive: true, force: true }).catch(() => {});
  }

  /** Whether this computer has what a picture of a window needs. */
  async canTake(): Promise<boolean> {
    if (this.platform === "linux") return (await linuxScreenProgram()) !== null;
    return this.platform === "win32" ? this.options.desktop !== undefined : true;
  }

  /** Has a Mac ask the person, and opens its list. */
  async ask(): Promise<void> {
    await this.options.screen?.ask();
  }

  /** Whether the system itself lets HeyGM picture a window; only a Mac asks for that. */
  allowed(): boolean {
    return this.options.screen?.allowed() ?? true;
  }

  /** Whether a window may open now without taking a key the person presses. */
  quiet(): boolean {
    const still = this.options.desktop?.idleMs() ?? this.options.screen?.idleMs();
    return still === undefined || still >= STILL_MS;
  }

  async gameIn(workingCopy: string): Promise<Opener | null> {
    return openerIn(workingCopy, await this.options.engines(), this.platform);
  }

  async take(taskId: string, workingCopy: string, opener: Opener): Promise<Picture | null> {
    const stop = new AbortController();
    this.stopping.set(taskId, stop);
    await this.cleared;
    const copy = join(this.options.folder, taskId);
    try {
      const data = join(copy, OWN_DATA);
      await mkdir(data, { recursive: true });
      if (!(await copyGame(workingCopy, copy, ownOf(opener)))) return null;
      const parts = join(workingCopy, "node_modules");
      if ((await there(parts)) && !(await there(join(copy, "node_modules"))))
        await symlink(parts, join(copy, "node_modules"), "junction");
      const picture = await this.photograph(startOf(copy, opener), savesIn(data), opener, stop);
      return stop.signal.aborted ? null : picture;
    } finally {
      if (this.stopping.get(taskId) === stop) this.stopping.delete(taskId);
      if (stop.signal.aborted) await this.remove(taskId);
    }
  }

  /** The job is over, or the person wants no more pictures: the game closes, and its copy goes. */
  async forget(taskId: string): Promise<void> {
    const taking = this.stopping.get(taskId);
    if (taking) taking.abort();
    else await this.remove(taskId);
  }

  dispose(): void {
    for (const stop of this.stopping.values()) stop.abort();
    void rm(this.options.folder, { recursive: true, force: true }).catch(() => {});
  }

  private remove(taskId: string): Promise<void> {
    return rm(join(this.options.folder, taskId), {
      recursive: true,
      force: true,
      maxRetries: 5,
      retryDelay: 500,
    }).catch(() => {});
  }

  private async photograph(
    start: GameStart,
    env: Record<string, string>,
    { run }: Opener,
    { signal }: AbortController,
  ): Promise<Picture | null> {
    if ("program" in run && run.before)
      await promisify(execFile)(start.file, [...run.before], {
        cwd: start.folder,
        env: { ...hostEnv(), ...env },
        timeout: READS_IN_MS,
        signal,
        windowsHide: true,
      }).catch(() => {});
    if (signal.aborted) return null;
    const open = { linux: linuxDesk, darwin: macDesk }[this.platform as string];
    const { desktop } = this.options;
    if (!open && !desktop) return null;
    const desk = await (open ?? windowsDesk(desktop as HostGameDesktop))(start, env);
    const close = () => void desk.close().catch(() => {});
    signal.addEventListener("abort", close, { once: true });
    try {
      return await this.looks(desk, signal);
    } finally {
      signal.removeEventListener("abort", close);
      await desk.close();
    }
  }

  private async looks(desk: Desk, signal: AbortSignal): Promise<Picture | null> {
    const { lookAfterMs = LOOK_AFTER_MS, showsWithinMs = SHOWS_WITHIN_MS } = this.options;
    // A program that hands over to another one may end well before the game shows.
    const broke = () =>
      signal.aborted ||
      desk.child.pid === undefined ||
      desk.child.signalCode !== null ||
      (desk.child.exitCode ?? 0) !== 0;
    const until = Date.now() + showsWithinMs;
    while (!(await desk.picture().catch(() => null))) {
      if (broke() || Date.now() > until) return null;
      await pause(250);
    }
    const seen: Picture[] = [];
    for (const press of [false, true]) {
      if (press) await desk.press?.();
      await pause(lookAfterMs);
      if (broke()) return null;
      const picture = await desk.picture();
      // A game that closed its window by itself was not meant to.
      if (!picture) return null;
      seen.unshift(picture);
    }
    // The way from a title into the game may pass through a dark moment.
    return seen.find((picture) => !isBlank(picture)) ?? null;
  }
}

const there = (path: string) =>
  access(path).then(
    () => true,
    () => false,
  );

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

const OWN_DATA = ".heygm-data";
/** Made by engines and tools for themselves, or put in the copy by HeyGM. */
const ownOf = ({ folder, run }: Opener) => {
  // A program that was built inside such a folder is needed, and its folder with it.
  const keep = "program" in run && run.inGame ? folder.split("/")[1] : undefined;
  return (path: string): boolean => {
    const name = path.slice(path.lastIndexOf("/") + 1);
    if (name === ".git" || name === "node_modules" || name === ".godot") return true;
    return path !== keep && (path === OWN_DATA || MADE.has(path));
  };
};
// i18n-exempt: folder names
const MADE = new Set(["Library", "Temp", "Logs", "UserSettings", "obj", "target"]);

const startOf = (copy: string, { folder, run }: Opener): GameStart => {
  const at = join(copy, folder);
  if ("command" in run) return { file: run.command, args: [], shell: true, folder: at };
  const file = run.inGame ? join(at, run.program) : run.program;
  return { file, args: run.args, shell: false, folder: at };
};

/** What the game saves stays in the copy where the system lets it, so the person's own saves are never touched. */
const savesIn = (data: string): Record<string, string> => ({
  APPDATA: data,
  LOCALAPPDATA: data,
  XDG_DATA_HOME: data,
  XDG_CONFIG_HOME: data,
  XDG_CACHE_HOME: data,
  BROWSER: "none",
});
