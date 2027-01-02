import { escapeHtml } from "@shared/cardBodyMarkup";
import { type Card, cardWord } from "@shared/cards";
import {
  type CostLimit,
  type CostLimitSource,
  costHoldTitle,
  effectiveCostLimit,
  formatUsd,
  limitUsd,
  raisedLimit,
} from "@shared/costLimit";
import { overridePasses } from "@shared/holds";
import * as m from "@shared/i18n/messages.generated";
import { said } from "@shared/i18n/said";
import type { CostHold, CostLimitStore } from "../storage/costLimitStore";
import type { TaskRecord } from "../storage/taskRecords";
import { TaskService } from "../tasks/taskService";
import { HOST_CARD_PRIORITY } from "./hostCards";
import type { InterruptSource, TaskRuntime } from "./studioRuntime";
import type { StudioSupervisorOptions } from "./studioSupervisorOptions";

export function costCardId(taskId: string): string {
  return `card-cost-${taskId}`;
}

export type CostLimitFacts = {
  store: CostLimitStore;
  /** The app's own limit, from Settings → Intelligence. */
  appLimit(): CostLimit;
};

/** The person's answer on a hold's card. */
export type CostAnswer = "allow" | "lift" | "stop";

/** A limit that was passed: whose it is, and the open task held for it. */
type PassedLimit = {
  held: TaskRecord;
  /** The task the limit and the spending are counted for: the held one, or a closed task above it. */
  budget: TaskRecord;
  limit: number;
  spent: number;
  unpriced: number;
};

/** Whether the person's words passed the limit on this task's current version. */
function overrides(record: TaskRecord): boolean {
  return overridePasses(record.delivery, "cost-limit", record.delivery?.headSha);
}

/** What the cost limits reach of the supervisor beyond its options. */
export type CostLimitsHost = {
  now(): number;
  runtimes(): Iterable<TaskRuntime>;
  /** Put the host's card on the stack, or revise it under its id. */
  raiseCard(card: Card): void;
  /** Take a card down unanswered. */
  takeDown(cardId: string, resolution: string): void;
  /** The cards open on the stack now. */
  openCards(): Iterable<Card>;
  /** Deliver what is due on a task's lane now. */
  sweepTaskLane(taskId: string, now: number): Promise<void>;
  /** Run the ready sweep now, so held starts go. */
  sweepGates(now: number): Promise<void>;
  /** A started task goes back to the backlog with its work kept (`HostOps.moveToBacklog`). */
  moveToBacklog(taskId: string, source: InterruptSource): { ok: boolean; text: string };
};

/**
 * The per-task cost limit (docs/usage.md, "The cost limit"; an earlier task's
 * plan). Each recorded response checks the task and every task above it:
 * the outermost one whose family - it, everything under it, and the work
 * built on an answer of theirs the person accepted - has spent its limit is
 * held (the `cost-limit` soft hold). A closed task above still counts, such
 * as an approved plan, whose rounds are built on it: its open work is held
 * in its place, since a closed task takes no answer. Its helpers stop at a
 * safe point, nothing new starts on its family's lanes, and one host card
 * asks the person: Allow more, No limit for this task, or Stop here. The
 * person's words, declared as an override, pass it too.
 */
export class CostLimits {
  constructor(
    private readonly options: Pick<StudioSupervisorOptions, "tasks" | "inbox" | "repos"> & {
      costLimits?: CostLimitFacts;
    },
    private readonly host: CostLimitsHost,
  ) {}

  limitFor(record: TaskRecord): { limit: CostLimit; source: CostLimitSource } | undefined {
    const facts = this.options.costLimits;
    if (!facts) return undefined;
    return effectiveCostLimit({
      task: facts.store.taskLimit(record.id)?.limit,
      project: record.repoId ? facts.store.limitOf("project", record.repoId) : null,
      app: facts.appLimit(),
    });
  }

  /**
   * The hold that stands over a task: its own, or one on a task above it,
   * whose family it belongs to. Read by `StudioFacts.laneHeld`, so nothing
   * new starts on a held family's lanes.
   */
  heldBy(taskId: string): CostHold | undefined {
    const store = this.options.costLimits?.store;
    if (!store) return undefined;
    for (const record of this.chain(taskId)) {
      // A closed task takes no answer: the open work under it holds in its place (`passed`).
      const hold = TaskService.isClosed(record) ? undefined : store.hold(record.id);
      if (hold) return hold;
    }
    return undefined;
  }

  /**
   * Whether the limit stopped this task's turn part way, and its answer is
   * still owed: a row waits to carry that turn on. Its change is not
   * finished, so a merge card that went up before waits too.
   */
  stoppedPartWay(taskId: string): boolean {
    return (
      this.heldBy(taskId) !== undefined &&
      this.options.inbox
        .allFor(taskId)
        .some((row) => row.facts?.kind === "turn-resumed" && row.facts.stopped === "cost-limit")
    );
  }

  /**
   * A response was recorded for this task: the outermost task above it, or
   * itself, whose family reached its limit is held, unless a hold already
   * stands over it. A turn running in a held family stops at a safe point.
   */
  recorded(taskId: string): void {
    const facts = this.options.costLimits;
    if (!facts) return;
    const standing = this.heldBy(taskId);
    if (standing) {
      this.stopFamily(standing.taskId);
      return;
    }
    const passed = this.passed(taskId);
    if (passed) this.hold(passed);
  }

  /** The outermost limit this task's spending passed, or undefined while it passed none. */
  private passed(taskId: string): PassedLimit | undefined {
    const facts = this.options.costLimits;
    if (!facts) return undefined;
    const chain = this.chain(taskId).reverse();
    for (const [at, budget] of chain.entries()) {
      const held = chain
        .slice(at)
        .find((record) => !TaskService.isClosed(record) && this.counts(budget, record));
      if (!held) continue;
      const limit = limitUsd(this.limitFor(budget)?.limit ?? { none: true });
      if (limit === null) continue;
      if ([budget, held].some(overrides)) continue;
      // The person's No limit on the open work answers for the closed task above it too.
      const own = facts.store.taskLimit(held.id);
      if (held !== budget && own?.taskId === held.id && limitUsd(own.limit) === null) continue;
      const spent = facts.store.familySpend(budget.id);
      if (spent.usd < limit) continue;
      return { held, budget, limit, spent: spent.usd, unpriced: spent.unpriced };
    }
    return undefined;
  }

  /** The closed task whose limit this open one stands held for, or the task itself. */
  private budgetOf(record: TaskRecord): TaskRecord {
    const passed = this.passed(record.id);
    return passed?.held.id === record.id ? passed.budget : record;
  }

  private hold(passed: PassedLimit): void {
    const { held: record, limit, spent } = passed;
    const store = this.options.costLimits?.store;
    if (!store) return;
    const now = this.host.now();
    store.placeHold({ taskId: record.id, limitUsd: limit, spentUsd: spent, at: now });
    this.options.tasks.note(
      record.id,
      said("recordNoteStudioCostLimitPassed", { limit: formatUsd(limit), spent: formatUsd(spent) }),
      { news: true, feed: true, data: { costHold: { limitUsd: limit, spentUsd: spent } } },
    );
    this.stopFamily(record.id);
    const card = this.card(passed, now);
    this.host.raiseCard(card);
    this.options.tasks.capture.recordCardRaised(record.id, {
      cardId: card.id,
      kind: cardWord(card),
      title: card.title,
      actor: "host",
    });
  }

  /**
   * The step Allow more raises a limit by: the limit the task would follow
   * without its own, and never more than the limit it passed, so one press
   * at most doubles a small limit someone set on purpose.
   */
  private step(record: TaskRecord, limit: number): number {
    const facts = this.options.costLimits;
    if (!facts) return limit;
    const inherited = effectiveCostLimit({
      task: facts.store.limitAbove(record.id),
      project: record.repoId ? facts.store.limitOf("project", record.repoId) : null,
      app: facts.appLimit(),
    }).limit;
    return Math.min(limitUsd(inherited) ?? limit, limit);
  }

  private card({ held: record, budget, limit, spent, unpriced }: PassedLimit, now: number): Card {
    const step = this.step(budget, limit);
    const next = raisedLimit(limit, step, spent);
    const source = this.limitFor(record)?.source ?? "app";
    const setAt =
      source === "task"
        ? this.options.costLimits?.store.taskLimit(record.id)?.taskId === record.id
          ? "the limit set for this task"
          : "the limit set for the work above it"
        : source === "project"
          ? "the limit set for its project"
          : "the limit in Settings → AI and spending";
    const hasParts = this.options.tasks.graph.children(record.id).length > 0;
    const counted = hasParts ? "This task and the work under it have" : "This task has";
    const stopped = record.assignee
      ? "Your helper stopped at a safe point: the step it was running finished, and nothing new starts until you answer."
      : "Work under this task stops at a safe point, and nothing new starts until you answer.";
    const passed =
      budget === record
        ? [
            `<p>${counted} spent about ${formatUsd(spent)}, past ${setAt}, ${formatUsd(limit)}. ${stopped}</p>`,
          ]
        : [
            "<p>",
            m.cardCostClosedTask({
              task: escapeHtml(budget.title),
              spent: formatUsd(spent),
              limit: formatUsd(limit),
            }),
            "</p><p>",
            stopped,
            "</p>",
          ];
    return {
      id: costCardId(record.id),
      taskId: record.id,
      author: "host",
      priority: HOST_CARD_PRIORITY,
      title: costHoldTitle(record.title, limit),
      meta: "",
      body: [
        ...passed,
        `<p>Allow ${formatUsd(step)} more lets it go on until ${formatUsd(next)}. No limit for this task lets it finish without asking again. Stop here moves it to Backlog with its work kept, and Start picks it up again. To set another amount, reply here.</p>`,
        `<p class="gm-muted">The amount is the estimate Settings → AI and spending shows, at the models' listed prices, not your bill. Some models report their cost only when a turn ends, so a task can pass its limit by up to one turn.${unpriced > 0 ? ` ${unpriced === 1 ? "One response" : `${unpriced} responses`} could not be priced and ${unpriced === 1 ? "adds" : "add"} nothing here.` : ""}</p>`,
      ].join(""),
      // A reply goes to the GM, which can set another amount or
      // record the person's words as the override (as on the stall card).
      answeredBy: "gm",
      actions: [
        {
          id: "allow-more",
          label: `Allow ${formatUsd(step)} more`,
          variant: "primary",
          default: true,
          effect: { kind: "host", op: "allow-cost", arg: record.id },
        },
        {
          id: "no-limit",
          label: "No limit for this task",
          variant: "secondary",
          effect: { kind: "host", op: "lift-cost-limit", arg: record.id },
        },
        {
          id: "stop-here",
          label: "Stop here",
          variant: "secondary",
          effect: { kind: "host", op: "stop-at-cost", arg: record.id },
        },
      ],
      status: "ready",
      createdAt: now,
    };
  }

  /**
   * The person's click on a hold's card. Allow more raises the passed
   * limit, this task's own or the closed task's it is held for, by one step
   * past what was spent; No limit sets none on it; Stop
   * here moves every started task of its family to the backlog with its
   * work kept. Each lifts the hold, and the family's lanes carry on.
   */
  answer(taskId: string, answer: CostAnswer): void {
    const facts = this.options.costLimits;
    const record = this.options.tasks.get(taskId);
    if (!facts || !record) return;
    const hold = facts.store.hold(taskId);
    const now = this.host.now();
    if (answer === "allow") {
      const limit = hold?.limitUsd ?? limitUsd(this.limitFor(record)?.limit ?? { none: true });
      if (limit === null) {
        this.release(record.id);
        return;
      }
      const budget = this.budgetOf(record);
      const spent = facts.store.familySpend(budget.id).usd;
      const next = raisedLimit(limit, this.step(budget, limit), spent);
      this.setTaskLimit(taskId, { usd: next });
      return;
    }
    if (answer === "lift") {
      this.setTaskLimit(taskId, { none: true });
      return;
    }
    facts.store.clearHold(taskId);
    this.options.tasks.note(taskId, said("recordNoteStudioCostLimitBacklogged"), {
      news: true,
      actor: "person",
    });
    for (const member of this.family(taskId)) {
      if (member.kind !== "work" || member.status !== "active" || member.backlogSince != null)
        continue;
      const moved = this.host.moveToBacklog(member.id, {
        actor: "person",
        via: "shell",
        decision: null,
      });
      if (!moved.ok) console.warn("[studio] a task at its cost limit stayed:", moved.text);
    }
    void this.host.sweepGates(now);
  }

  /**
   * Sets one task's own limit, on the person's click or their words
   * (`update_task cost_limit`): a hold it no longer passes is lifted, and
   * its family carries on. An amount for work held for a closed task above
   * it sets that task's limit, the one its card names. Null lets the task follow the nearest answer
   * above it, then its project's or the app's limit again.
   */
  setTaskLimit(taskId: string, limit: CostLimit | null): void {
    const facts = this.options.costLimits;
    const record = this.options.tasks.get(taskId);
    if (!facts || !record) return;
    const budget =
      limit && limitUsd(limit) !== null && facts.store.hold(taskId)
        ? this.budgetOf(record)
        : record;
    facts.store.setLimit("task", budget.id, limit, this.host.now());
    const usd = limitUsd(this.limitFor(budget)?.limit ?? { none: true });
    const words =
      limit === null
        ? said("recordNoteStudioCostLimitFollows")
        : usd === null
          ? said("recordNoteStudioCostLimitNone")
          : said("recordNoteStudioCostLimitNow", { limit: formatUsd(usd) });
    this.options.tasks.note(taskId, words, { news: true });
    // An answer above a part also changes the limit beneath an already raised card.
    for (const member of this.family(budget.id)) {
      if (!facts.store.hold(member.id)) continue;
      const effective = limitUsd(this.limitFor(member)?.limit ?? { none: true });
      const clears = effective === null || facts.store.familySpend(member.id).usd < effective;
      if (clears && this.budgetOf(member) === member) this.release(member.id);
    }
  }

  /**
   * The person's override changed on a task (`update_task override`): one
   * that passes the cost limit lifts the hold standing on it.
   */
  overrideChanged(taskId: string): void {
    const record = this.options.tasks.get(taskId);
    if (!record || !this.options.costLimits?.store.hold(taskId)) return;
    if (overridePasses(record.delivery, "cost-limit", record.delivery?.headSha))
      this.release(taskId);
  }

  /**
   * At launch, what a closed task's hold left comes down: its card, whose
   * every choice is refused once its task closed (`CardActions.act`), and
   * its saved row, which `heldBy` already skips. A close through `TaskClose`
   * retires the card, but a version whose program closed itself left it up
   * (#526), and an unresolved card is restored as it was. Only this owner's
   * cards: other host cards on a closed task are their owners' to judge.
   */
  clearClosed(): void {
    for (const card of [...this.host.openCards()]) {
      if (card.author !== "host" || !card.taskId || card.id !== costCardId(card.taskId)) continue;
      const record = this.options.tasks.get(card.taskId);
      if (!record || !TaskService.isClosed(record)) continue;
      this.options.costLimits?.store.clearHold(card.taskId);
      this.host.takeDown(card.id, "obsolete");
    }
  }

  private release(taskId: string): void {
    this.options.costLimits?.store.clearHold(taskId);
    this.host.takeDown(costCardId(taskId), "answered");
    const now = this.host.now();
    for (const member of this.family(taskId)) void this.host.sweepTaskLane(member.id, now);
    void this.host.sweepGates(now);
  }

  private stopFamily(rootId: string): void {
    for (const task of [...this.host.runtimes()]) {
      if (!task.turn.running || task.turn.closing || task.turn.pause) continue;
      if (!this.chain(task.id).some((record) => record.id === rootId)) continue;
      this.stopSafely(task);
    }
  }

  /**
   * One helper's turn stops where nothing is lost, as for an update: the
   * calls it runs finish and keep their results, and a lane row carries it
   * on once the person lets it go on (`turn-resumed`, stopped at the cost
   * limit). Its end is a pause, never a failure (`turnComplete`). This Mac
   * cannot ask a session on another computer for its safe stop: its abort
   * ends a call still waiting on this Mac, as Interrupt does (docs/work-mode.md,
   * "Lost contact").
   */
  private stopSafely(task: TaskRuntime): void {
    const session = task.session;
    if (!session) return;
    const row = this.options.inbox.enqueue(task.id, {
      facts: { kind: "turn-resumed", stopped: "cost-limit" },
    });
    task.turn.hold({ row, cost: true });
    const stopped = session.stopSafely ? session.stopSafely() : session.abort();
    void Promise.resolve(stopped).catch((caught: unknown) => {
      console.warn("[studio] a turn at its cost limit could not be stopped:", caught);
    });
  }

  /** Whether a task's limit counts this one: itself, or one its family holds. */
  private counts(budget: TaskRecord, record: TaskRecord): boolean {
    return this.chain(record.id).some((each) => each.id === budget.id);
  }

  /** The task and every task whose limit counts it, nearest first (`CostLimitStore.line`). */
  private chain(taskId: string): TaskRecord[] {
    return this.records(this.options.costLimits?.store.line(taskId));
  }

  private family(taskId: string): TaskRecord[] {
    return this.records(this.options.costLimits?.store.family(taskId));
  }

  private records(ids: readonly string[] = []): TaskRecord[] {
    return ids.flatMap((id) => this.options.tasks.get(id) ?? []);
  }
}
