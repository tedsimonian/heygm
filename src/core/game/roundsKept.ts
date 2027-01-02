import { readFile } from "node:fs/promises";
import { noteEnd } from "@shared/game/players";
import {
  type RoundCard,
  type RoundFix,
  type RoundNumbers,
  type RoundPart,
  roundFix,
  roundFixSchema,
  roundNumbers,
  roundNumbersSchema,
  usdPerPart,
} from "@shared/game/rounds";
import { z } from "zod";
import { replaceFile } from "../gameAssets/records";
import type { TaskRecord } from "../storage/taskRecords";

const keptRoundSchema = roundNumbersSchema.extend({
  /** When its work began to count. */
  from: z.number(),
  fix: roundFixSchema.optional(),
  /** The person answered its card; the task that adds the check when they said yes. */
  answered: z.object({ taskId: z.string().optional() }).optional(),
});
type KeptRound = z.infer<typeof keptRoundSchema>;
const fileSchema = z.object({
  version: z.literal(1),
  games: z.record(z.string(), z.array(keptRoundSchema)),
});
type Games = z.infer<typeof fileSchema>["games"];

/** Far past what one game builds; the newest are kept. */
const ROUNDS_KEPT = 200;

/**
 * How each round of a game's building went (docs/game-path.md, "How a round
 * went"). The numbers are counted once, when the round ends, and stay with
 * this computer beside what the work cost here, not in the game's folder.
 */
export class RoundsKept {
  private games: Games = {};
  /** Settles once the file was read. */
  readonly ready: Promise<void>;
  /** The last write, so each one follows the one before it. */
  private written: Promise<void> = Promise.resolve();

  constructor(
    private readonly deps: {
      file: string;
      tasks: () => TaskRecord[];
      /** What a task and everything under it cost. */
      spend: (taskId: string) => { usd: number; unpriced: number };
      now: () => number;
    },
  ) {
    this.ready = readGames(deps.file).then((games) => {
      this.games = games;
    });
  }

  /** Counts the round that ended now. One opened and ended again is counted again, whole. */
  async ended(repoId: string, round: number, began: number): Promise<void> {
    await this.ready;
    const kept = this.games[repoId] ?? [];
    const before = kept.findLast((one) => one.round < round);
    const same = kept.find((one) => one.round === round);
    const from = same?.from ?? before?.end ?? began;
    const end = this.deps.now();
    const parts = this.parts(repoId, from, end, kept);
    if (parts.length === 0) return;
    const asked = kept.flatMap(({ fix, answered }) => (fix && answered?.taskId ? fix.words : []));
    const fix = roundFix(parts, asked);
    const now: KeptRound = {
      ...roundNumbers(round, end, parts),
      from,
      ...(fix ? { fix } : {}),
      ...(same?.answered ? { answered: same.answered } : {}),
    };
    await this.save(repoId, [...kept.filter((one) => one.round < round), now]);
  }

  /** The newest round while the person has not answered its card. */
  card(repoId: string): RoundCard | undefined {
    const [newest, before] = (this.games[repoId] ?? []).slice(-2).reverse();
    if (!newest || newest.answered) return undefined;
    const usdBefore = before && usdPerPart(before);
    return {
      ...numbersOf(newest),
      ...(newest.fix ? { fix: newest.fix } : {}),
      ...(typeof usdBefore === "number" ? { usdBefore } : {}),
    };
  }

  /**
   * The person's answer to a round's card: `start` begins the work on its
   * check. A card answered in another window meanwhile stays as it is.
   */
  async answer(
    repoId: string,
    round: number,
    start?: (fix: RoundFix) => Promise<{ taskId: string }>,
  ): Promise<void> {
    await this.ready;
    const open = this.games[repoId]?.at(-1);
    if (!open || open.answered || open.round !== round) return;
    const answered = start && open.fix ? { taskId: (await start(open.fix)).taskId } : {};
    await this.save(
      repoId,
      (this.games[repoId] ?? []).map((one) => (one === open ? { ...one, answered } : one)),
    );
  }

  /** A game's rounds, newest first. */
  async rounds(repoId: string): Promise<RoundNumbers[]> {
    await this.ready;
    return (this.games[repoId] ?? []).map(numbersOf).reverse();
  }

  /** The finished work that went into the game in this time, without the checks a card asked for. */
  private parts(
    repoId: string,
    from: number,
    end: number,
    kept: readonly KeptRound[],
  ): RoundPart[] {
    const checks = kept.map(({ answered }) => answered?.taskId);
    return this.deps.tasks().flatMap((task): RoundPart[] => {
      const versions = task.delivery?.gameVersions ?? [];
      const closed = task.closedAt ?? 0;
      if (
        task.repoId !== repoId ||
        versions.length === 0 ||
        closed <= from ||
        closed > end ||
        checks.includes(task.id) ||
        noteEnd(task) !== "fixed"
      )
        return [];
      const { usd, unpriced } = this.deps.spend(task.id);
      return [{ versions, usd: unpriced > 0 || usd === 0 ? null : usd }];
    });
  }

  private save(repoId: string, rounds: KeptRound[]): Promise<void> {
    this.games = { ...this.games, [repoId]: rounds.slice(-ROUNDS_KEPT) };
    const text = `${JSON.stringify({ version: 1, games: this.games }, null, 2)}\n`;
    const write = this.written.then(() => replaceFile(this.deps.file, text));
    this.written = write.catch(() => {});
    return write;
  }
}

const numbersOf = ({ from: _, fix: __, answered: ___, ...numbers }: KeptRound): RoundNumbers =>
  numbers;

/** A file it cannot read starts the numbers anew: nothing else rests on them. */
async function readGames(file: string): Promise<Games> {
  try {
    return fileSchema.parse(JSON.parse(await readFile(file, "utf8"))).games;
  } catch {
    return {};
  }
}
