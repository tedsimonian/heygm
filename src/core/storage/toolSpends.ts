import type { FmEvent } from "@shared/events";
import {
  USAGE_TOOLS_MAX,
  type UsageTool,
  type UsageTools,
  type UsageToolsQuery,
} from "@shared/usage";
import type { AppDatabase } from "./db";
import { prepared } from "./statements";
import { FIRSTMATE_USAGE_TASK_ID } from "./usageDays";
import { localDate, periodStart, type UsageStore } from "./usageStore";

/**
 * Tools and skills (docs/usage.md): each finished tool call's name and
 * estimated size, and what a period's calls add up to. A call is never
 * billed by itself, so its dollars are its part of its task's known cost:
 * its tokens against every new token the task's requests recorded.
 */

/**
 * One name per tool on every AI client: Claude's `WebSearch` and Pi's
 * `web_search` are the same tool. A connected tool's name is kept as it is.
 */
export function toolLabel(name: string): string {
  return /^[A-Z][A-Za-z]*$/.test(name)
    ? name.replace(/(?<=[a-z])(?=[A-Z])/g, "_").toLowerCase()
    : name;
}

/** Adds one finished call to its day; a write that fails loses the count, never the turn. */
export function recordToolSpend(
  db: AppDatabase,
  event: Extract<FmEvent, { type: "tool_end" }>,
  at: number,
): void {
  const { spend } = event;
  if (!spend) return;
  try {
    prepared(
      db,
      // i18n-exempt: SQL, never shown to a person
      `INSERT INTO tool_days (day, task_id, tool, skill, calls, failed, tokens)
       VALUES (?, ?, ?, ?, 1, ?, ?)
       ON CONFLICT (day, task_id, tool, skill) DO UPDATE SET
         calls = calls + 1,
         failed = failed + excluded.failed,
         tokens = tokens + excluded.tokens`,
    ).run(
      localDate(at),
      event.taskId,
      toolLabel(spend.tool ?? event.toolName),
      spend.skill ?? "",
      event.isError ? 1 : 0,
      Math.round(spend.tokens),
    );
  } catch (error) {
    console.error("[usage] could not save a tool call", error);
  }
}

/** One day's calls of one tool in one task. */
type ToolDay = {
  task_id: string;
  tool: string;
  /** The skill the calls opened, or ''. */
  skill: string;
  calls: number;
  failed: number;
  tokens: number;
};

/** The days summed under one name each, the most tokens first; a day with no name is left out. */
function summed(
  days: readonly ToolDay[],
  nameOf: (day: ToolDay) => string,
  costOf: (day: ToolDay) => number | null,
): UsageTool[] {
  const tools = new Map<string, UsageTool>();
  for (const day of days) {
    const name = nameOf(day);
    if (!name) continue;
    const tool = tools.get(name) ?? { name, calls: 0, failed: 0, tokens: 0, cost: null };
    tool.calls += day.calls;
    tool.failed += day.failed;
    tool.tokens += day.tokens;
    const cost = costOf(day);
    if (cost !== null) tool.cost = (tool.cost ?? 0) + cost;
    tools.set(name, tool);
  }
  return [...tools.values()]
    .sort((a, b) => b.tokens - a.tokens || (a.name < b.name ? -1 : 1))
    .slice(0, USAGE_TOOLS_MAX);
}

/** Settings → Usage's Tools and skills for one period, kind of work, project or task. */
export function toolSpends(usage: UsageStore, query: UsageToolsQuery, now: number): UsageTools {
  usage.fold();
  const db = usage.database;
  const start = periodStart(query.period, now);
  const from = start === null ? "" : localDate(start);
  const days = prepared(
    db,
    // i18n-exempt: SQL, never shown to a person
    `SELECT c.task_id, c.tool, c.skill, c.calls, c.failed, c.tokens
     FROM tool_days c LEFT JOIN tasks t ON t.id = c.task_id
     WHERE c.day >= @from
       AND (@scope = 'all' OR @scope = CASE WHEN c.task_id = @firstmate THEN 'firstmate'
                                            WHEN t.id IS NOT NULL THEN 'task' ELSE 'other' END)
       AND (@project IS NULL OR t.project_id = @project)
       AND (@task IS NULL OR t.key = @task)`,
  ).all({
    from,
    scope: query.scope,
    firstmate: FIRSTMATE_USAGE_TASK_ID,
    project: query.project ?? null,
    task: query.task ?? null,
  }) as ToolDay[];
  const called = new Map<string, number>();
  for (const day of days) called.set(day.task_id, (called.get(day.task_id) ?? 0) + day.tokens);
  const spent = new Map(
    (
      prepared(
        db,
        // i18n-exempt: SQL, never shown to a person
        `SELECT task_id, SUM(input + output + cache_write) AS fresh, SUM(cost) AS cost
         FROM usage_days
         WHERE task_id IN (SELECT value FROM json_each(@tasks)) AND day >= @from
         GROUP BY task_id`,
      ).all({
        tasks: JSON.stringify([...called.keys()]),
        from,
      }) as { task_id: string; fresh: number; cost: number | null }[]
    ).map((row) => [row.task_id, row]),
  );
  const costOf = (day: ToolDay): number | null => {
    const task = spent.get(day.task_id);
    if (!task || task.cost === null) return null;
    // An estimate larger than what the provider counted never adds up past the task's cost.
    const whole = Math.max(task.fresh, called.get(day.task_id) ?? 0);
    return whole > 0 ? (task.cost * day.tokens) / whole : 0;
  };
  const { since } = prepared(
    db,
    // i18n-exempt: SQL, never shown to a person
    "SELECT MIN(day) AS since FROM tool_days",
  ).get() as { since: string | null };
  return {
    query,
    since,
    calls: days.reduce((sum, day) => sum + day.calls, 0),
    tools: summed(days, (day) => day.tool, costOf),
    skills: summed(days, (day) => day.skill, costOf),
    newTokens: [...called].reduce(
      (sum, [task, tokens]) => sum + Math.max(spent.get(task)?.fresh ?? 0, tokens),
      0,
    ),
  };
}
