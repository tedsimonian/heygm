import { formatDate } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import {
  type UsageAmount,
  type UsageDay,
  type UsageQuery,
  type UsageSummary,
  type UsageTasks,
  type UsageTools,
  type UsageUnit,
  usageValue,
} from "@shared/usage";
import { usageAdvice } from "@shared/usageAdvice";
import { useEffect, useState } from "react";
import { GroupedPills } from "../design";
import { appReadExecutor } from "../plugins/reads/appExecutor";
import { type ToolTask, useAdvice, useUsageTools, Way } from "./UsageTools";
import { toolRows, toolValue } from "./usageToolWords";
import { formatUsage, whereRows } from "./usageWords";

const WEEK: UsageQuery = { period: "7d", scope: "all" };
/** Two weeks of days, so this week has one to stand beside. */
const MONTH: UsageQuery = { period: "30d", scope: "all" };
const DAYS = 7;
/** The rows a breakdown names; the rest is one row. */
const NAMED = 3;

const BREAKDOWNS = ["game", "work", "tool"] as const;
export type Breakdown = (typeof BREAKDOWNS)[number];
const BREAKDOWN_WORDS: Readonly<Record<Breakdown, () => string>> = {
  game: m.settingsUsageByGame,
  work: m.settingsUsageByWork,
  tool: m.settingsUsageByTool,
};

function useSummary(query: UsageQuery): UsageSummary | null {
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  useEffect(
    () =>
      appReadExecutor().subscribe("usage.summary", query, {
        onValue: (value) => setSummary(value as UsageSummary),
        // The numbers under it say when they cannot be read.
        onError: () => {},
      }),
    [query],
  );
  return summary;
}

/** The week's dearest work, most first; null from a home too old to sort it. */
function useDearest(sortsTasks: boolean): UsageTasks | null {
  const [tasks, setTasks] = useState<UsageTasks | null>(null);
  useEffect(() => {
    if (!sortsTasks) return;
    return appReadExecutor().subscribe(
      "usage.tasks",
      { ...WEEK, limit: NAMED, sort: "highest-cost" },
      { onValue: (value) => setTasks(value as UsageTasks), onError: () => setTasks(null) },
    );
  }, [sortsTasks]);
  return tasks;
}

const sum = (days: readonly UsageDay[], unit: UsageUnit) =>
  days.reduce((all, day) => all + (usageValue(day.amount, unit) ?? 0), 0);

/**
 * What Usage opens on (docs/usage.md, "This week"): what the last seven days
 * cost, each day, where it went, and one way to spend less. Every other
 * number waits under it.
 */
export function UsageGlance({
  unit: wanted,
  sortsTasks,
  onTaskTools,
}: {
  unit: UsageUnit;
  sortsTasks: boolean;
  onTaskTools: (task: ToolTask) => void;
}) {
  const week = useSummary(WEEK);
  const month = useSummary(MONTH);
  const dearest = useDearest(sortsTasks);
  const { value: tools } = useUsageTools(WEEK);
  const { canAsk, act } = useAdvice(onTaskTools);
  const [by, setBy] = useState<Breakdown>("game");
  if (!week) return null;
  if (week.total.records === 0)
    return (
      <p className="gm-usage-muted" data-usage-glance="none">
        {m.settingsUsageWeekNone()}
      </p>
    );
  // Work nothing priced has tokens and no dollars.
  const unit = usageValue(week.total, wanted) === null ? "tokens" : wanted;
  const total = usageValue(week.total, unit) ?? 0;
  const before = month ? sum(month.days.slice(-2 * DAYS, -DAYS), unit) : 0;
  const [way] = usageAdvice(week, tools, dearest?.tasks[0] ?? null);
  const offered = BREAKDOWNS.filter(
    (each) =>
      each === "game" ||
      (each === "work" ? dearest?.tasks.length : tools && tools.tools.length > 0),
  );
  const shown = offered.includes(by) ? by : "game";
  return (
    <section className="gm-usage-glance" aria-label={m.settingsUsageWeek()} data-usage-glance="">
      <p className="gm-usage-week">
        <strong data-usage-week="">{formatUsage(total, unit)}</strong>
        <span>
          {before > 0
            ? m.settingsUsageWeekBefore({ before: formatUsage(before, unit) })
            : m.settingsUsageWeekAbout()}
        </span>
      </p>
      <Days days={week.days} unit={unit} />
      <GroupedPills<Breakdown>
        name={m.settingsUsageShowBy()}
        htmlName="usage-by"
        value={shown}
        options={offered.map((value) => ({ value, label: BREAKDOWN_WORDS[value]() }))}
        onChange={setBy}
      />
      <Bars rows={breakdown(shown, { week, dearest, tools, unit, total })} unit={unit} by={shown} />
      {way && (
        <div className="gm-usage-way" data-usage-way={way.kind}>
          <h3>{m.settingsUsageOneWay()}</h3>
          <Way advice={way} canAsk={canAsk} onAction={act} />
        </div>
      )}
    </section>
  );
}

export type Bar = { key: string; name: string; value: number };

/** The most first, and what they leave of the week as one row, so the rows add up to it. */
export function breakdown(
  by: Breakdown,
  from: {
    week: UsageSummary;
    dearest: UsageTasks | null;
    tools: UsageTools | null;
    unit: UsageUnit;
    total: number;
  },
): Bar[] {
  const { week, dearest, tools, unit, total } = from;
  const of = (amount: UsageAmount) => usageValue(amount, unit) ?? 0;
  const named: Bar[] =
    by === "game"
      ? whereRows(week.where, unit, false).projects.map((project) => ({
          key: project.key,
          name: project.name,
          value: of(project.amount),
        }))
      : by === "work"
        ? (dearest?.tasks ?? []).map(({ task, amount }) => ({
            key: task.key,
            name: task.title,
            value: of(amount),
          }))
        : toolRows(tools?.tools ?? [], unit).map((tool) => ({
            key: tool.name,
            name: tool.name,
            value: toolValue(tool, unit) ?? 0,
          }));
  const top = named.filter((row) => row.value > 0).slice(0, NAMED);
  const rest = total - top.reduce((all, row) => all + row.value, 0);
  // A cent of rounding is no row.
  return rest > total / 1000
    ? [...top, { key: "", name: m.settingsUsageEverythingElse(), value: rest }]
    : top;
}

function Bars({ rows, unit, by }: { rows: readonly Bar[]; unit: UsageUnit; by: Breakdown }) {
  const most = Math.max(...rows.map((row) => row.value), 0);
  return (
    <ul className="gm-usage-bars" data-usage-by={by}>
      {rows.map((row) => (
        <li key={row.key}>
          <b>{row.name}</b>
          <span>{formatUsage(row.value, unit)}</span>
          <i aria-hidden="true">
            <i style={{ width: most > 0 ? `${(row.value / most) * 100}%` : 0 }} />
          </i>
        </li>
      ))}
    </ul>
  );
}

/** One bar a day. The highest wears its value; the others show theirs under the pointer. */
function Days({ days, unit }: { days: readonly UsageDay[]; unit: UsageUnit }) {
  const values = days.map((day) => usageValue(day.amount, unit) ?? 0);
  const most = Math.max(...values, 0);
  const top = values.indexOf(most);
  return (
    <ol className="gm-usage-days" aria-label={m.settingsUsageEachDay()}>
      {days.map((day, index) => (
        <li key={day.date} data-top={most > 0 && index === top ? "" : undefined}>
          <span>{formatUsage(values[index] ?? 0, unit)}</span>
          <i
            aria-hidden="true"
            style={{
              height: `${most > 0 ? Math.max(2, ((values[index] ?? 0) / most) * 100) : 2}%`,
            }}
          />
          <small>{weekday(day.date)}</small>
        </li>
      ))}
    </ol>
  );
}

/** A local calendar date's short day name. */
function weekday(date: string): string {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return formatDate(new Date(year, month - 1, day), { weekday: "short" });
}
