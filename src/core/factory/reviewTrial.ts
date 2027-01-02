import type { RiskDeclaration, RiskDimension } from "@shared/cards";
import { type GameCheckResult, gameCheckVerdict } from "@shared/factory/gameCheck";
import { GAME_MAP_FILE, type GameMap, gameMapSchema } from "@shared/factory/gameMap";
import { type PlaytestPlan, playtestPlanSchema } from "@shared/playtest";
import type { Rigor } from "@shared/rigor";
import { isFirstVersion } from "../game/firstVersion";
import { AppendLog } from "../storage/appendLog";
import type { TaskRecord } from "../storage/taskRecords";
import { changeReadingBase } from "../workspace/changeReading";
import { git } from "../workspace/git";
import { type OldSaveHost, oldSaveCheck } from "./oldSave";
import {
  type ChangedFile,
  changedFiles,
  linesOf,
  type OldSave,
  reasonsOfChange,
  strictReasons,
  type TrialReason,
} from "./reviewRule";

/** One merge card's note: today's answer, the trial rule's, and what both rest on. */
export type TrialNote = {
  v: 1;
  at: number;
  task: string;
  head: string;
  base?: string;
  /** Today's rule (`reviewFirstRisks`), as it answered this card. */
  today: { review: boolean; risks: RiskDimension[] };
  trial: {
    review: boolean;
    reasons: TrialReason[];
    /** The first file behind a reason the change itself gave. */
    where: Partial<Record<TrialReason, string>>;
  };
  /** A game's first version gets no second check, whatever a rule finds (the owner's choice). */
  firstVersion: boolean;
  files?: number;
  lines?: number;
  check?: GameCheckResult;
  /** False where nobody rated the change, as on a plain small job. */
  rated: boolean;
  oldSave: OldSave;
  rigor?: Rigor;
  /** A review had passed an earlier version, which today's rule counts. */
  reviewed: boolean;
};

export type ReviewTrialHost = OldSaveHost & {
  /** The notes' file on this computer, which nothing in the app reads or shows. */
  file: string;
  projectDir: (record: TaskRecord) => string;
  /** The branch the work goes into where it merges on this computer. */
  baseRef: (record: TaskRecord) => Promise<string | undefined>;
  head: (taskId: string) => Promise<string>;
  now: () => number;
};

/**
 * The silent trial of a stricter review rule (docs/review-trial.md). Each
 * merge card's version is noted once. It asks no model, starts no review,
 * and no card waits for it or hears of its failures.
 */
export class ReviewTrial {
  private readonly log: AppendLog;
  private readonly noted = new Set<string>();
  /** Old save tests run one after another. */
  private line: Promise<unknown> = Promise.resolve();
  private readonly stop = new AbortController();

  constructor(private readonly host: ReviewTrialHost) {
    this.log = new AppendLog(host.file);
  }

  dispose(): void {
    this.stop.abort();
  }

  /** Notes a merge card's version in the background. */
  cardUp(card: {
    record: TaskRecord;
    head: string | undefined;
    risk: RiskDeclaration | undefined;
    today: RiskDimension[];
    rigor: Rigor | undefined;
  }): void {
    void this.note(card).catch(() => {});
  }

  /** The note's promise, for tests. */
  async note({
    record,
    head: offered,
    risk,
    today,
    rigor,
  }: Parameters<ReviewTrial["cardUp"]>[0]): Promise<TrialNote | undefined> {
    const at = this.host.now();
    const head = offered || (await this.host.head(record.id));
    const key = `${record.id} ${head}`;
    if (this.noted.has(key)) return undefined;
    this.noted.add(key);
    const gameCheck = record.delivery?.gameCheck;
    const check = gameCheck?.head === head ? gameCheck : undefined;
    // Read now: once the change is merged, nothing tells it from the rest of the branch.
    const change = await this.change(record, head).catch(() => undefined);
    const oldSave = change
      ? await this.oldSave(record, head, change)
      : // i18n-exempt: kept in the trial's notes, never shown to a person
        { result: "unsure" as const, why: ["the change could not be read"] };
    const found = change && reasonsOfChange(change.files, change.checkFiles);
    const firstVersion = isFirstVersion(record);
    const reasons = strictReasons({ change: found, check, risk, oldSave });
    const note: TrialNote = {
      v: 1,
      at,
      task: record.id,
      head,
      ...(change ? { base: change.base } : {}),
      today: { review: today.length > 0, risks: today },
      trial: {
        review: !firstVersion && reasons.length > 0,
        reasons,
        where: Object.fromEntries(found ?? []),
      },
      firstVersion,
      ...(change ? { files: change.files.length, lines: linesOf(change.files) } : {}),
      ...(check ? { check: gameCheckVerdict(check) } : {}),
      rated: risk !== undefined,
      oldSave,
      ...(rigor ? { rigor } : {}),
      reviewed: record.delivery?.reviewVerdict === "pass",
    };
    await this.log.appendAway([note]);
    return note;
  }

  private async change(record: TaskRecord, head: string): Promise<Change> {
    const dir = this.host.projectDir(record);
    const into = await this.host.baseRef(record).catch(() => undefined);
    const base = await changeReadingBase(dir, head, into ? { defaultBranch: into } : {});
    const diff = (...args: string[]) =>
      git(
        dir,
        [
          "diff",
          "--no-color",
          "--no-ext-diff",
          "--no-textconv",
          "--no-renames",
          "--ignore-submodules=none",
          "--src-prefix=a/",
          "--dst-prefix=b/",
          ...args,
          base,
          head,
        ],
        { trim: false },
      );
    const [names, patch] = await Promise.all([diff("--name-status", "-z"), diff("-U0")]);
    const files = changedFiles(names, patch);
    // A change already merged, or none at all: nothing to go by.
    if (files.length === 0) throw new Error("There is no change to read");
    const maps = await Promise.all([base, head].map((commit) => mapAt(dir, commit)));
    const plans = maps.flatMap((map) => map?.checks.flatMap(({ plan }) => plan ?? []) ?? []);
    return { dir, base, files, checkFiles: plans };
  }

  private oldSave(record: TaskRecord, head: string, change: Change): Promise<OldSave> {
    const turn = this.line.then(async () =>
      oldSaveCheck(this.host, {
        dir: change.dir,
        base: change.base,
        head,
        game: record.repoId ?? change.dir,
        plan: await webPlan(change, head),
        signal: this.stop.signal,
      }),
    );
    this.line = turn.catch(() => {});
    return turn.catch((caught) => ({
      result: "unsure" as const,
      why: [String(caught).slice(0, 200)],
    }));
  }
}

type Change = { dir: string; base: string; files: ChangedFile[]; checkFiles: string[] };

const shown = (dir: string, commit: string, path: string): Promise<unknown> =>
  git(dir, ["show", `${commit}:${path}`]).then(
    (text) => JSON.parse(text) as unknown,
    () => undefined,
  );

async function mapAt(dir: string, commit: string): Promise<GameMap | undefined> {
  const value = await shown(dir, commit, GAME_MAP_FILE).catch(() => undefined);
  return gameMapSchema.safeParse(value).data;
}

/** The first plan of the offered version that plays a web page. */
async function webPlan(change: Change, head: string): Promise<PlaytestPlan | undefined> {
  for (const path of change.checkFiles) {
    const value = await shown(change.dir, head, path).catch(() => undefined);
    const plan = playtestPlanSchema.safeParse(value).data;
    if (plan?.target === "web") return plan;
  }
  return undefined;
}
