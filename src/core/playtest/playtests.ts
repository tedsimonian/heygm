import { randomBytes } from "node:crypto";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { release, type } from "node:os";
import { basename, dirname, join } from "node:path";
import { type EngineHere, type EngineId, engineIdSchema } from "@shared/engines";
import {
  overallResult,
  type PlaytestAnswer,
  type PlaytestPlan,
  type PlaytestReport,
  type PlaytestTarget,
  type PlaytestView,
  playtestLimitsSchema,
  playtestPlanSchema,
  playtestReportSchema,
} from "@shared/playtest";
import { z } from "zod";
import { enginesNotChecked, findEngines, programIn } from "../engines/findEngines";
import type { HostGameDesktop, HostPlaytestPages } from "../host";
import { hostPlatform } from "../platform";
import { startAndroidGame } from "./androidGame";
import { androidHere } from "./androidSdk";
import { NotTested, type PageSaves, type StartGame } from "./game";
import { fingerprint, keepRunsOutOfGit, RUNS_FOLDER, sourceOf } from "./gameFiles";
import { judge } from "./judge";
import { linuxScreenProgram, startLinuxGame } from "./linuxGame";
import { encodePng } from "./picture";
import { play } from "./runner";
import { webGames } from "./webGame";
import { longestPlay, windowsGames } from "./windowsGame";

/**
 * The playtester (docs/playtest.md): the one owner of whether a game may be
 * run on this computer, of the runs, and of what the window shows of them.
 * Nothing is looked for or started before the person said yes, and one game
 * is played at a time, because two at once make each other slow.
 */

const keptSchema = z.object({
  version: z.literal(1),
  mayLook: z.boolean(),
  /** Off only once the person turned it off (docs/game-judge.md). */
  judge: z.boolean().default(true),
  games: z.array(z.object({ id: z.string(), name: z.string() })),
  places: z.partialRecord(engineIdSchema, z.string()),
});
type Kept = z.infer<typeof keptSchema>;

export const ANSWER_WAIT_MS = 5 * 60_000;
const RUNS_SHOWN = 20;

export type PlaytestRequest = {
  /** The folder that holds the game's files, which may be a task's own working copy. */
  gameDir: string;
  plan: unknown;
  /** What the person's yes belongs to: the project, whichever copy of it is played. */
  game?: { id: string; name: string };
  signal?: AbortSignal;
  /** Plays the plan with its key presses left out, to see its checks fail. */
  withoutInput?: boolean;
  /** Runs one after another with the same visit are one test to the person, who is asked once. */
  visit?: string;
};

/** The page to open, as its folder and file inside the game folder. */
export type WatchedPage = { folder: string; page: string };

const WATCH_MS = 5_000;

/** Its picture may stand still, as a title does, so only a page that stops answering counts as frozen. */
function watchPlan({ folder, page }: WatchedPage): PlaytestPlan {
  return {
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    name: "Opens and runs",
    target: "web",
    start: { folder, page },
    seed: null,
    // Small, so a bare little game is not lost in a big empty page.
    screen: { width: 960, height: 540 },
    animated: false,
    steps: [{ forMs: WATCH_MS, picture: "open" }],
    checks: [],
    limits: playtestLimitsSchema.parse({}),
  };
}

export type PlaytestsOptions = {
  file: string;
  pages?: HostPlaytestPages | undefined;
  desktop?: HostGameDesktop | undefined;
  changed: (view: PlaytestView) => void;
  /** Stand-ins for tests. */
  start?: Partial<Record<PlaytestTarget, StartGame>>;
  look?: typeof findEngines;
  android?: typeof androidHere;
  answerWaitMs?: number;
  platform?: NodeJS.Platform;
};

type Game = { id: string; name: string };
type Ask = {
  id: string;
  game: Game;
  target: PlaytestTarget;
  holdsMs: number | null;
  settle: (answer: PlaytestAnswer | "unanswered") => void;
};

export class Playtests {
  // Nothing is allowed until the person's kept answers are read.
  private kept: Kept = { version: 1, mayLook: false, judge: true, games: [], places: {} };
  private readonly loaded: Promise<void>;
  private saved: Promise<void> = Promise.resolve();
  private linuxScreen: PlaytestView["linuxScreen"] = null;
  private android: PlaytestView["android"] = null;
  private engines: EngineHere[] = enginesNotChecked();
  private readonly asks: Ask[] = [];
  private playing: Game | null = null;
  private runs: PlaytestView["runs"] = [];
  /** The newest visit's answer, yes or no, which its later runs go by. */
  private visit: { id: string; game: string; refused?: string } | undefined;
  private firstLook: Promise<unknown> | undefined;
  private line: Promise<unknown> = Promise.resolve();
  /** The tests asked for and not ended, which `visitSaves` makes way for. */
  private asked = 0;
  private visiting: AbortController | undefined;

  private readonly platform: NodeJS.Platform;

  constructor(private readonly options: PlaytestsOptions) {
    this.platform = options.platform ?? hostPlatform();
    this.loaded = this.read();
  }

  private system(): PlaytestView["system"] {
    return this.platform === "win32" ? "windows" : this.platform === "linux" ? "linux" : null;
  }

  view(): PlaytestView {
    return {
      mayLook: this.kept.mayLook,
      judge: this.kept.judge,
      engines: this.engines,
      system: this.system(),
      linuxScreen: this.linuxScreen,
      android: this.android,
      asks: this.asks.map(({ id, game, target, holdsMs }) => ({ id, game, target, holdsMs })),
      games: this.kept.games,
      playing: this.playing,
      runs: this.runs,
    };
  }

  /** Reads what was kept, then looks for engines once in each run of the app, where the person already said yes. */
  ready(): Promise<unknown> {
    this.firstLook ??= this.loaded.then(() => (this.kept.mayLook ? this.look(true) : undefined));
    return this.firstLook;
  }

  /** The person's yes or no to looking for engines; yes looks again each time. */
  async look(may: boolean): Promise<PlaytestView> {
    await this.loaded;
    if (may !== this.kept.mayLook) await this.keep({ mayLook: may });
    const [engines, screen, android] = may
      ? await Promise.all([
          (this.options.look ?? findEngines)({ pointed: this.kept.places }),
          this.platform === "linux" ? linuxScreenProgram() : undefined,
          this.system() ? (this.options.android ?? androidHere)() : null,
        ])
      : [enginesNotChecked(), undefined, null];
    // The person may have said no while it looked: then nothing found is shown.
    if (may && !this.kept.mayLook) return this.view();
    this.engines = engines;
    this.linuxScreen = screen === undefined ? null : screen ? "found" : "missing";
    this.android = android;
    return this.tell();
  }

  /** The folder an engine is in, from the person; null forgets it. */
  async place(engine: EngineId, folder: string | null): Promise<PlaytestView> {
    await this.loaded;
    if (folder !== null && !(await programIn(engine, folder)))
      throw new Error("That engine's program is not in this folder.");
    const { [engine]: _old, ...others } = this.kept.places;
    await this.keep({ places: folder === null ? others : { ...others, [engine]: folder } });
    // Pointing to an engine is the person's yes to looking for it.
    return this.look(true);
  }

  /** Whether a second AI holds each version of a game against the person's vision. */
  async judges(): Promise<boolean> {
    await this.loaded;
    return this.kept.judge;
  }

  async setJudge(on: boolean): Promise<PlaytestView> {
    await this.loaded;
    await this.keep({ judge: on });
    return this.tell();
  }

  answer(ask: string, answer: PlaytestAnswer): PlaytestView {
    this.asks.find((each) => each.id === ask)?.settle(answer);
    return this.view();
  }

  /** Asks again before the next test of a game the person once said "always" to. */
  async forget(game: string): Promise<PlaytestView> {
    await this.loaded;
    await this.keep({ games: this.kept.games.filter((each) => each.id !== game) });
    return this.tell();
  }

  /** Plays one plan and answers its report, saved beside the game. A game's own trouble is a result, never a throw. */
  run(request: PlaytestRequest): Promise<PlaytestReport> {
    return this.inLine(() => {
      const parsed = playtestPlanSchema.safeParse(request.plan);
      if (!parsed.success)
        throw new Error(`The plan cannot be played: ${z.prettifyError(parsed.error)}`);
      return this.runNow(request, parsed.data);
    });
  }

  /**
   * Opens a web game for a few seconds and only looks (docs/playtest.md,
   * "Permission"). It asks nothing, as the picture diary does not: the page is
   * hidden and silent, reaches only the game's own files and gets no key.
   */
  watch(request: Omit<PlaytestRequest, "plan" | "withoutInput" | "visit"> & WatchedPage) {
    return this.inLine(() => this.runNow(request, watchPlan(request), true));
  }

  /**
   * Opens a web game's hidden page as a visit that finds `saves` there and
   * answers what the game has saved at the end (docs/review-trial.md). The
   * person sees and is asked nothing: the plan's keys are pressed only in a
   * game they always allow, and any other game is only watched. It answers
   * undefined while anything else is tested, and stops when that begins.
   */
  async visitSaves(request: {
    gameDir: string;
    page: WatchedPage;
    plan?: PlaytestPlan | undefined;
    game: string;
    saves: Record<string, string>;
    signal: AbortSignal;
  }): Promise<PageSaves | undefined> {
    await this.loaded;
    const { pages } = this.options;
    if (this.asked > 0 || this.visiting || !pages) return undefined;
    const allowed = this.kept.games.some((each) => each.id === request.game);
    const plan = (allowed && request.plan) || watchPlan(request.page);
    const stop = new AbortController();
    this.visiting = stop;
    const signal = AbortSignal.any([stop.signal, request.signal]);
    let found: PageSaves | undefined;
    const start: StartGame = async (input) => {
      const game = await webGames(pages)({ ...input, saves: request.saves });
      const end = async () => {
        found = await game.saved?.().catch(() => undefined);
        await game.stop();
      };
      return { ...game, stop: end };
    };
    const visit = play(start, { plan, gameDir: request.gameDir, signal, withoutInput: false });
    this.line = visit.catch(() => {});
    try {
      await visit;
      return signal.aborted ? undefined : found;
    } finally {
      this.visiting = undefined;
    }
  }

  private inLine(run: () => Promise<PlaytestReport>): Promise<PlaytestReport> {
    this.visiting?.abort();
    this.asked++;
    const turn = this.line.then(run).finally(() => this.asked--);
    this.line = turn.catch(() => {});
    return turn;
  }

  private async runNow(
    request: Omit<PlaytestRequest, "plan">,
    plan: PlaytestPlan,
    /** Only opened and looked at: no question, and no result in the person's list of tests. */
    watched = false,
  ): Promise<PlaytestReport> {
    const signal = request.signal ?? new AbortController().signal;
    const game = request.game ?? { id: request.gameDir, name: basename(request.gameDir) };
    const startedAt = new Date();
    const id = `${startedAt.toISOString().slice(0, 19).replaceAll(/[:T]/g, "-")}-${randomBytes(3).toString("hex")}`;
    const report: PlaytestReport = {
      version: 1,
      id,
      startedAt: startedAt.toISOString(),
      endedAt: startedAt.toISOString(),
      target: plan.target,
      plan: { name: plan.name, seed: plan.seed },
      withoutInput: request.withoutInput === true,
      source: null,
      build: null,
      result: "not-tested",
      reason: "",
      checks: [],
      numbers: {},
      pictures: [],
      log: null,
      machine: { system: `${type()} ${release()}`.slice(0, 100), drawnBy: "", graphicsCard: null },
    };
    const folder = join(request.gameDir, RUNS_FOLDER, id);
    try {
      const start = this.starter(plan.target);
      if (!watched) await this.permitVisit(game, plan, signal, request.visit);
      await keepRunsOutOfGit(request.gameDir);
      report.source = await sourceOf(request.gameDir);
      const built =
        "page" in plan.start
          ? plan.start.folder
          : (plan.start.folder ??
            dirname("apk" in plan.start ? plan.start.apk : plan.start.program));
      // Reading every file of a big game costs more than the look itself.
      if (!watched) report.build = await fingerprint(request.gameDir, built);
      const firstStart =
        report.build && !(await this.playedBefore(request.gameDir, report.build.sha256));
      await mkdir(folder, { recursive: true });
      this.playing = game;
      this.tell();
      const seen = await play(start, {
        plan,
        gameDir: request.gameDir,
        signal,
        withoutInput: report.withoutInput,
      });
      const { checks, numbers } = judge(plan, seen);
      report.checks = checks;
      report.numbers = { ...(firstStart === null ? {} : { firstStart }), ...numbers };
      report.machine.drawnBy = seen.drawnBy.slice(0, 300);
      report.machine.graphicsCard = seen.graphicsCard;
      if (seen.outside.length > 0) report.outside = seen.outside.map((from) => from.slice(0, 300));
      for (const [name, picture] of seen.pictures) {
        await writeFile(join(folder, `${name}.png`), encodePng(picture));
        report.pictures.push(`${name}.png`);
      }
      await writeFile(join(folder, "game.log"), `${seen.log.join("\n")}\n`);
      report.log = "game.log";
      report.result = overallResult(checks);
      report.reason = reasonOf(report);
    } catch (error) {
      report.reason =
        error instanceof NotTested
          ? error.message
          : // i18n-exempt: the report, served to the studio (docs/playtest.md)
            `The test could not run: ${error instanceof Error ? error.message : String(error)}`;
    }
    this.playing = null;
    report.endedAt = new Date().toISOString();
    report.reason = report.reason.slice(0, 1_000);
    await mkdir(folder, { recursive: true })
      .then(() => writeFile(join(folder, "report.json"), `${JSON.stringify(report, null, 2)}\n`))
      .catch(() => {});
    const { target, result, reason, endedAt } = report;
    // A run with the keys left out is meant to fail, so the person is not shown it as a result.
    if (!report.withoutInput && !watched)
      this.runs = [{ id, game, target, result, reason, endedAt }, ...this.runs].slice(
        0,
        RUNS_SHOWN,
      );
    this.tell();
    return report;
  }

  private starter(target: PlaytestTarget): StartGame {
    const own = this.options.start?.[target];
    if (own) return own;
    if (target === "web") {
      if (this.options.pages) return webGames(this.options.pages);
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      throw new NotTested("This copy of the app has no page to play a web game in.");
    }
    if (target === "linux" && this.platform === "linux") return startLinuxGame;
    if (target === "windows" && this.platform === "win32") {
      if (this.options.desktop) return windowsGames(this.options.desktop);
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      throw new NotTested("This copy of the app cannot play a Windows program.");
    }
    if (target === "android") {
      if (this.system()) return startAndroidGame;
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      throw new NotTested("An Android game is tested on a Windows or Linux computer.");
    }
    throw new NotTested(
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      `A ${target === "linux" ? "Linux" : "Windows"} game is tested on a ${target === "linux" ? "Linux" : "Windows"} computer.`,
    );
  }

  /**
   * Asks once for all the runs of one visit. A Windows program holds the
   * person's own screen for the time its question named, so a yes covers
   * that one play only; a no covers the rest of the visit.
   */
  private async permitVisit(
    game: Game,
    plan: PlaytestPlan,
    signal: AbortSignal,
    id: string | undefined,
  ): Promise<void> {
    if (id !== undefined && this.visit?.id === id && this.visit.game === game.id) {
      if (this.visit.refused !== undefined) throw new NotTested(this.visit.refused);
      if (plan.target !== "windows") return;
    }
    const visit = id === undefined ? undefined : { id, game: game.id };
    try {
      await this.permit(game, plan, signal);
      if (visit) this.visit = visit;
    } catch (error) {
      if (visit && error instanceof NotTested) this.visit = { ...visit, refused: error.message };
      throw error;
    }
  }

  /** Waits for the person's yes to playing this game here. */
  private async permit(game: Game, plan: PlaytestPlan, signal: AbortSignal): Promise<void> {
    await this.loaded;
    const { target } = plan;
    // It takes the person's own screen, keys and mouse, so an earlier yes is no yes for now.
    const holdsMs = target === "windows" ? longestPlay(plan) : null;
    if (holdsMs === null && this.kept.games.some((each) => each.id === game.id)) return;
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    if (signal.aborted) throw new NotTested("The test was stopped before it began.");
    const answer = await new Promise<PlaytestAnswer | "unanswered" | "stopped">((resolve) => {
      const done = (value: PlaytestAnswer | "unanswered" | "stopped") => {
        clearTimeout(timer);
        signal.removeEventListener("abort", stopped);
        this.asks.splice(this.asks.indexOf(ask), 1);
        resolve(value);
      };
      const stopped = () => done("stopped");
      const timer = setTimeout(
        () => done("unanswered"),
        this.options.answerWaitMs ?? ANSWER_WAIT_MS,
      );
      const ask: Ask = {
        id: randomBytes(8).toString("hex"),
        game,
        target,
        holdsMs,
        settle: done,
      };
      signal.addEventListener("abort", stopped, { once: true });
      this.asks.push(ask);
      this.tell();
    });
    if (answer === "always" && holdsMs === null)
      await this.keep({ games: [...this.kept.games, game] });
    this.tell();
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    if (answer === "no") throw new NotTested("The person said no to playing the game here.");
    if (answer === "unanswered")
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      throw new NotTested("Nobody answered whether the game may be played here.");
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    if (answer === "stopped") throw new NotTested("The test was stopped before it began.");
  }

  /** Whether an earlier run here already started this same build. */
  private async playedBefore(gameDir: string, sha256: string | undefined): Promise<boolean> {
    const runs = join(gameDir, RUNS_FOLDER);
    for (const name of await readdir(runs).catch(() => [])) {
      try {
        const text = await readFile(join(runs, name, "report.json"), "utf8");
        const old = playtestReportSchema.parse(JSON.parse(text));
        if (old.build?.sha256 === sha256 && old.numbers.loadMs !== undefined) return true;
      } catch {}
    }
    return false;
  }

  private tell(): PlaytestView {
    const view = this.view();
    this.options.changed(view);
    return view;
  }

  private async read(): Promise<void> {
    try {
      this.kept = keptSchema.parse(JSON.parse(await readFile(this.options.file, "utf8")));
    } catch {
      // Nothing kept, or nothing readable: ask again rather than guess a yes.
    }
  }

  /** Holds a change at once and saves it, one write at a time, each with everything held by then. */
  private keep(change: Partial<Omit<Kept, "version">>): Promise<void> {
    this.kept = { ...this.kept, ...change };
    const save = async (): Promise<void> => {
      await mkdir(dirname(this.options.file), { recursive: true });
      const temp = `${this.options.file}.${process.pid}.tmp`;
      await writeFile(temp, `${JSON.stringify(this.kept)}\n`, { mode: 0o600 });
      await rename(temp, this.options.file);
    };
    const saved = this.saved.then(save);
    this.saved = saved.catch(() => {});
    return saved;
  }
}

/** The one sentence a person reads first: the first thing that failed, or the first doubt. */
function reasonOf({ result, checks }: Pick<PlaytestReport, "result" | "checks">): string {
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  if (result === "passed") return `All ${checks.length} checks passed.`;
  const first = checks.find((check) => check.result === result) ?? checks[0];
  // i18n-exempt: the report, served to the studio (docs/playtest.md)
  return first?.detail ?? "Nothing was checked.";
}
