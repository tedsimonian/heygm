import { randomBytes } from "node:crypto";
import { access } from "node:fs/promises";
import { basename, join } from "node:path";
import {
  type GameCheck,
  type GameCheckRow,
  gameCheckVerdict,
  NOT_PLAYED_ROW,
} from "@shared/factory/gameCheck";
import {
  GAME_CHECK_SECONDS,
  GAME_MAP_FILE,
  type GameMap,
  type GameMapCheck,
  gameMapSchema,
  orderedChecks,
} from "@shared/factory/gameMap";
import type { PlaytestReport } from "@shared/playtest";
import { zodRefusal } from "@shared/zodRefusal";
import { appTool } from "../axi/appToolWords";
import { type BoundedOutcome, runBoundedCommand } from "../jobs/boundedCommand";
import { crewmateJobEndWake } from "../jobs/jobManager";
import type { TypedWake } from "../orchestrator/wakes";
import { hostPlatform } from "../platform";
import { RUNS_FOLDER } from "../playtest/gameFiles";
import type { Playtests } from "../playtest/playtests";
import type { TaskRecord } from "../storage/taskRecords";
import { git } from "../workspace/git";
import { gameCheckRefusal, gameCheckWords } from "./gameCheckWords";

/** How long the crewmate's call waits before the check goes on without it. */
export const GAME_CHECK_WAIT_MS = 20_000;
/** What is kept of a command's last output. */
const OUTPUT_KEPT = 1_500;
/** The exit codes a shell gives for a program it cannot find: POSIX, then cmd.exe. */
const NOT_FOUND = new Set([127, 9009]);

export type GameChecksHost = {
  tasks: {
    get(taskId: string): TaskRecord | null | undefined;
    delivery: { recordChangeEvidence(taskId: string, facts: { gameCheck: GameCheck }): void };
  };
  /** The project's own folder, which shares its commits with every working copy here. */
  projectDir: (record: TaskRecord) => string;
  /** The task's committed version; it throws while files it tracks are changed. */
  head: (taskId: string) => Promise<string>;
  /** A wake to the task's crewmate, once per name. */
  steer?: (taskId: string, wake: TypedWake) => void;
  /** HeyGM's own playtester, which asks the person before it opens the game (docs/playtest.md). */
  playtests?: Pick<Playtests, "run"> | undefined;
  now: () => number;
  /** Test seams. */
  waitMs?: number;
  run?: typeof runBoundedCommand;
};

/** What the merge card walk hears: what was done, or what is missing and who supplies it. */
export type GameCheckStep =
  | { did?: string }
  | { missing: string; by: "crewmate" | "checks" | "app" };

type Found = Pick<GameCheckRow, "result" | "why" | "output">;
type Run = { head: string; abort: AbortController; done: Promise<GameCheck>; told: boolean };

/**
 * Runs a game map's checks (docs/game-map.md) on the version a crewmate
 * offers. HeyGM runs them, not the crewmate, so a result is a fact the app
 * saw and never a claim. They run one after another, cheapest kind first,
 * and stop at the first failure; one game is checked at a time, since a
 * check that plays opens a window and presses keys.
 */
export class GameChecks {
  private readonly runs = new Map<string, Run>();
  private line: Promise<unknown> = Promise.resolve();

  constructor(private readonly host: GameChecksHost) {}

  /** Whether the task's project is a game with a map, in its working copy or its own folder. */
  async applies(taskId: string): Promise<boolean> {
    const record = this.host.tasks.get(taskId);
    if (!record?.repoId) return false;
    const copy = copyHere(record);
    if (copy && (await hasMap(copy))) return true;
    try {
      return await hasMap(this.host.projectDir(record));
    } catch {
      return false;
    }
  }

  running(taskId: string): boolean {
    return this.runs.has(taskId);
  }

  stop(taskId: string): void {
    this.runs.get(taskId)?.abort.abort();
  }

  dispose(): void {
    for (const run of this.runs.values()) run.abort.abort();
  }

  /** Checks version `head`, or answers from the check it already had. */
  async step(taskId: string, head: string): Promise<GameCheckStep> {
    const record = this.host.tasks.get(taskId);
    if (!record || !(await this.applies(taskId)) || !gameCheckRefusal(record, head, "crewmate"))
      return {};
    const read = await this.mapAt(record, head);
    if ("missing" in read) return { missing: read.missing, by: "crewmate" };
    let run = this.runs.get(taskId);
    if (run && run.head !== head) {
      run.abort.abort();
      await run.done.catch(() => {});
      run = undefined;
    }
    run ??= this.start(taskId, head, read.map);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), this.host.waitMs ?? GAME_CHECK_WAIT_MS);
    });
    let check: GameCheck | undefined;
    try {
      check = await Promise.race([run.done, waited]);
    } catch (caught) {
      return { missing: caught instanceof Error ? caught.message : String(caught), by: "crewmate" };
    } finally {
      clearTimeout(timer);
    }
    if (!check) {
      run.told = true;
      // i18n-exempt: served to the crewmate as a tool answer
      return { missing: "HeyGM is still checking the game at this version.", by: "checks" };
    }
    const refused = gameCheckRefusal(this.host.tasks.get(taskId), head, "crewmate");
    if (refused) return { missing: refused, by: "crewmate" };
    // i18n-exempt: served to the crewmate as a tool answer
    return { did: `HeyGM checked the game at this version. ${gameCheckWords(check)}` };
  }

  /** The map as the offered version holds it, so a check never reads a file nobody committed. */
  private async mapAt(
    record: TaskRecord,
    head: string,
  ): Promise<{ map: GameMap } | { missing: string }> {
    let text: string;
    try {
      text = await git(this.host.projectDir(record), ["show", `${head}:${GAME_MAP_FILE}`]);
    } catch {
      return {
        // i18n-exempt: served to the crewmate as a tool answer
        missing: `This version has no ${GAME_MAP_FILE}, though the game has one. Commit it, or bring it in from the base branch.`,
      };
    }
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch (caught) {
      // i18n-exempt: served to the crewmate as a tool answer
      return { missing: `${GAME_MAP_FILE} is not JSON: ${(caught as Error).message}` };
    }
    const parsed = gameMapSchema.safeParse(value);
    return parsed.success
      ? { map: parsed.data }
      : {
          // i18n-exempt: served to the crewmate as a tool answer
          missing: `${GAME_MAP_FILE}: ${zodRefusal(parsed.error, { input: value, root: "the map" })}`,
        };
  }

  private start(taskId: string, head: string, map: GameMap): Run {
    const abort = new AbortController();
    const startedAt = this.host.now();
    const run: Run = {
      head,
      abort,
      told: false,
      done: this.line.then(() => this.check(taskId, head, map, abort.signal)),
    };
    this.line = run.done.catch(() => {});
    this.runs.set(taskId, run);
    const ended = (exitCode: number | null, tail: string) => {
      if (this.runs.get(taskId) === run) this.runs.delete(taskId);
      if (!run.told || abort.signal.aborted) return;
      this.host.steer?.(
        taskId,
        crewmateJobEndWake({
          jobId: randomBytes(4).toString("hex"),
          ownerId: taskId,
          // i18n-exempt: served to the crewmate in its wake
          command: "HeyGM's check of your game",
          exitCode,
          durationMs: this.host.now() - startedAt,
          // i18n-exempt: served to the crewmate in its wake
          tail: `${tail} Call ${appTool("show_merge_card")} again.`,
        }),
      );
    };
    void run.done.then(
      (check) => ended(gameCheckVerdict(check) === "failed" ? 1 : 0, gameCheckWords(check)),
      (caught) => ended(1, caught instanceof Error ? caught.message : String(caught)),
    );
    return run;
  }

  private async check(
    taskId: string,
    head: string,
    map: GameMap,
    signal: AbortSignal,
  ): Promise<GameCheck> {
    const record = this.host.tasks.get(taskId);
    const copy = record ? copyHere(record) : undefined;
    // A task that only reads untrusted data holds no shell, and its files never become one.
    const reader = record?.shape?.unsafe_data_reader === true;
    const rows: GameCheckRow[] = [];
    const visit = randomBytes(8).toString("hex");
    let skip = !copy
      ? // i18n-exempt: served to the crewmate as a tool answer
        "its files are on another computer, where HeyGM does not check games yet"
      : reader
        ? // i18n-exempt: served to the crewmate as a tool answer
          "this task may not run programs"
        : undefined;
    for (const check of orderedChecks(map)) {
      signal.throwIfAborted();
      const row = { id: check.id, kind: check.kind, what: check.what };
      if (skip || !copy) {
        rows.push({ ...row, result: "not-tested", why: skip });
        continue;
      }
      const found = await this.one(check, copy, signal, (plan, withoutInput) =>
        this.play({ record, copy, head, plan, withoutInput, signal, visit }),
      );
      signal.throwIfAborted();
      rows.push({ ...row, ...found });
      // i18n-exempt: served to the crewmate as a tool answer
      if (found.result === "failed") skip = `${check.id} failed first`;
    }
    if (!rows.some((row) => row.kind === "play"))
      rows.push({
        id: NOT_PLAYED_ROW,
        kind: "play",
        // i18n-exempt: kept with the record; the card words this row by its kind
        what: "Playing the game",
        result: "not-tested",
        // i18n-exempt: served to the crewmate as a tool answer
        why: "the game map has no check that plays the game",
      });
    // A result is about one version: files that moved meanwhile make it about none.
    if (copy && (await this.head(taskId)) !== head)
      throw new Error(
        // i18n-exempt: served to the crewmate as a tool answer
        "The game's files changed while HeyGM checked it, so the result was thrown away. Commit what belongs to the change, or have the checks write only to files git ignores.",
      );
    const check = { head, at: this.host.now(), rows: this.afterEarlier(record, head, rows) };
    this.host.tasks.delivery.recordChangeEvidence(taskId, { gameCheck: check });
    return check;
  }

  /** Plays the plan as the offered version holds it, in the task's own copy of the game. */
  private async play({
    record,
    copy,
    head,
    plan,
    withoutInput,
    signal,
    visit,
  }: {
    record: TaskRecord | null | undefined;
    copy: string;
    head: string;
    plan: string;
    withoutInput: boolean;
    signal: AbortSignal;
    /** One check of the game asks the person once, however many plays it holds. */
    visit: string;
  }): Promise<PlaytestReport> {
    // i18n-exempt: served to the crewmate as a tool answer
    if (!this.host.playtests) throw new Error("This copy of the app cannot play games.");
    const text = await git(copy, ["show", `${head}:${plan}`]).catch(() => {
      // i18n-exempt: served to the crewmate as a tool answer
      throw new Error(`This version has no ${plan}.`);
    });
    // The person's yes is for the project, whichever task's copy of it is played.
    const home = record ? this.host.projectDir(record) : copy;
    return this.host.playtests.run({
      gameDir: copy,
      plan: parsed(plan, text),
      game: { id: record?.repoId ?? home, name: basename(home) },
      signal,
      withoutInput,
      visit,
    });
  }

  private head(taskId: string): Promise<string | undefined> {
    return this.host.head(taskId).catch(() => undefined);
  }

  /** A check that failed at this very version and now passes proves neither. */
  private afterEarlier(
    record: TaskRecord | null | undefined,
    head: string,
    rows: GameCheckRow[],
  ): GameCheckRow[] {
    const before = record?.delivery?.gameCheck;
    if (before?.head !== head) return rows;
    const failed = new Set(
      before.rows.filter((row) => row.result === "failed").map((row) => row.id),
    );
    return rows.map((row) =>
      row.result === "passed" && failed.has(row.id)
        ? {
            ...row,
            result: "could-not-tell",
            // i18n-exempt: served to the crewmate as a tool answer
            why: "it failed and then passed on the same version",
          }
        : row,
    );
  }

  private async one(
    check: GameMapCheck,
    cwd: string,
    signal: AbortSignal,
    play: (plan: string, withoutInput: boolean) => Promise<PlaytestReport>,
  ): Promise<Found> {
    const here = ({ win32: "windows", darwin: "macos" } as Record<string, "windows" | "macos">)[
      hostPlatform()
    ];
    if (check.os && !check.os.includes(here ?? "linux"))
      // i18n-exempt: served to the crewmate as a tool answer
      return { result: "not-tested", why: `it runs only on ${check.os.join(" and ")}` };
    if (check.plan !== undefined) return planned(check.plan, play);
    const seconds = check.seconds ?? GAME_CHECK_SECONDS.usual;
    const run = (command: string) =>
      (this.host.run ?? runBoundedCommand)(command, {
        timeLimitMs: seconds * 1000,
        outputLimit: OUTPUT_KEPT,
        signal,
        cwd,
        tail: true,
      });
    const good = await run(check.run ?? "");
    if (good.kind !== "exited") return { result: "could-not-tell", why: endWords(good, seconds) };
    const output = good.output.trim() ? { output: good.output.trim() } : {};
    if (good.code !== null && NOT_FOUND.has(good.code))
      // i18n-exempt: served to the crewmate as a tool answer
      return { result: "not-tested", why: "a program it needs is not on this computer", ...output };
    // i18n-exempt: served to the crewmate as a tool answer
    if (good.code !== 0) return { result: "failed", why: `exit code ${good.code}`, ...output };
    if (!check.mustFail) return { result: "passed" };
    const broken = await run(check.mustFail);
    if (broken.kind === "exited" && broken.code === 0)
      return {
        result: "could-not-tell",
        // i18n-exempt: served to the crewmate as a tool answer
        why: "it also passes on the game broken on purpose, so it cannot see that problem",
      };
    if (broken.kind !== "exited" || broken.code === null || NOT_FOUND.has(broken.code))
      return {
        result: "could-not-tell",
        // i18n-exempt: served to the crewmate as a tool answer
        why: `its mustFail command did not run: ${broken.kind === "exited" ? `exit code ${broken.code}` : endWords(broken, seconds)}`,
      };
    return { result: "passed" };
  }
}

/** The task's working copy on this computer; none while its files live on another. */
function copyHere(record: TaskRecord): string | undefined {
  return record.deviceId ? undefined : (record.worktreeDir ?? undefined);
}

function hasMap(dir: string): Promise<boolean> {
  return access(join(dir, GAME_MAP_FILE)).then(
    () => true,
    () => false,
  );
}

function parsed(plan: string, text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (caught) {
    // i18n-exempt: served to the crewmate as a tool answer
    throw new Error(`${plan} is not JSON: ${(caught as Error).message}`);
  }
}

/**
 * Plays a plan, then plays it again with no keys pressed: a plan that passes
 * either way never saw the player do anything. A plan that cannot be played
 * is the crewmate's to mend, so it fails.
 */
async function planned(
  plan: string,
  play: (plan: string, withoutInput: boolean) => Promise<PlaytestReport>,
): Promise<Found> {
  try {
    const good = await play(plan, false);
    if (good.result !== "passed")
      return { result: good.result, why: good.reason, output: playedWords(good) };
    const idle = await play(plan, true);
    if (idle.result === "failed") return { result: "passed" };
    return {
      result: "could-not-tell",
      why:
        idle.result === "passed"
          ? // i18n-exempt: served to the crewmate as a tool answer
            "the plan also passes with no keys pressed, so it cannot see what the player does"
          : // i18n-exempt: served to the crewmate as a tool answer
            `playing it again with no keys pressed gave no answer: ${idle.reason}`,
    };
  } catch (caught) {
    return { result: "failed", why: caught instanceof Error ? caught.message : String(caught) };
  }
}

/** Every doubt or failure of one play, and where its pictures and log are. */
function playedWords(report: PlaytestReport): string {
  const doubts = report.checks
    .filter((check) => check.result !== "passed")
    .map((check) => `${check.id}: ${check.detail}`);
  // i18n-exempt: served to the crewmate as a tool answer
  const proof = `The pictures and the game's log are in ${RUNS_FOLDER}/${report.id}.`;
  return [...(report.pictures.length ? [proof] : []), ...doubts].join("\n").slice(0, OUTPUT_KEPT);
}

function endWords(outcome: Exclude<BoundedOutcome, { kind: "exited" }>, seconds: number): string {
  switch (outcome.kind) {
    case "timeout":
      // i18n-exempt: served to the crewmate as a tool answer
      return `it did not end within ${seconds} seconds`;
    case "aborted":
      // i18n-exempt: served to the crewmate as a tool answer
      return "it was stopped";
    default:
      // i18n-exempt: served to the crewmate as a tool answer
      return "it could not start";
  }
}
