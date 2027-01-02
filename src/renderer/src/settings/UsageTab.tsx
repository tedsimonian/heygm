import * as m from "@shared/i18n/messages.generated";
import {
  type CostSelection,
  DEFAULT_USAGE_QUERY,
  USAGE_PERIODS,
  USAGE_SCOPES,
  USAGE_TASK_PAGE,
  USAGE_TASKS_MAX,
  type UsageModel,
  type UsagePeriod,
  type UsageQuery,
  type UsageReporting,
  type UsageScope,
  type UsageSummary,
  type UsageTaskSort,
  type UsageTasks,
  type UsageUnit,
  type UsageWhere,
  usageCategoryValue,
  usageValue,
} from "@shared/usage";
import { type KeyboardEvent, type RefObject, useEffect, useRef, useState } from "react";
import { useCommandKeys } from "../app/keyHints";
import { useShellStore } from "../app/store";
import { KeyedText } from "../cards/TaskKey";
import { Button, GroupedPills } from "../design";
import { focusWithRing } from "../design/focus";
import { isView } from "../devices/viewWords";
import { appReadExecutor } from "../plugins/reads/appExecutor";
import { SettingError } from "./settingRows";
import { CostPerTask } from "./UsageCostPerTask";
import { GameRoundsTable } from "./UsageGameRounds";
import { UsageGlance } from "./UsageGlance";
import { SpendLess, ToolsAndSkills, type ToolTask } from "./UsageTools";
import { UsageWrapped } from "./UsageWrapped";
import { WrappedMark } from "./WrappedMark";
import { askWrapped, onWrappedAsk, takeDoorReturn, takeWrappedAsk } from "./wrappedAsk";
import "./usage.css";
import { useHereAs } from "../devices/useGmPlace";
import { rereadLine } from "./usageToolWords";
import {
  createdWords,
  formatDay,
  formatRecorded,
  formatUsage,
  milestoneWords,
  modelLine,
  modelName,
  PERIOD_WORDS,
  periodLabel,
  provenance,
  readouts,
  SCOPE_WORDS,
  shortDate,
  sortedModels,
  taskCount,
  taskFigureLabels,
  taskFigures,
  taskNote,
  tokenCategoryCoverage,
  UNIT_WORDS,
  unitHeading,
  whereRows,
} from "./usageWords";

/** Cost per task's filters as the tab opens: every project and every kind. */
const ALL_TASKS: CostSelection = { projects: null, kinds: null };

/**
 * Settings → Usage (docs/usage.md; the design skill's
 * `components/usage/UsageTab.prompt.md`): recorded model usage across the
 * fleet, in estimated dollars or tokens. The unit is the person's and the
 * core remembers it, dollars until the person picks tokens; the period, the
 * kind of work and Cost per task's filters start over on every opening. The summary is the `usage.summary` read and the recent tasks
 * the `usage.tasks` read, each re-read after every model response while
 * the tab is open.
 */
export function UsageTab() {
  const unit = useShellStore((s) => s.usageUnit);
  const setUnit = useShellStore((s) => s.setUsageUnit);
  const unitKeys = useCommandKeys("usage.unit");
  const unitError = useShellStore((s) =>
    s.appearanceError?.choice === "usageUnit" ? s.appearanceError.message : null,
  );
  const [query, setQuery] = useState<UsageQuery>(DEFAULT_USAGE_QUERY);
  const [summary, setSummary] = useState<UsageSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [openModel, setOpenModel] = useState<string | null>(null);
  // Cost per task's filters: All on every opening, kept across the period and work.
  const [costSelection, setCostSelection] = useState<CostSelection>(ALL_TASKS);
  const [taskSort, setTaskSort] = useState<UsageTaskSort>("newest");
  const thisMac = useShellStore((s) => s.thisMac);
  const canSortTasks = thisMac !== null && (!isView(thisMac) || thisMac.homeUsageTaskSort === true);
  const root = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  // Every number past this week's waits behind one line.
  const [all, setAll] = useState(false);
  // The one task Tools and skills shows; a new period or work starts it over.
  const [toolTask, setToolTask] = useState<ToolTask | null>(null);
  const showTaskTools = (task: ToolTask) => {
    setAll(true);
    setToolTask(task);
  };
  const opening = useRef(false);
  // Wrapped's view, in place of the tab's body while open (docs/usage.md, "Wrapped").
  const [wrapped, setWrapped] = useState(takeWrappedAsk);
  useEffect(() => onWrappedAsk(() => setWrapped(true)), []);
  const leftWrapped = useRef(false);
  useEffect(() => {
    if (wrapped || !leftWrapped.current) return;
    leftWrapped.current = false;
    // The Wrapped button, or the tab's first control when there is none yet.
    // Asked in turn: one selector list answers in page order, where the unit pills come first.
    const back =
      root.current?.querySelector<HTMLElement>("[data-usage-wrapped-open]") ??
      root.current?.querySelector<HTMLElement>("[data-usage-unit] input:checked");
    back?.focus();
  }, [wrapped]);

  // Opening reads the saved unit again, so reopening shows what is saved.
  useEffect(() => {
    useShellStore.getState().refreshAppearance();
  }, []);

  // Where a company's Claude Code setup has usage reported (docs/usage-report.md).
  const [reporting, setReporting] = useState<UsageReporting | null>(null);
  useEffect(
    () =>
      appReadExecutor().subscribe(
        "usage.reporting",
        {},
        {
          onValue: (value) => setReporting(value as UsageReporting),
          // An older home has no such read: no line.
          onError: () => setReporting(null),
        },
      ),
    [],
  );

  useEffect(() => {
    setFailed(false);
    return appReadExecutor().subscribe("usage.summary", query, {
      onValue: (value) => {
        setSummary(value as UsageSummary);
        setFailed(false);
      },
      onError: () => setFailed(true),
    });
  }, [query]);

  // A model that leaves the selection closes its details.
  const shown = summary?.query.period === query.period && summary.query.scope === query.scope;
  const model = shown ? summary.models.find((each) => each.id === openModel) : undefined;
  useEffect(() => {
    if (opening.current && model) {
      opening.current = false;
      close.current?.focus();
    }
  }, [model]);

  const modelButton = (id: string) =>
    root.current?.querySelector<HTMLElement>(`[data-usage-model="${CSS.escape(id)}"]`) ?? null;
  const closeModel = () => {
    const id = openModel;
    setOpenModel(null);
    if (id) modelButton(id)?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || !openModel) return;
    // Escape closes the details alone, not Settings around them.
    event.stopPropagation();
    closeModel();
  };
  const choose = (next: Partial<UsageQuery>) => {
    setOpenModel(null);
    setToolTask(null);
    setQuery((current) => ({ ...current, ...next }));
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape from anywhere in the tab closes a model's details.
    <div ref={root} className="gm-usage" data-usage="" onKeyDown={onKeyDown}>
      {wrapped ? (
        <UsageWrapped
          onClose={(by) => {
            setWrapped(false);
            // Only Escape goes back to the top bar's door; Back to Usage stays in Usage.
            if (takeDoorReturn() && by === "escape") leaveForDoor();
            else leftWrapped.current = true;
          }}
        />
      ) : (
        <>
          {reporting && <ReportingLine reporting={reporting} />}
          <SettingError error={unitError} surface="usage-unit" />
          <div className="gm-usage-filters-end" data-usage-header="">
            <div data-usage-unit="">
              <GroupedPills<UsageUnit>
                name={m.settingsUsageShowAs()}
                htmlName="usage-unit"
                value={unit}
                options={(["tokens", "usd"] as const).map((value) => ({
                  value,
                  label: UNIT_WORDS[value],
                }))}
                onChange={setUnit}
                {...unitKeys}
              />
            </div>
            {/* From the first finished task, as the plan has it: before that there is nothing to draw. */}
            {summary && summary.finishedEver > 0 && (
              <Button
                variant="secondary"
                size="sm"
                data-usage-wrapped-open=""
                onClick={() => askWrapped()}
              >
                <WrappedMark />
                {m.settingsUsageWrappedOpen()}
              </Button>
            )}
          </div>
          <UsageGlance unit={unit} sortsTasks={canSortTasks} onTaskTools={showTaskTools} />
          <details
            className="gm-usage-all"
            data-usage-all=""
            open={all}
            onToggle={(event) => setAll(event.currentTarget.open)}
          >
            <summary>{m.settingsUsageAllNumbers()}</summary>
            {reporting && <ConnectionLine reporting={reporting} />}
            <div className="gm-usage-filters">
              <label>
                {m.settingsUsagePeriodLabel()}
                <select
                  data-usage-period=""
                  value={query.period}
                  onChange={(event) => choose({ period: event.target.value as UsagePeriod })}
                >
                  {USAGE_PERIODS.map((period) => (
                    <option key={period} value={period}>
                      {PERIOD_WORDS[period]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {m.settingsUsageWorkLabel()}
                <select
                  data-usage-scope=""
                  value={query.scope}
                  onChange={(event) => choose({ scope: event.target.value as UsageScope })}
                >
                  {USAGE_SCOPES.map((scope) => (
                    <option key={scope} value={scope}>
                      {SCOPE_WORDS[scope]}
                    </option>
                  ))}
                </select>
              </label>
              {shown && <span className="gm-usage-muted">{periodLabel(summary)}</span>}
            </div>
            {failed && <SettingError error={m.settingsUsageReadFailed()} surface="usage" />}
            {shown ? (
              <UsageBody
                key={`${query.period}/${query.scope}`}
                summary={summary}
                unit={unit}
                sortsTasks={canSortTasks}
                costSelection={costSelection}
                onCostSelection={setCostSelection}
                taskSort={canSortTasks ? taskSort : "newest"}
                onTaskSort={canSortTasks ? setTaskSort : undefined}
                model={model}
                onModel={(id) => {
                  if (id === openModel) {
                    setOpenModel(null);
                    return;
                  }
                  opening.current = true;
                  setOpenModel(id);
                }}
                onClose={closeModel}
                closeRef={close}
                toolTask={toolTask}
                onToolTask={setToolTask}
              />
            ) : (
              !failed && (
                <p className="gm-usage-muted" style={{ marginTop: "var(--space-5)" }}>
                  {m.settingsUsageReading()}
                </p>
              )
            )}
          </details>
        </>
      )}
    </div>
  );
}

/**
 * Leaves Settings for the main window with focus on the top bar's Wrapped
 * door, when the door opened the view (docs/usage.md, "The December door").
 * The door stays mounted through Settings, so it draws with the next frame.
 */
function leaveForDoor(): void {
  useShellStore.setState({ view: "home" });
  requestAnimationFrame(() => {
    const door = document.querySelector<HTMLElement>("[data-wrapped-door]");
    if (door) focusWithRing(door);
  });
}

/** The section is above the button pressed, so the keyboard goes to it. */
function goToTools(heading: HTMLElement | null): void {
  heading?.scrollIntoView({ block: "start" });
  if (heading) focusWithRing(heading, { preventScroll: true });
}

function UsageBody({
  summary,
  unit,
  sortsTasks,
  costSelection,
  onCostSelection,
  taskSort,
  onTaskSort,
  model,
  onModel,
  onClose,
  closeRef,
  toolTask,
  onToolTask,
}: {
  summary: UsageSummary;
  unit: UsageUnit;
  sortsTasks: boolean;
  costSelection: CostSelection;
  onCostSelection: (next: CostSelection) => void;
  taskSort: UsageTaskSort;
  onTaskSort?: (next: UsageTaskSort) => void;
  model: UsageModel | undefined;
  onModel: (id: string) => void;
  onClose: () => void;
  closeRef: RefObject<HTMLButtonElement | null>;
  toolTask: ToolTask | null;
  onToolTask: (task: ToolTask | null) => void;
}) {
  const tools = useRef<HTMLHeadingElement>(null);
  const showTools = (task: ToolTask | null) => {
    onToolTask(task);
    goToTools(tools.current);
  };
  // Picked from this week's numbers above, before these were open.
  useEffect(() => {
    if (toolTask) goToTools(tools.current);
  }, [toolTask]);
  return (
    <>
      {summary.total.records === 0 ? (
        <div className="gm-usage-empty" data-usage-empty="">
          <h3>{m.settingsUsageEmptyTitle()}</h3>
          <p className="gm-usage-muted">{m.settingsUsageEmptyLead()}</p>
          <p className="gm-usage-muted">{m.settingsUsageEmptyNote()}</p>
        </div>
      ) : (
        <>
          <UsageTotal summary={summary} unit={unit} />
          <DailyUsage summary={summary} unit={unit} />
          <SpendLess summary={summary} sortsTasks={sortsTasks} onTaskTools={showTools} />
          <div className="gm-usage-columns">
            <ModelList summary={summary} unit={unit} open={model?.id ?? null} onModel={onModel} />
            <WhereItWent
              of="selection"
              where={summary.where}
              unit={unit}
              withGm={summary.query.scope === "all" || summary.query.scope === "gm"}
              legend={m.settingsUsageWhereLegend()}
            />
          </div>
          {model && <ModelDetail model={model} unit={unit} onClose={onClose} closeRef={closeRef} />}
          <ToolsAndSkills
            summary={summary}
            unit={unit}
            task={toolTask}
            onAllTasks={() => showTools(null)}
            headingRef={tools}
          />
          <GameRoundsTable />
          {(summary.query.scope === "all" || summary.query.scope === "task") && (
            <CostPerTask
              period={summary.query.period}
              unit={unit}
              selection={costSelection}
              onSelection={onCostSelection}
            />
          )}
        </>
      )}
      <Milestone finishedEver={summary.finishedEver} />
      <RecentTasks
        key={`${summary.query.period}/${summary.query.scope}`}
        query={summary.query}
        unit={unit}
        sort={taskSort}
        onSort={onTaskSort}
        onTools={summary.total.records > 0 ? showTools : undefined}
      />
    </>
  );
}

/** The period's total over its daily chart, with the period's two counts at the line's end. */
function UsageTotal({ summary, unit }: { summary: UsageSummary; unit: UsageUnit }) {
  const [total, finished, models] = readouts(summary, unit);
  const reread = rereadLine(summary);
  return (
    <>
      <div className="gm-usage-total">
        <span className="gm-usage-total-value gm-usage-mono" data-usage-readout="usage">
          {total?.value}
        </span>
        <span className="gm-usage-muted">
          <span style={{ color: "var(--fg-2)" }}>{total?.label}</span>
          <br />
          {total?.note}
        </span>
        <span className="gm-usage-muted gm-usage-total-counts">
          {finished && <Count readout={finished} data="finished" />}
          <br />
          {models && <Count readout={models} data="models" />}
        </span>
      </div>
      {reread && (
        <p className="gm-usage-muted" style={{ margin: "0 0 var(--space-5)" }} data-usage-reread="">
          {reread}
        </p>
      )}
    </>
  );
}

function Count({ readout, data }: { readout: { label: string; value: string }; data: string }) {
  return (
    <span data-usage-readout={data}>
      {m.settingsUsageCount({ label: readout.label, value: readout.value })}
    </span>
  );
}

function DailyUsage({ summary, unit }: { summary: UsageSummary; unit: UsageUnit }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const values = summary.days.map((day) => usageValue(day.amount, unit) ?? 0);
  const max = Math.max(...values, 0);
  const partial = unit === "usd" && summary.total.priced < summary.total.records;
  const hoveredDay = hovered === null ? undefined : summary.days[hovered];
  const first = summary.days[0];
  return (
    <section aria-label={m.settingsUsageDailyHeading()} data-usage-daily="">
      <div
        className="gm-usage-chart"
        role="img"
        aria-label={
          unit === "tokens" ? m.settingsUsageDailyChartTokens() : m.settingsUsageDailyChartUsd()
        }
        onMouseLeave={() => setHovered(null)}
      >
        {summary.days.map((day, index) => {
          const value = values[index] ?? 0;
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: the pointer's rest names a day; the Daily values table is the keyboard's way to every value.
            <span
              key={day.date}
              className="gm-usage-day"
              data-today={index === summary.days.length - 1 ? "" : undefined}
              onMouseEnter={() => setHovered(index)}
            >
              <span
                data-active={value > 0 ? "" : undefined}
                style={{ height: max > 0 ? `${(value / max) * 100}%` : 0 }}
              />
            </span>
          );
        })}
      </div>
      <div className="gm-usage-chart-foot">
        <span>{first ? shortDate(first.date) : ""}</span>
        <span>{m.settingsUsageTodaySoFar()}</span>
      </div>
      <p className="gm-usage-legend">
        {hoveredDay
          ? m.settingsUsageDayValue({
              date: shortDate(hoveredDay.date),
              value: formatDay(hoveredDay, unit),
            })
          : partial
            ? m.settingsUsageBarsPriced()
            : m.settingsUsageOpenModel()}
      </p>
      <details data-usage-daily-values="">
        <summary>{m.settingsUsageDailyValues()}</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">{m.settingsUsageLocalDate()}</th>
              <th scope="col">{unitHeading(unit)}</th>
            </tr>
          </thead>
          <tbody>
            {summary.days.map((day) => (
              <tr key={day.date}>
                <td>{day.date}</td>
                <td>{formatDay(day, unit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export function ModelList({
  summary,
  unit,
  open,
  onModel,
}: {
  summary: UsageSummary;
  unit: UsageUnit;
  open: string | null;
  onModel: (id: string) => void;
}) {
  const models = sortedModels(summary.models, unit);
  const max = Math.max(...models.map((model) => usageValue(model.amount, unit) ?? 0), 0);
  return (
    <section className="gm-usage-section" data-usage-models="">
      <div className="gm-usage-section-head">
        <h3>{unit === "usd" ? m.settingsUsageModelsUsd() : m.settingsUsageModelsTokens()}</h3>
      </div>
      {models.map((model) => {
        const value = usageValue(model.amount, unit);
        return (
          <div key={model.id} className="gm-usage-row">
            <div style={{ minWidth: 0 }}>
              <button
                type="button"
                className="gm-usage-model"
                data-usage-model={model.id}
                aria-expanded={open === model.id}
                aria-controls={open === model.id ? "gm-usage-model-detail" : undefined}
                onClick={() => onModel(model.id)}
              >
                {modelName(model)}
              </button>
              <span className="gm-usage-muted">{modelLine(model, unit)}</span>
            </div>
            <span className="gm-usage-mono">{formatUsage(value, unit)}</span>
            <span className="gm-usage-track" aria-hidden="true">
              <span style={{ width: max > 0 && value ? `${(value / max) * 100}%` : 0 }} />
            </span>
          </div>
        );
      })}
    </section>
  );
}

function WhereItWent({
  of,
  where,
  unit,
  withGm,
  legend,
  heading,
}: {
  /** Whose usage: the whole selection, or one model's. */
  of: "selection" | "model";
  where: UsageWhere;
  unit: UsageUnit;
  withGm: boolean;
  legend?: string;
  heading?: string;
}) {
  const rows = whereRows(where, unit, withGm);
  return (
    <section className="gm-usage-section" data-usage-where={of}>
      <div className="gm-usage-section-head">
        <h3>{heading ?? m.settingsUsageWhereHeading()}</h3>
      </div>
      {rows.gm && (
        <div className="gm-usage-row" data-usage-place="gm">
          <div style={{ minWidth: 0 }}>
            <span className="gm-usage-row-name">{m.settingsUsageWhereGm()}</span>
            <span className="gm-usage-muted">{m.settingsUsageWhereGmNote()}</span>
          </div>
          <span className="gm-usage-mono">{formatRecorded(rows.gm, unit)}</span>
        </div>
      )}
      {rows.projects.map((project) => (
        <section
          key={project.key}
          className="gm-usage-project"
          data-usage-project={project.key}
          aria-label={project.name}
        >
          <div className="gm-usage-project-head">
            <h4>{project.name}</h4>
            <span className="gm-usage-subtotal">
              <span className="gm-usage-mono" data-usage-subtotal="">
                {formatRecorded(project.amount, unit)}
              </span>
              <span className="gm-usage-subtotal-label">{m.settingsUsageSubtotal()}</span>
            </span>
          </div>
          {project.kinds.map((kind) => (
            <div key={kind.key} className="gm-usage-row gm-usage-kind" data-usage-kind={kind.key}>
              <span className="gm-usage-row-name">{kind.name}</span>
              <span className="gm-usage-mono">{formatRecorded(kind.amount, unit)}</span>
            </div>
          ))}
        </section>
      ))}
      {rows.other && (
        <div className="gm-usage-row gm-usage-other" data-usage-place="other">
          <div style={{ minWidth: 0 }}>
            <span className="gm-usage-row-name">{m.settingsUsageWhereOther()}</span>
            <span className="gm-usage-muted">{m.settingsUsageWhereOtherNote()}</span>
          </div>
          <span className="gm-usage-mono">{formatRecorded(rows.other, unit)}</span>
        </div>
      )}
      {legend && <p className="gm-usage-legend">{legend}</p>}
    </section>
  );
}

/**
 * Where usage is also reported, or, while the collector of the person's own
 * setup or of the organization's managed setup keeps refusing, that the
 * studio's usage is not reaching it and why. A setup the organization's
 * managed Claude Code settings name also says the app keeps the reports
 * until the collector takes them (docs/usage-report.md, "Kept until the
 * collector takes it"); a setup in the person's own settings keeps nothing.
 */
export function ReportingLine({ reporting }: { reporting: UsageReporting }) {
  const { refusal, host, claudeOnly, managed } = reporting;
  if (refusal)
    return (
      <p
        className="gm-usage-muted"
        data-usage-reporting=""
        data-tone="warn"
        {...(managed ? { "data-usage-reporting-managed": "" } : {})}
      >
        {managed
          ? refusal.reason === "unreachable"
            ? m.settingsUsageReportingManagedUnreachable({ host: refusal.host })
            : refusal.reason === "secure-connection"
              ? m.settingsUsageReportingManagedSecure({ host: refusal.host })
              : m.settingsUsageReportingManagedRefused({ host: refusal.host })
          : refusal.reason === "unreachable"
            ? m.settingsUsageReportingUnreachable({ host: refusal.host })
            : refusal.reason === "secure-connection"
              ? m.settingsUsageReportingSecure({ host: refusal.host })
              : m.settingsUsageReportingRefused({ host: refusal.host })}
      </p>
    );
  if (!host) return null;
  return (
    <p className="gm-usage-muted" data-usage-reporting="">
      {claudeOnly ? m.settingsUsageReportsClaudeTo({ host }) : m.settingsUsageReportsTo({ host })}
    </p>
  );
}

/**
 * Where the person's own reporting connection sends the studio's usage, or,
 * while its last send did not get through, that usage is not reaching it
 * and why.
 */
export function ConnectionLine({ reporting }: { reporting: UsageReporting }) {
  const { connection: host, connectionRefusal: refusal } = reporting;
  // The usage goes from the GM's computer, so another computer's window names it.
  const here = useHereAs();
  if (!host) return null;
  return (
    <p
      className="gm-usage-muted"
      data-usage-reporting-connection=""
      {...(refusal ? { "data-tone": "warn" } : {})}
    >
      {refusal === "unreachable"
        ? m.settingsUsageConnectionLineUnreachable({ host })
        : refusal === "secure-connection"
          ? here(m.settingsUsageConnectionLineSecure({ host }))
          : refusal === "refused"
            ? m.settingsUsageConnectionLineRefused({ host })
            : m.settingsUsageReportsConnectionTo({ host })}
    </p>
  );
}

const CATEGORIES = ["input", "output", "cacheRead", "cacheWrite"] as const;

function categoryLabel(category: (typeof CATEGORIES)[number]): string {
  switch (category) {
    case "input":
      return m.settingsUsageFigureInput();
    case "output":
      return m.settingsUsageFigureOutput();
    case "cacheRead":
      return m.settingsUsageFigureCacheRead();
    case "cacheWrite":
      return m.settingsUsageFigureCacheWrite();
  }
}

function ModelDetail({
  model,
  unit,
  onClose,
  closeRef,
}: {
  model: UsageModel;
  unit: UsageUnit;
  onClose: () => void;
  closeRef: RefObject<HTMLButtonElement | null>;
}) {
  return (
    <section
      id="gm-usage-model-detail"
      className="gm-usage-detail"
      data-usage-detail={model.id}
      aria-label={m.settingsUsageModelDetails({ model: modelName(model) })}
    >
      <div className="gm-usage-head">
        <div style={{ minWidth: 0 }}>
          <h3
            style={{
              margin: 0,
              fontSize: "var(--text-base)",
              fontWeight: 500,
              color: "var(--fg-1)",
            }}
          >
            {modelName(model)}
          </h3>
          <span className="gm-usage-muted">
            {unit === "tokens"
              ? m.settingsUsageModelBreakdownTokens({ line: modelLine(model) })
              : m.settingsUsageModelBreakdownUsd({ line: modelLine(model) })}
          </span>
        </div>
        <Button ref={closeRef} variant="secondary" size="sm" onClick={onClose}>
          {m.settingsUsageCloseDetails()}
        </Button>
      </div>
      <div className="gm-usage-detail-grid">
        {CATEGORIES.map((category) => (
          <div key={category} className="gm-usage-muted" data-usage-category={category}>
            {categoryLabel(category)}
            <strong data-usage-value={usageCategoryValue(model.amount, category, unit) ?? ""}>
              {formatUsage(usageCategoryValue(model.amount, category, unit), unit)}
            </strong>
            {unit === "tokens" && (
              <span
                className="gm-usage-mono"
                data-usage-token-coverage={category}
                data-usage-reported={model.amount.tokenReported?.[category] ?? ""}
                data-usage-records={model.amount.records}
              >
                {tokenCategoryCoverage(model.amount, category)}
              </span>
            )}
          </div>
        ))}
      </div>
      {provenance(model, unit).map((line) => (
        <p key={line} className="gm-usage-muted">
          {line}
        </p>
      ))}
      <WhereItWent
        of="model"
        where={model.where}
        unit={unit}
        withGm={false}
        heading={m.settingsUsageItsWork()}
      />
    </section>
  );
}

function Milestone({ finishedEver }: { finishedEver: number }) {
  const words = milestoneWords(finishedEver);
  return (
    <div className="gm-usage-milestone" data-usage-milestone={finishedEver}>
      <svg viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
        <circle cx="20" cy="20" r="15" style={{ fill: "none", stroke: "var(--line-2)" }} />
        {finishedEver > 0 && (
          <path
            d="M13 20l5 5 10-11"
            style={{ fill: "none", stroke: "var(--fg-2)", strokeWidth: 1.5 }}
          />
        )}
      </svg>
      <div>
        <p style={{ fontSize: "var(--text-sm)", color: "var(--fg-1)" }}>{words.title}</p>
        <p className="gm-usage-muted">{words.note}</p>
      </div>
    </div>
  );
}

/**
 * Recent tasks: order all matching tasks before taking the first ten, then
 * add ten on each See more and focus the first added row. Period, work and
 * sort restart the page; the unit keeps it as it is.
 */
function RecentTasks({
  query,
  unit,
  sort,
  onSort,
  onTools,
}: {
  query: UsageQuery;
  unit: UsageUnit;
  sort: UsageTaskSort;
  onSort?: (next: UsageTaskSort) => void;
  onTools?: (task: ToolTask) => void;
}) {
  const [limit, setLimit] = useState(USAGE_TASK_PAGE);
  const [attempt, setAttempt] = useState(0);
  const [value, setValue] = useState<UsageTasks | null>(null);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  // The first row a See more asked for, focused once it arrives.
  const focusFrom = useRef<number | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt is the retry
  useEffect(() => {
    setFailed(false);
    return appReadExecutor().subscribe(
      "usage.tasks",
      {
        period: query.period,
        scope: query.scope,
        limit,
        ...(sort === "highest-cost" ? { sort } : {}),
      },
      {
        onValue: (next) => {
          setValue(next as UsageTasks);
          setFailed(false);
        },
        onError: () => setFailed(true),
      },
    );
  }, [query.period, query.scope, limit, sort, attempt]);

  useEffect(() => {
    const from = focusFrom.current;
    if (from === null || !value || value.tasks.length <= from) return;
    focusFrom.current = null;
    list.current?.querySelectorAll<HTMLElement>("[data-usage-task]")[from]?.focus({
      preventScroll: true,
    });
  }, [value]);

  return (
    <RecentTasksView
      value={value}
      failed={failed}
      unit={unit}
      sort={sort}
      onSort={
        onSort &&
        ((next) => {
          focusFrom.current = null;
          setLimit(USAGE_TASK_PAGE);
          setValue(null);
          onSort(next);
        })
      }
      onTools={onTools}
      listRef={list}
      onMore={() => {
        const shown = value?.tasks.length ?? 0;
        focusFrom.current = shown;
        setLimit(Math.min(shown + USAGE_TASK_PAGE, USAGE_TASKS_MAX));
      }}
      onRetry={() => setAttempt((count) => count + 1)}
    />
  );
}

export type RecentTasksViewProps = {
  /** The last list read, kept while a longer one is read or fails. */
  value: UsageTasks | null;
  failed: boolean;
  unit: UsageUnit;
  sort?: UsageTaskSort;
  onSort?: (next: UsageTaskSort) => void;
  /** Shows a task's tools and skills. */
  onTools?: (task: ToolTask) => void;
  listRef?: RefObject<HTMLOListElement | null>;
  onMore: () => void;
  onRetry: () => void;
};

export function RecentTasksView({
  value,
  failed,
  unit,
  sort = "newest",
  onSort,
  onTools,
  listRef,
  onMore,
  onRetry,
}: RecentTasksViewProps) {
  const tasks = value?.tasks ?? [];
  const more = value !== null && tasks.length < value.matching && tasks.length < USAGE_TASKS_MAX;
  return (
    <section className="gm-usage-section gm-usage-recent" data-usage-recent="">
      <div className="gm-usage-section-head">
        <h3>{m.settingsUsageRecentHeading()}</h3>
        {onSort && (
          <label className="gm-usage-task-sort">
            {m.settingsUsageSortLabel()}
            <select
              data-usage-sort=""
              value={sort}
              onChange={(event) => onSort(event.target.value as UsageTaskSort)}
            >
              <option value="newest">{m.settingsUsageSortNewest()}</option>
              <option value="highest-cost">{m.settingsUsageSortHighestCost()}</option>
            </select>
          </label>
        )}
        <span className="gm-usage-muted">{unitHeading(unit)}</span>
      </div>
      <p className="gm-usage-muted gm-usage-recent-lead">{m.settingsUsageRecentLead()}</p>
      <p className="gm-usage-legend gm-usage-recent-lead">
        {unit === "tokens" ? m.settingsUsageRecentTokensLegend() : m.settingsUsageRecentUsdLegend()}
      </p>
      {value === null ? (
        failed ? (
          <TasksRetry words={m.settingsUsageRecentFailed()} onRetry={onRetry} />
        ) : (
          <p className="gm-usage-muted">{m.settingsUsageRecentReading()}</p>
        )
      ) : tasks.length === 0 ? (
        <p className="gm-usage-muted gm-usage-tasks-empty" data-usage-tasks-empty="">
          {m.settingsUsageRecentEmpty()}
        </p>
      ) : (
        <>
          <div className="gm-usage-task gm-usage-task-head" aria-hidden="true">
            <span>{m.settingsUsageTaskColumn()}</span>
            {taskFigureLabels().map(([figure, label]) => (
              <span key={figure}>{label}</span>
            ))}
          </div>
          <ol ref={listRef} className="gm-usage-tasks" aria-label={m.settingsUsageRecentList()}>
            {tasks.map((each) => {
              const note = taskNote(each, unit);
              return (
                <li
                  key={each.task.key}
                  className="gm-usage-task"
                  data-usage-task={each.task.key}
                  tabIndex={-1}
                >
                  <div className="gm-usage-task-name">
                    <span className="gm-usage-row-name">{each.task.title}</span>
                    <span className="gm-usage-muted">
                      {each.task.project ? `${each.task.project} · ` : ""}
                      <span className="gm-usage-mono">
                        <KeyedText text={each.task.key} look="quiet" />
                      </span>
                    </span>
                    <span className="gm-usage-muted">{createdWords(each.createdAt)}</span>
                    {onTools && (
                      <button
                        type="button"
                        className="gm-usage-model gm-usage-task-tools"
                        data-usage-task-tools=""
                        aria-label={m.settingsUsageTaskToolsLabel({ task: each.task.title })}
                        onClick={() => onTools({ key: each.task.key, title: each.task.title })}
                      >
                        {m.settingsUsageToolsHeading()}
                      </button>
                    )}
                  </div>
                  <dl className="gm-usage-figures">
                    {taskFigures(each, unit).map((figure) => (
                      <div key={figure.figure} data-usage-figure={figure.figure}>
                        <dt>{figure.label}</dt>
                        <dd className="gm-usage-mono">{figure.value}</dd>
                        {figure.coverage && (
                          <dd className="gm-usage-coverage">{figure.coverage}</dd>
                        )}
                      </div>
                    ))}
                  </dl>
                  {note && <p className="gm-usage-task-note">{note}</p>}
                </li>
              );
            })}
          </ol>
          {failed && <TasksRetry words={m.settingsUsageMoreFailed()} onRetry={onRetry} />}
          <div className="gm-usage-tasks-foot" data-usage-tasks-foot="">
            <span className="gm-usage-muted" data-usage-task-count="" aria-live="polite">
              {taskCount(tasks.length, value.matching)}
            </span>
            {more && (
              <Button variant="secondary" size="sm" onClick={onMore}>
                {m.settingsUsageSeeMore()}
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function TasksRetry({ words, onRetry }: { words: string; onRetry: () => void }) {
  return (
    <p className="gm-usage-muted gm-usage-tasks-retry" data-usage-tasks-retry="">
      {words}{" "}
      <Button variant="secondary" size="sm" onClick={onRetry}>
        {m.settingsUsageTryAgain()}
      </Button>
    </p>
  );
}
