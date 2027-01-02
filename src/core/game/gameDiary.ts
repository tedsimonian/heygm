import { readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { GameDiary } from "@shared/game/diary";
import type { HostPlaytestPages } from "../host";
import { changedPart, encodePng, type Picture } from "../playtest/picture";
import { type Repeat, restClock } from "../restClock";
import type { TaskRecord } from "../storage/taskRecords";
import type { TaskService } from "../tasks/taskService";
import { pictureOf } from "./gamePicture";
import { pageIn } from "./gamePlay";
import type { GameWindows } from "./gameWindow/gameWindow";

const LOOK_EVERY_MS = 5_000;
/** The least time between two tries, so a helper that saves all the time costs little. */
const TRY_EVERY_MS = 30_000;
/** A newer picture this soon after the last one takes its place. */
const REPLACED_WITHIN_MS = 60_000;
const SHOTS_KEPT = 12;
const FILES_READ = 2_000;
/** Fewer than 1 in 200 pixels differ: the same picture again. */
const SAME = 0.005;
/** What a web game is made of; notes and test scripts' logs change nothing a player sees. */
const GAME_FILE =
  /\.(html?|css|m?js|json|wasm|png|jpe?g|webp|gif|svg|wav|mp3|ogg|m4a|woff2?|ttf|pck|data)$/i;

/** Any engine may read any other file; these say nothing of how the game looks. */
const NO_GAME_FILE = /\.(md|log|tmp)$|^LICEN[CS]E/i;
/** What engines and tools make for themselves. */
// i18n-exempt: folder names
const MADE = new Set(["Library", "Temp", "Obj", "obj", "Logs", "UserSettings", "Build", "target"]);

type Shot = { id: number; at: number; picture: Picture; png: Buffer };
type Watched = {
  repoId: string | null;
  since: number;
  /** The first version of a game, which shows that a picture will come. */
  expected: boolean;
  /** Whether it opens in a window of its own, for which a Mac must let HeyGM in. */
  window: boolean;
  running: boolean;
  /** The files at the last look, and those of the last try: null before there is a page. */
  seen: string | null;
  tried: string | null;
  triedAt: number;
  /** Whether the window was told that the Mac still has to say yes. */
  asked: boolean;
  taking: boolean;
  shots: Shot[];
};

type Pictured = {
  folder: string;
  isPart: (file: string) => boolean;
  /** Changes with what the files do not say. */
  stamp: string;
  /** The least time between two tries. */
  every: number;
  /** It opens in a window: not waited for, and only one at a time. */
  window: boolean;
  picture: (taskId: string) => Promise<Picture | null>;
};

type DiaryOptions = {
  tasks: Pick<TaskService, "listActive" | "onChange">;
  repoPath: (repoId: string) => string | undefined;
  pages: HostPlaytestPages | undefined;
  windows?: Pick<
    GameWindows,
    "gameIn" | "take" | "forget" | "dispose" | "canTake" | "allowed" | "ask" | "quiet" | "everyMs"
  >;
  /** Whether the person wants pictures; undefined until they were asked. */
  wanted: () => boolean | undefined;
  changed: (diaries: GameDiary[]) => void;
  now?: () => number;
  every?: Repeat;
  /** A stand-in for tests. */
  picture?: typeof pictureOf;
};

/**
 * The picture diary (docs/game-path.md, "The picture diary"): while a job on
 * this computer builds a game, a picture each time its files changed and the
 * game runs: in a hidden page, or in its own window. None is taken before the
 * person said yes. It spends no tokens and tells no helper anything. The
 * pictures live as long as the job is open and the app runs.
 */
export class GameDiaries {
  private readonly watched = new Map<string, Watched>();
  private jobs: TaskRecord[] | null = null;
  private looking = false;
  /** The one game that is open for a picture; a second would slow the helpers down. */
  private taking: Promise<void> | null = null;
  private lastId = 0;
  private readonly stops: (() => void)[];

  constructor(private readonly options: DiaryOptions) {
    this.stops = [
      options.tasks.onChange(() => {
        this.jobs = null;
      }),
      (options.every ?? restClock.every)(LOOK_EVERY_MS, () => void this.look()),
    ];
  }

  view(): GameDiary[] {
    return [...this.watched].flatMap(
      ([taskId, { repoId, since, shots, expected, window, taking }]) =>
        expected || shots.length > 0
          ? [
              {
                taskId,
                repoId,
                since,
                shots: shots.map(({ id, at }) => ({ id, at })),
                ...(this.systemAsks(window) ? { systemAsks: true as const } : {}),
                ...(taking ? { taking: true as const } : {}),
              },
            ]
          : [],
    );
  }

  picture(taskId: string, id: number): string | null {
    const shot = this.watched.get(taskId)?.shots.find((one) => one.id === id);
    return shot ? shot.png.toString("base64") : null;
  }

  /** The job makes a first version that can be pictured here, so the person may look forward to it. */
  async expect(taskId: string, repoId: string, engine?: string): Promise<void> {
    const { windows, pages } = this.options;
    if (engine ? !(await windows?.canTake()) : !pages) return;
    const watched = this.watch(taskId, repoId);
    watched.expected = true;
    watched.window = engine !== undefined;
    this.tell();
  }

  /** The person wants their Mac to ask for its own permission. */
  async allow(): Promise<null> {
    await this.options.windows?.ask();
    return null;
  }

  /** The person turned the pictures on or off: a game that is open for one closes at once. */
  wantedChanged(): void {
    if (!this.options.wanted())
      for (const id of this.watched.keys()) void this.options.windows?.forget(id);
    this.tell();
  }

  /** The person said yes, and only their Mac still has to. */
  private systemAsks(window: boolean): boolean {
    return window && this.options.wanted() === true && this.options.windows?.allowed() === false;
  }

  dispose(): void {
    for (const stop of this.stops) stop();
    this.options.windows?.dispose();
  }

  /** One look at every open job; a look that still runs is never joined by another. */
  async look(): Promise<void> {
    if (this.looking) return;
    this.looking = true;
    try {
      this.jobs ??= this.options.tasks.listActive().filter((task) => !task.deviceId);
      const jobs = this.jobs;
      const open = new Set(jobs.map(({ id }) => id));
      const gone = [...this.watched.keys()].filter((id) => !open.has(id));
      for (const id of gone) {
        this.watched.delete(id);
        void this.options.windows?.forget(id);
      }
      if (gone.length > 0) this.tell();
      for (const job of jobs) if (job.worktreeDir) await this.lookAt(job).catch(() => {});
    } finally {
      this.looking = false;
    }
  }

  private async lookAt(job: TaskRecord): Promise<void> {
    const running = job.activity === "running" || job.activity === "starting";
    const known = this.watched.get(job.id);
    if (!known && !running) return;
    const watched = known ?? this.watch(job.id, job.repoId, job.startedAt);
    // The minutes a person took to answer are not minutes the game was built in.
    if (watched.expected && running && !watched.running && watched.shots.length === 0) {
      watched.since = this.now();
      this.tell();
    }
    // One more look after the work stopped finds what was saved last.
    const stopped = !running && !watched.running;
    watched.running = running;
    if (stopped && watched.seen === watched.tried) return;

    const wanted = this.options.wanted();
    if (wanted === false) return;
    const game = await this.gameIn(job.worktreeDir);
    if (!game) return;
    if (watched.window !== game.window) {
      watched.window = game.window;
      this.tell();
    }
    const files = await filesOf(game);
    if (watched.seen === null) {
      const home = job.repoId ? this.options.repoPath(job.repoId) : undefined;
      // A game that was there before this job is no news until the job changes it.
      if (home && (await this.gameIn(home))) watched.tried = files;
    }
    const settled = watched.seen === files;
    watched.seen = files;
    if (!settled || files === watched.tried) return;
    if (watched.triedAt > 0 && this.now() - watched.triedAt < game.every) return;
    if (!wanted) {
      // A picture would be taken now, so this is when the question makes sense.
      if (!watched.expected) {
        watched.expected = true;
        this.tell();
      }
      return;
    }
    if (game.window && this.taking) return;
    if (this.systemAsks(game.window)) {
      if (!watched.asked) this.tell();
      watched.asked = true;
      return;
    }
    if (watched.asked) this.tell();
    watched.asked = false;
    if (game.window && !this.options.windows?.quiet()) return;
    watched.tried = files;
    watched.triedAt = this.now();
    // Before the game opens, so the person knows why its window comes.
    watched.taking = true;
    this.tell();
    const taken = game
      .picture(job.id)
      .then((picture) => {
        if (picture && this.options.wanted() && this.watched.get(job.id) === watched)
          this.keep(watched, picture);
      })
      .catch(() => {})
      .finally(() => {
        watched.taking = false;
        this.tell();
      });
    if (!game.window) return taken;
    // Opening a game may need minutes, and other jobs are looked at meanwhile.
    this.taking = taken.then(() => {
      watched.triedAt = this.now();
      this.taking = null;
    });
  }

  /** What a picture can be taken of: a page a browser opens, or else a game that opens in a window. */
  private async gameIn(workingCopy: string): Promise<Pictured | null> {
    const { pages, windows } = this.options;
    const page = pages && (await pageIn(workingCopy));
    if (page) {
      const folder = dirname(page.path);
      return {
        folder,
        isPart: (file) => GAME_FILE.test(file),
        stamp: "",
        every: TRY_EVERY_MS,
        window: false,
        picture: () => (this.options.picture ?? pictureOf)(pages, folder),
      };
    }
    const opener = (await windows?.canTake()) && (await windows?.gameIn(workingCopy));
    if (!windows || !opener) return null;
    return {
      folder: workingCopy,
      isPart: (file) => !NO_GAME_FILE.test(file),
      stamp: opener.stamp,
      every: windows.everyMs,
      window: true,
      picture: (taskId) => windows.take(taskId, workingCopy, opener),
    };
  }

  private keep({ shots }: Watched, picture: Picture): void {
    const last = shots.at(-1);
    if (last && changedPart(last.picture, picture) < SAME) return;
    const at = this.now();
    if (last && shots.length > 1 && at - last.at < REPLACED_WITHIN_MS) shots.pop();
    this.lastId += 1;
    shots.push({ id: this.lastId, at, picture, png: encodePng(picture) });
    // The first picture and the newest ones say the most.
    if (shots.length > SHOTS_KEPT) shots.splice(1, 1);
    this.tell();
  }

  private watch(taskId: string, repoId: string | null, startedAt?: number | null): Watched {
    let watched = this.watched.get(taskId);
    if (!watched) {
      watched = {
        repoId,
        since: startedAt ?? this.now(),
        expected: false,
        window: false,
        asked: false,
        taking: false,
        running: false,
        seen: null,
        tried: null,
        triedAt: 0,
        shots: [],
      };
      this.watched.set(taskId, watched);
    }
    return watched;
  }

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  private tell(): void {
    this.options.changed(this.view());
  }
}

/** Every game file's place, size and time in one text, without reading the files. */
async function filesOf({ folder, isPart, window, stamp }: Pictured): Promise<string> {
  const found: string[] = [stamp];
  const walk = async (inside: string): Promise<void> => {
    for (const entry of await readdir(join(folder, inside), { withFileTypes: true })) {
      if (found.length >= FILES_READ) return;
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      if (window && MADE.has(entry.name)) continue;
      const path = join(inside, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile() && isPart(entry.name)) {
        const { size, mtimeMs } = await stat(join(folder, path));
        found.push(`${path} ${size} ${mtimeMs}`);
      }
    }
  };
  await walk("");
  return found.sort().join("\n");
}
