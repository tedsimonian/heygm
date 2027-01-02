import { readdir, stat } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { GameDiary } from "@shared/game/diary";
import type { HostPlaytestPages } from "../host";
import { changedPart, encodePng, type Picture } from "../playtest/picture";
import { type Repeat, restClock } from "../restClock";
import type { TaskRecord } from "../storage/taskRecords";
import type { TaskService } from "../tasks/taskService";
import { type EnginePictures, PICTURE_EVERY_MS } from "./enginePictures/enginePictures";
import { pictureOf } from "./gamePicture";
import { pageIn } from "./gamePlay";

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

/** What an engine's game is made of, its code included, since the engine reads it as it stands. */
const ENGINE_FILE =
  /\.(gd|cs|tscn|scn|tres|res|godot|gdshader|unity|prefab|asset|mat|shader|hlsl|inputactions|asmdef|json|txt|csv|png|jpe?g|webp|svg|tga|psd|wav|mp3|ogg|ttf|otf|glb|gltf|fbx|obj|blend)$/i;
/** What an engine makes for itself. */
// i18n-exempt: folder names
const ENGINE_MADE = new Set(["Library", "Temp", "Obj", "obj", "Logs", "UserSettings", "Build"]);

type Shot = { id: number; at: number; picture: Picture; png: Buffer };
type Watched = {
  repoId: string | null;
  since: number;
  /** The first version of a game, which shows that a picture will come. */
  expected: boolean;
  running: boolean;
  /** The files at the last look, and those of the last try: null before there is a page. */
  seen: string | null;
  tried: string | null;
  triedAt: number;
  shots: Shot[];
};

type Pictured = {
  folder: string;
  madeOf: RegExp;
  /** The least time between two tries. */
  every: number;
  /** Not waited for, and only one at a time. */
  slow: boolean;
  picture: (taskId: string) => Promise<Picture | null>;
};

type DiaryOptions = {
  tasks: Pick<TaskService, "listActive" | "onChange">;
  repoPath: (repoId: string) => string | undefined;
  pages: HostPlaytestPages | undefined;
  engines?: Pick<EnginePictures, "gameIn" | "take" | "forget" | "dispose" | "opens">;
  changed: (diaries: GameDiary[]) => void;
  now?: () => number;
  every?: Repeat;
  /** A stand-in for tests. */
  picture?: typeof pictureOf;
};

/**
 * The picture diary (docs/game-path.md, "The picture diary"): while a job on
 * this computer builds a game, a picture each time its files changed and the
 * game runs: in a hidden page, or through the engine it is made with. It
 * spends no tokens and tells no helper anything. The pictures live as long as
 * the job is open and the app runs.
 */
export class GameDiaries {
  private readonly watched = new Map<string, Watched>();
  private jobs: TaskRecord[] | null = null;
  private looking = false;
  /** The one engine at work on a picture; a second would slow the helpers down. */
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
    return [...this.watched].flatMap(([taskId, { repoId, since, shots, expected }]) =>
      expected || shots.length > 0
        ? [{ taskId, repoId, since, shots: shots.map(({ id, at }) => ({ id, at })) }]
        : [],
    );
  }

  picture(taskId: string, id: number): string | null {
    const shot = this.watched.get(taskId)?.shots.find((one) => one.id === id);
    return shot ? shot.png.toString("base64") : null;
  }

  /** The job makes a first version that can be pictured here, so the person may look forward to it. */
  async expect(taskId: string, repoId: string, engine?: string): Promise<void> {
    if (engine ? !(await this.options.engines?.opens(engine)) : !this.options.pages) return;
    this.watch(taskId, repoId).expected = true;
    this.tell();
  }

  dispose(): void {
    for (const stop of this.stops) stop();
    this.options.engines?.dispose();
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
        void this.options.engines?.forget(id);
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

    const game = await this.gameIn(job.worktreeDir);
    if (!game) return;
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
    if (game.slow && this.taking) return;
    watched.tried = files;
    watched.triedAt = this.now();
    const taken = game.picture(job.id).then((picture) => {
      if (picture && this.watched.get(job.id) === watched) this.keep(watched, picture);
    });
    if (!game.slow) return taken;
    // An engine may need minutes, and other jobs are looked at meanwhile.
    this.taking = taken
      .catch(() => {})
      .then(() => {
        watched.triedAt = this.now();
        this.taking = null;
      });
  }

  /** What a picture can be taken of: a page a browser opens, or else a game an engine here opens. */
  private async gameIn(workingCopy: string): Promise<Pictured | null> {
    const { pages, engines } = this.options;
    const page = pages && (await pageIn(workingCopy));
    if (page) {
      const folder = dirname(page.path);
      return {
        folder,
        madeOf: GAME_FILE,
        every: TRY_EVERY_MS,
        slow: false,
        picture: () => (this.options.picture ?? pictureOf)(pages, folder),
      };
    }
    const game = await engines?.gameIn(workingCopy);
    if (!engines || !game) return null;
    return {
      folder: game.folder,
      madeOf: ENGINE_FILE,
      every: PICTURE_EVERY_MS[game.engine],
      slow: true,
      picture: (taskId) => engines.take(taskId, game),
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
async function filesOf({ folder, madeOf }: Pick<Pictured, "folder" | "madeOf">): Promise<string> {
  const found: string[] = [];
  const walk = async (inside: string): Promise<void> => {
    for (const entry of await readdir(join(folder, inside), { withFileTypes: true })) {
      if (found.length >= FILES_READ) return;
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      if (madeOf === ENGINE_FILE && ENGINE_MADE.has(entry.name)) continue;
      const path = join(inside, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile() && madeOf.test(entry.name)) {
        const { size, mtimeMs } = await stat(join(folder, path));
        found.push(`${path} ${size} ${mtimeMs}`);
      }
    }
  };
  await walk("");
  return found.sort().join("\n");
}
