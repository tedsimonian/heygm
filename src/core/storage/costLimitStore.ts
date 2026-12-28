import { type CostLimit, costLimitSchema } from "@shared/costLimit";
import type { AppDatabase } from "./db";
import { prepared } from "./statements";
import { PRICED_RECORD } from "./usageDays";

/** Where a limit below the app's own is set: on one task, or on one project. */
export type CostLimitScope = "task" | "project";

/**
 * A task held at its cost limit (docs/usage.md, "The cost limit"): the
 * limit it passed and what it and everything under it had spent then. It
 * stands until the captain answers its card or their words pass it.
 */
export type CostHold = { taskId: string; limitUsd: number; spentUsd: number; at: number };

/** What a task and its family spent, as the usage ledger estimates it. */
export type FamilySpend = {
  /** Estimated dollars, summed over every priced record. */
  usd: number;
  /** Records the ledger could not price: they add nothing, and the card says so. */
  unpriced: number;
};

/** Of the task families that spent anything since a moment, how many reached a limit. */
export type RecentFamilies = { asked: number; tasks: number };

/**
 * The recorded basis a task counts under besides its parent, as SQL over
 * `r` (the reference) and `a` (the task it names, by id or key): an answer
 * the captain accepted, such as a plan. The first mate files an accepted
 * plan's pieces beside the plan, on its basis, not under it. Merged work a
 * task builds on is not part of its cost.
 */
// i18n-exempt: SQL, never shown to a person
const COUNTS_UNDER_ANSWER = `r.kind = 'basis' AND a.closed_reason = 'answered'
  AND (a.id = trim(r.ref) OR a.key = upper(trim(r.ref)))`;

/** The tasks a bound one, its parts and the work on an accepted answer of theirs hold, as SQL. */
// i18n-exempt: SQL, never shown to a person
const FAMILY = `WITH RECURSIVE family(id) AS (
         SELECT ?
         UNION SELECT tasks.id FROM tasks JOIN family ON tasks.parent_id = family.id
         UNION SELECT r.task_id FROM family JOIN tasks a ON a.id = family.id
           JOIN task_references r ON upper(trim(r.ref)) IN (upper(a.id), a.key)
             AND ${COUNTS_UNDER_ANSWER}
       )`;

/** Each task of a bound JSON list beside each task directly above it, or null, as SQL. */
// i18n-exempt: SQL, never shown to a person
const DIRECTLY_ABOVE = `SELECT id, parent_id AS above FROM tasks
         WHERE id IN (SELECT value FROM json_each(?))
       UNION SELECT r.task_id, a.id FROM task_references r JOIN tasks a ON ${COUNTS_UNDER_ANSWER}
         WHERE r.task_id IN (SELECT value FROM json_each(?))`;

/**
 * The cost limits below the app's own and the holds they place
 * (docs/usage.md, "The cost limit"). The one writer of `cost_limits` and
 * `cost_holds`; the app's own limit lives in settings
 * (`SettingsStore.getTaskCostLimit`).
 */
export class CostLimitStore {
  constructor(private readonly db: AppDatabase) {}

  /** The limit set on one task or one project, or null when it follows the next level. */
  limitOf(scope: CostLimitScope, ownerId: string): CostLimit | null {
    const row = prepared(
      this.db,
      "SELECT limit_json FROM cost_limits WHERE scope = ? AND owner_id = ?",
    ).get(scope, ownerId) as { limit_json: string } | undefined;
    if (!row) return null;
    try {
      const parsed = costLimitSchema.safeParse(JSON.parse(row.limit_json));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  /**
   * This task and every task whose family counts it, nearest first: an
   * accepted answer it is built on and what is above that, then its parent
   * and what is above that. Each comes after every task it counts.
   */
  line(taskId: string): string[] {
    const outermostFirst: string[] = [];
    const seen = new Set<string>();
    const visit = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      for (const above of this.directlyAbove([id]).get(id) ?? []) visit(above);
      outermostFirst.push(id);
    };
    visit(taskId);
    return outermostFirst.reverse();
  }

  /** A task and everything its limit counts, itself first. */
  family(taskId: string): string[] {
    const rows = prepared(this.db, `${FAMILY} SELECT id FROM family`).all(taskId) as {
      id: string;
    }[];
    return rows.map((row) => row.id);
  }

  /** For each recorded one of these tasks, the tasks directly above it: its parent first. */
  private directlyAbove(ids: readonly string[]): Map<string, string[]> {
    const list = JSON.stringify(ids);
    const rows = prepared(this.db, DIRECTLY_ABOVE).all(list, list) as {
      id: string;
      above: string | null;
    }[];
    const above = new Map<string, string[]>();
    for (const row of rows) {
      const known = above.get(row.id) ?? [];
      if (row.above !== null) known.push(row.above);
      above.set(row.id, known);
    }
    return above;
  }

  /** The nearest explicit answer on this task or above it, before project/app defaults. */
  taskLimit(taskId: string): { limit: CostLimit; taskId: string } | undefined {
    return this.nearestLimit(this.line(taskId));
  }

  /** The nearest explicit answer above this task: the one it follows without its own. */
  limitAbove(taskId: string): CostLimit | undefined {
    return this.nearestLimit(this.line(taskId).slice(1))?.limit;
  }

  private nearestLimit(line: string[]): { limit: CostLimit; taskId: string } | undefined {
    for (const id of line) {
      const limit = this.limitOf("task", id);
      if (limit) return { limit, taskId: id };
    }
    return undefined;
  }

  /** Sets one task's or one project's limit; null lets it follow the next level again. */
  setLimit(scope: CostLimitScope, ownerId: string, limit: CostLimit | null, at: number): void {
    if (limit === null) {
      prepared(this.db, "DELETE FROM cost_limits WHERE scope = ? AND owner_id = ?").run(
        scope,
        ownerId,
      );
      return;
    }
    prepared(
      this.db,
      `INSERT INTO cost_limits (scope, owner_id, limit_json, at) VALUES (?, ?, ?, ?)
       ON CONFLICT (scope, owner_id) DO UPDATE SET limit_json = excluded.limit_json, at = excluded.at`,
    ).run(scope, ownerId, JSON.stringify(costLimitSchema.parse(limit)), at);
  }

  hold(taskId: string): CostHold | undefined {
    const row = prepared(
      this.db,
      "SELECT task_id, limit_usd, spent_usd, at FROM cost_holds WHERE task_id = ?",
    ).get(taskId) as HoldRow | undefined;
    return row ? holdOf(row) : undefined;
  }

  placeHold(hold: CostHold): void {
    prepared(
      this.db,
      `INSERT INTO cost_holds (task_id, limit_usd, spent_usd, at) VALUES (?, ?, ?, ?)
       ON CONFLICT (task_id) DO UPDATE SET limit_usd = excluded.limit_usd,
         spent_usd = excluded.spent_usd, at = excluded.at`,
    ).run(hold.taskId, hold.limitUsd, hold.spentUsd, hold.at);
  }

  /** Lifts a task's hold; whether one stood. */
  clearHold(taskId: string): boolean {
    return prepared(this.db, "DELETE FROM cost_holds WHERE task_id = ?").run(taskId).changes > 0;
  }

  /**
   * What a task and its family spent, read from the usage ledger: the
   * captain's choice on INF-3112's plan, so a program's parts, an accepted
   * plan's pieces and a review count against the task they come from.
   */
  familySpend(taskId: string): FamilySpend {
    const row = prepared(
      this.db,
      `${FAMILY}
       SELECT COALESCE(SUM(CASE WHEN cost > 0 THEN cost END), 0) AS usd,
              COALESCE(SUM(CASE WHEN ${PRICED_RECORD} THEN 0 ELSE 1 END), 0) AS unpriced
       FROM usage_events WHERE task_id IN (SELECT id FROM family)`,
    ).get(taskId) as { usd: number; unpriced: number };
    return { usd: row.usd, unpriced: row.unpriced };
  }

  /**
   * Of the task families - a task with nothing above it, and everything
   * it counts - that spent anything since `since`, how many spent `limitUsd`
   * or more then: the tasks the limit would have asked about. Reads each
   * record since then once, by time, and walks up the tasks they name, so
   * its cost grows with the records: the app runs it in the record process
   * (docs/usage.md, "Off the main thread").
   */
  recent(limitUsd: number | null, since: number): RecentFamilies {
    const rows = prepared(this.db, "SELECT task_id, cost FROM usage_events WHERE at >= ?").all(
      since,
    ) as { task_id: string; cost: number | null }[];
    const spent = new Map<string, number>();
    for (const row of rows)
      spent.set(
        row.task_id,
        (spent.get(row.task_id) ?? 0) + (row.cost && row.cost > 0 ? row.cost : 0),
      );
    const above = new Map<string, string[]>();
    let unknown = [...spent.keys()];
    while (unknown.length > 0) {
      const found = this.directlyAbove(unknown);
      for (const [id, tasks] of found) above.set(id, tasks);
      unknown = [...new Set([...found.values()].flat())].filter((id) => !above.has(id));
    }
    const families = new Map<string, number>();
    for (const [taskId, usd] of spent) {
      // Only recorded tasks: the first mate's own conversation is not one.
      if (!above.has(taskId)) continue;
      const line = new Set([taskId]);
      let tops = 0;
      for (const id of line) {
        const over = (above.get(id) ?? []).filter((each) => above.has(each));
        for (const each of over) line.add(each);
        // A loop has no top: its first task stands for it.
        if (over.length > 0) continue;
        tops++;
        families.set(id, (families.get(id) ?? 0) + usd);
      }
      if (tops === 0) families.set(taskId, (families.get(taskId) ?? 0) + usd);
    }
    let asked = 0;
    if (limitUsd !== null) for (const usd of families.values()) if (usd >= limitUsd) asked++;
    return { asked, tasks: families.size };
  }
}

type HoldRow = { task_id: string; limit_usd: number; spent_usd: number; at: number };

function holdOf(row: HoldRow): CostHold {
  return { taskId: row.task_id, limitUsd: row.limit_usd, spentUsd: row.spent_usd, at: row.at };
}
