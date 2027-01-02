import type { PlaytestKey, PlaytestPlan } from "@shared/playtest";
import type { Picture } from "./picture";

/**
 * One started game as the runner sees it (docs/playtest.md, "The runner"):
 * a picture, keys, a clock of new frames, a memory reading and a log. Each
 * way to run a game answers this, and nothing here knows an engine.
 */
export type RunningGame = {
  /** When the program itself was started, where something else was waited for first. */
  startedAt?: number;
  /** Whether there is something to photograph yet: a window, or a page. */
  ready: () => Promise<boolean>;
  picture: () => Promise<Picture>;
  key: (key: PlaytestKey, down: boolean) => Promise<void>;
  /** Presses or lets go at a point, in parts of the picture's width and height. */
  press: (at: { x: number; y: number }, down: boolean) => Promise<void>;
  /** Waits for what the game's place has yet to tell of the time played, such as its last frames. */
  settle?: () => Promise<void>;
  /** When each new frame was shown, in `now()` milliseconds; null when this game's frames cannot be counted. */
  frames: () => number[] | null;
  /** How often this computer managed to look for a new frame; absent where every frame is told. */
  looksPerSecond?: () => number | null;
  /** Why nothing can be said of the game, when that is not the game's doing. */
  doubt?: () => string | null;
  /** How the game ended by itself, or null while it runs. */
  ended: () => { at: number; code: number | null; signal: string | null } | null;
  memoryMb: () => Promise<number | null>;
  /** What the game printed, one line each. */
  log: () => string[];
  /** Addresses outside the game's own files that a page asked for, which were refused. */
  outside?: () => string[];
  drawnBy: () => Promise<{ name: string; graphicsCard: boolean | null }>;
  /** What a page game has saved in its site so far; absent where the game's place cannot say. */
  saved?: () => Promise<PageSaves>;
  /** Ends this game and everything it started, and nothing else. */
  stop: () => Promise<void>;
};

/** What a page game keeps in its site, as the page itself reads it. */
export type PageSaves = {
  /** Each text it saved, by name. */
  texts: Record<string, string>;
  /** The names it wrote itself since it was opened. */
  wrote: string[];
  /** It also keeps a database, whose content is not read. */
  database: boolean;
};

/** Why a run did not start, in words for the report: the game itself is not to blame. */
export class NotTested extends Error {}
/** Why a run stopped measuring, in words for the report: nothing is known about the game. */
export class CouldNotTell extends Error {}

export type StartGame = (input: {
  plan: PlaytestPlan;
  gameDir: string;
  signal: AbortSignal;
  /** Texts a page game finds saved when it opens, as an earlier visit left them. */
  saves?: Record<string, string>;
}) => Promise<RunningGame>;

/** One clock for every time in a run, which a page's own frame times are given in too. */
export const now = (): number => performance.timeOrigin + performance.now();

export const pause = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));

/** The answer, or a throw once the time is up: a frozen game may never answer. */
export async function within<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${what} did not answer in ${ms} ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
