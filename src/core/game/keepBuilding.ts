import { readFile } from "node:fs/promises";
import { type Card, isStoryNote, mergeEffectOf } from "@shared/cards";
import { gameCheckVerdict } from "@shared/factory/gameCheck";
import { judgeOutcome } from "@shared/factory/gameJudgement";
import { checkFailedTwice } from "@shared/factory/gameVersions";
import {
  BUILD_PACE_NAME,
  BUILD_PACES,
  type KeepBuildingStop,
  type KeepBuildingView,
  stopSaid,
} from "@shared/game/keepBuilding";
import type { Said } from "@shared/i18n/said";
import { z } from "zod";
import { replaceFile } from "../gameAssets/records";
import { costCardId } from "../orchestrator/costLimits";
import type { CardResolution } from "../storage/cardStore";
import type { TaskRecord } from "../storage/taskRecords";
import { blockerCleared } from "../tasks/taskHolds";
import { TaskService } from "../tasks/taskService";

const fileSchema = z.object({
  version: z.literal(1),
  games: z.record(
    z.string(),
    z.object({
      on: z.boolean(),
      /** The approved plan whose parts these are. */
      plan: z.string().optional(),
      /** Parts it started once, so a part put back since stays where it was put. */
      started: z.array(z.string()).default([]),
      /** The stop the GM's chat was last told of. */
      told: z.string().optional(),
    }),
  ),
});
type Games = z.infer<typeof fileSchema>["games"];

const SETTLE_MS = 300;

/**
 * Whether a game's approved plan parts follow each other without the person's
 * play and click between them (docs/game-path.md, "Keep building"). The
 * choice stays with this computer and not in the game's folder, where a
 * helper or a game from elsewhere could bring it: only the person's own press
 * makes it.
 */
export class KeepBuilding {
  private games: Games = {};
  /** Settles once the file was read. Until then every game builds with the person. */
  readonly ready: Promise<void>;
  /** The last write, so each one follows the one before it. */
  private written: Promise<void> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    private readonly deps: {
      file: string;
      tasks: TaskService;
      /** The person's choice for new games. */
      byDefault: () => boolean;
      /** The cards on the stack now. */
      cards: () => Iterable<Card>;
      /** Starts what nothing holds any more. */
      sweep: () => void;
      /** One line in the GM's chat. */
      say: (line: Said) => void;
      /** The game's page has something new to show. */
      changed?: (repoId: string) => void;
    },
  ) {
    this.ready = readGames(deps.file).then((kept) => {
      this.games = { ...kept, ...this.games };
      this.soon();
    });
    deps.tasks.onChange(() => this.soon());
  }

  /** Settles once every choice so far is in the file. */
  saved(): Promise<void> {
    return this.written;
  }

  isOn(repoId: string): boolean {
    return this.games[repoId]?.on === true;
  }

  /** What a new plan's question opens with. */
  suggests(repoId: string): boolean {
    return this.games[repoId]?.on ?? this.deps.byDefault();
  }

  /** The person's own press on the game's page. */
  choose(repoId: string, on: boolean): void {
    const game = this.game(repoId);
    this.set(repoId, { ...game, plan: game.plan ?? this.newestPlan(repoId), on, told: undefined });
    this.soon();
  }

  /**
   * An approved plan was filed: the answer on its card is the choice for this
   * plan. A plan filed without the person's own press builds with them.
   */
  planStarted(repoId: string, plan: string, card: CardResolution | undefined): void {
    const answer = card?.by
      ? undefined
      : card?.answers?.find(({ name }) => name === BUILD_PACE_NAME)?.values[0];
    this.set(repoId, { ...this.game(repoId), plan });
    this.choose(repoId, answer === BUILD_PACES.keepBuilding);
  }

  view(repoId: string): KeepBuildingView {
    const stop = this.isOn(repoId) ? this.stop(repoId) : undefined;
    return { on: this.isOn(repoId), ...(stop ? { stop } : {}) };
  }

  /**
   * Whether a task's finished version goes into the game without a click:
   * a part of the game's approved plan that HeyGM checked, with nothing for
   * the person to look at. Every other hold on a merge is read on top.
   */
  lands(record: TaskRecord): boolean {
    const { repoId, delivery } = record;
    if (!repoId || !this.isOn(repoId) || !this.isPlanPart(record)) return false;
    const check = delivery?.gameCheck;
    const offered = delivery?.headSha;
    return (
      check !== undefined &&
      (!offered || check.head === offered) &&
      gameCheckVerdict(check) === "passed" &&
      partStop(record) === undefined &&
      this.asking(repoId, record.id) === undefined
    );
  }

  /** Reads the games that build on by themselves, starts what is next and says why one waits. */
  look(): void {
    for (const [repoId, game] of Object.entries(this.games)) {
      if (!game.on) continue;
      const stop = this.stop(repoId);
      const told = stop ? `${stop.why}:${stop.taskId ?? stop.about}` : undefined;
      if (told !== game.told) {
        this.set(repoId, { ...this.game(repoId), told });
        if (stop) this.deps.say(stopSaid(stop));
        this.deps.changed?.(repoId);
      }
      if (!stop) this.startNext(repoId);
    }
  }

  /** Cards come and go within one step of the work, so a look waits until they rest. */
  soon(): void {
    if (this.timer || !Object.values(this.games).some(({ on }) => on)) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      this.look();
    }, SETTLE_MS);
    this.timer.unref?.();
  }

  private startNext(repoId: string): void {
    const { tasks } = this.deps;
    const { started } = this.game(repoId);
    const next = this.parts(repoId).filter(
      (part) =>
        part.status === "open" &&
        part.startPolicy === "on-request" &&
        !started.includes(part.id) &&
        tasks.graph.blockers(part.id).every(blockerCleared),
    );
    if (next.length === 0) return;
    // Kept first: a start that is tried twice would undo the person's own "later".
    this.set(repoId, {
      ...this.game(repoId),
      started: [...started, ...next.map(({ id }) => id)],
    });
    for (const part of next) tasks.updateFields(part.id, { startPolicy: "when-ready" }, "host");
    this.deps.sweep();
  }

  private stop(repoId: string): KeepBuildingStop | undefined {
    const parts = this.parts(repoId);
    const live = parts.filter((part) => !TaskService.isClosed(part));
    for (const part of live) {
      const why = partStop(part);
      if (why) return { why, about: part.title, taskId: part.id };
    }
    const card = this.asking(repoId);
    if (card) {
      const { taskId } = card;
      const task = taskId ? this.deps.tasks.get(taskId) : undefined;
      if (task && card.id === costCardId(task.id))
        return { why: "cost", about: task.title, taskId: task.id };
      return { why: "question", about: card.title, ...(taskId ? { taskId } : {}) };
    }
    const newest = parts.at(-1);
    return newest && live.length === 0
      ? { why: "built", about: newest.title, taskId: newest.id }
      : undefined;
  }

  /**
   * A card that waits for the person's answer about this game. A question of
   * the GM's that names no work may be about any game, so it counts too.
   * `merging` leaves out that task's own merge card, which its merge settles.
   */
  private asking(repoId: string, merging?: string): Card | undefined {
    const { tasks, cards } = this.deps;
    return [...cards()].find((card) => {
      if (!card.actions.length || isStoryNote(card)) return false;
      if (!card.taskId) return card.author === "firstmate";
      if (card.taskId === merging && card.actions.some((action) => mergeEffectOf(action)))
        return false;
      return tasks.get(card.taskId)?.repoId === repoId;
    });
  }

  /** The parts of this game's approved plan, oldest first. */
  private parts(repoId: string): TaskRecord[] {
    const { plan } = this.game(repoId);
    return this.filedBy(plan)
      .flatMap((id) => this.deps.tasks.get(id) ?? [])
      .filter((part) => part.repoId === repoId && part.kind === "work")
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  private isPlanPart(record: TaskRecord): boolean {
    const { plan } = this.game(record.repoId ?? "");
    return record.kind === "work" && this.filedBy(plan).includes(record.id);
  }

  private filedBy(plan: string | undefined): string[] {
    const offer = plan ? this.deps.tasks.get(plan)?.delivery?.requiredActionOffer : undefined;
    return Object.values(offer?.chain?.filed?.tasks ?? {});
  }

  /** The newest plan filed for a game before this file knew of one. */
  private newestPlan(repoId: string): string | undefined {
    return this.deps.tasks
      .list()
      .filter((task) => task.repoId === repoId && this.filedBy(task.id).length > 0)
      .sort((a, b) => b.createdAt - a.createdAt)[0]?.id;
  }

  private game(repoId: string): Games[string] {
    return this.games[repoId] ?? { on: false, started: [] };
  }

  private set(repoId: string, game: Games[string]): void {
    this.games[repoId] = game;
    this.written = Promise.allSettled([this.ready, this.written]).then(() =>
      replaceFile(
        this.deps.file,
        `${JSON.stringify({ version: 1, games: this.games }, null, 2)}\n`,
      ),
    );
    // The switch waits for it and says so (`saved`); the choice itself holds from the press on.
    this.written.catch(() => {});
  }
}

/**
 * What a part's own versions say the person must look at. It stays for that
 * part however later versions fare, until the person has settled the part.
 */
function partStop({
  delivery,
}: Pick<TaskRecord, "delivery">): "check" | "judge" | "unchecked" | undefined {
  const versions = delivery?.gameVersions ?? [];
  if (versions.some((_, at) => checkFailedTwice(versions.slice(0, at + 1)))) return "check";
  const judged = delivery?.gameJudgement;
  if (
    versions.some(({ judge }) => judge === "breaks") ||
    (judged && (judged.editsVision || judgeOutcome(judged) === "breaks"))
  )
    return "judge";
  const check = delivery?.gameCheck && gameCheckVerdict(delivery.gameCheck);
  return check === "could-not-tell" || check === "not-tested" ? "unchecked" : undefined;
}

/** A file it cannot read leaves every game building with the person. */
async function readGames(file: string): Promise<Games> {
  try {
    return fileSchema.parse(JSON.parse(await readFile(file, "utf8"))).games;
  } catch {
    return {};
  }
}
