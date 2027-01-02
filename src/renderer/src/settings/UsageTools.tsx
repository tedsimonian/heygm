import * as m from "@shared/i18n/messages.generated";
import {
  USAGE_TASK_PAGE,
  type UsageQuery,
  type UsageSummary,
  type UsageTask,
  type UsageTasks,
  type UsageTool,
  type UsageTools,
  type UsageToolsQuery,
  type UsageUnit,
} from "@shared/usage";
import { type UsageAdvice, usageAdvice } from "@shared/usageAdvice";
import { type Ref, useEffect, useState } from "react";
import { mainMessageRefusal } from "../app/composer";
import { openCostLimit, openStudioModels } from "../app/shellCommands";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { appReadExecutor } from "../plugins/reads/appExecutor";
import {
  type AdviceAction,
  adviceWords,
  percent,
  sortedTools,
  toolCalls,
  toolRows,
  toolValue,
} from "./usageToolWords";
import { formatUsage, shortDate } from "./usageWords";

/** The rows a list shows before See more. */
const SHOWN = 8;

/** One task's tools: the task whose Tools and skills button was pressed. */
export type ToolTask = { key: string; title: string };

type ToolsRead = { value: UsageTools | null; failed: boolean; retry: () => void };

/** `usage.tools` for one selection, kept fresh while it is on screen; null until it answers for it. */
export function useUsageTools({ period, scope, project, task }: UsageToolsQuery): ToolsRead {
  const [value, setValue] = useState<UsageTools | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt is the retry
  useEffect(() => {
    setValue(null);
    setFailed(false);
    return appReadExecutor().subscribe(
      "usage.tools",
      { period, scope, ...(project ? { project } : {}), ...(task ? { task } : {}) },
      {
        onValue: (next) => {
          setValue(next as UsageTools);
          setFailed(false);
        },
        onError: () => setFailed(true),
      },
    );
  }, [period, scope, project, task, attempt]);
  return { value, failed, retry: () => setAttempt((count) => count + 1) };
}

/**
 * Settings → Usage's Tools and skills (docs/usage.md): about how much each
 * tool call and opened skill put in the conversations, for the tab's period
 * and work, one project, or one task picked from Recent tasks.
 */
export function ToolsAndSkills({
  summary,
  unit,
  task,
  onAllTasks,
  headingRef,
}: {
  summary: UsageSummary;
  unit: UsageUnit;
  task: ToolTask | null;
  onAllTasks: () => void;
  headingRef: Ref<HTMLHeadingElement>;
}) {
  const [project, setProject] = useState("");
  const projects = summary.where.projects.flatMap((each) => (each.project ? [each.project] : []));
  // A project that left the selection filters nothing.
  const picked = !task && projects.some((each) => each.id === project) ? project : "";
  const read = useUsageTools({
    ...summary.query,
    ...(picked ? { project: picked } : {}),
    ...(task ? { task: task.key } : {}),
  });
  return (
    <section className="gm-usage-section" data-usage-tools="">
      <div className="gm-usage-section-head">
        <h3 ref={headingRef} tabIndex={-1} className="gm-usage-tools-heading">
          {m.settingsUsageToolsHeading()}
        </h3>
        {task ? (
          <span className="gm-usage-tools-task">
            <span className="gm-usage-row-name" data-usage-tools-task={task.key}>
              {m.settingsUsageToolsTask({ task: task.title })}
            </span>
            <Button variant="secondary" size="sm" data-usage-tools-all="" onClick={onAllTasks}>
              {m.settingsUsageToolsAllTasks()}
            </Button>
          </span>
        ) : (
          projects.length > 0 && (
            <label className="gm-usage-task-sort">
              {m.settingsUsageToolsProject()}
              <select
                data-usage-tools-project=""
                value={picked}
                onChange={(event) => setProject(event.target.value)}
              >
                <option value="">{m.settingsUsageCostAllProjects()}</option>
                {projects.map((each) => (
                  <option key={each.id} value={each.id}>
                    {each.name}
                  </option>
                ))}
              </select>
            </label>
          )
        )}
      </div>
      <p className="gm-usage-muted" style={{ margin: 0 }}>
        {m.settingsUsageToolsLead()}
      </p>
      <ToolsBody
        key={`${picked}/${task?.key ?? ""}`}
        value={read.value}
        failed={read.failed}
        unit={unit}
        onRetry={read.retry}
      />
    </section>
  );
}

export function ToolsBody({
  value,
  failed,
  unit,
  onRetry,
}: {
  value: UsageTools | null;
  failed: boolean;
  unit: UsageUnit;
  onRetry: () => void;
}) {
  if (!value)
    return failed ? (
      <p className="gm-usage-muted gm-usage-tasks-retry" data-usage-tools-retry="">
        {m.settingsUsageToolsFailed()}{" "}
        <Button variant="secondary" size="sm" onClick={onRetry}>
          {m.settingsUsageTryAgain()}
        </Button>
      </p>
    ) : (
      <p className="gm-usage-muted">{m.settingsUsageReading()}</p>
    );
  if (value.calls === 0)
    return (
      <p className="gm-usage-muted" data-usage-tools-empty="">
        {value.since === null ? m.settingsUsageToolsNoneYet() : m.settingsUsageToolsNone()}
      </p>
    );
  return (
    <>
      <div className="gm-usage-columns">
        <ToolList of="tools" rows={toolRows(value.tools, unit)} unit={unit} />
        <ToolList of="skills" rows={sortedTools(value.skills, unit)} unit={unit} />
      </div>
      {value.since !== null && (
        <p className="gm-usage-legend">
          {m.settingsUsageToolsSince({ date: shortDate(value.since) })}
        </p>
      )}
    </>
  );
}

function ToolList({
  of,
  rows,
  unit,
}: {
  of: "tools" | "skills";
  rows: readonly UsageTool[];
  unit: UsageUnit;
}) {
  const [all, setAll] = useState(false);
  const max = Math.max(...rows.map((row) => toolValue(row, unit) ?? 0), 0);
  return (
    <div className="gm-usage-tools-list" data-usage-tools-list={of}>
      <h4>{of === "tools" ? m.settingsUsageToolsList() : m.settingsUsageSkillsList()}</h4>
      {rows.length === 0 && <p className="gm-usage-muted">{m.settingsUsageSkillsNone()}</p>}
      {(all ? rows : rows.slice(0, SHOWN)).map((row) => {
        const value = toolValue(row, unit);
        return (
          <div key={row.name} className="gm-usage-row" data-usage-tool={row.name}>
            <div style={{ minWidth: 0 }}>
              <span className="gm-usage-row-name">{row.name}</span>
              <span className="gm-usage-muted">{toolCalls(row)}</span>
            </div>
            <span className="gm-usage-mono">{formatUsage(value, unit)}</span>
            <span className="gm-usage-track" aria-hidden="true">
              <span style={{ width: max > 0 && value ? `${(value / max) * 100}%` : 0 }} />
            </span>
          </div>
        );
      })}
      {rows.length > SHOWN && (
        <Button variant="secondary" size="sm" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? m.settingsUsageSeeLess() : m.settingsUsageSeeMore()}
        </Button>
      )}
    </div>
  );
}

/**
 * Settings → Usage's Ways to spend less (docs/usage.md): what stands out in
 * the numbers already read, each with the button that acts on it. Closed
 * rules decide, never a model, so looking costs nothing.
 */
export function SpendLess({
  summary,
  sortsTasks,
  onTaskTools,
}: {
  summary: UsageSummary;
  /** Whether the home sorts tasks by cost; one from an older build names no dearest task. */
  sortsTasks: boolean;
  onTaskTools: (task: ToolTask) => void;
}) {
  const { value: tools } = useUsageTools(summary.query);
  const dearest = useDearestTask(summary.query, sortsTasks);
  const { canAsk, act } = useAdvice(onTaskTools);
  return (
    <AdviceList advice={usageAdvice(summary, tools, dearest)} canAsk={canAsk} onAction={act} />
  );
}

/** What a button beside a way to spend less does, and whether the message box can take words now. */
export function useAdvice(onTaskTools: (task: ToolTask) => void) {
  const canAsk = useShellStore((s) => mainMessageRefusal(s) === null);
  const act = (advice: UsageAdvice, action: AdviceAction, draft?: string) => {
    if (action === "models") openStudioModels();
    else if (action === "cost-limit") openCostLimit();
    else if (action === "tools" && advice.kind === "task") onTaskTools(advice.task);
    else if (action === "ask" && draft) {
      const shell = useShellStore.getState();
      shell.focusMainMessage();
      shell.beginDraft(draft);
    }
  };
  return { canAsk, act };
}

/** One way to spend less: what stands out, what to do about it, and its buttons. */
export function Way({
  advice,
  canAsk,
  onAction,
}: {
  advice: UsageAdvice;
  canAsk: boolean;
  onAction: (advice: UsageAdvice, action: AdviceAction, draft?: string) => void;
}) {
  const words = adviceWords(advice);
  return (
    <>
      <div style={{ minWidth: 0 }}>
        <span className="gm-usage-row-name">{words.title}</span>
        <span className="gm-usage-muted">{words.note}</span>
      </div>
      <span className="gm-usage-advice-actions">
        {words.actions.map(({ action, label }) => (
          <Button
            key={action}
            variant="secondary"
            size="sm"
            data-usage-advice-action={action}
            disabled={action === "ask" && !canAsk}
            onClick={() => onAction(advice, action, words.draft)}
          >
            {label}
          </Button>
        ))}
      </span>
    </>
  );
}

export function AdviceList({
  advice,
  canAsk,
  onAction,
}: {
  advice: readonly UsageAdvice[];
  /** Whether the message box can take words now. */
  canAsk: boolean;
  onAction: (advice: UsageAdvice, action: AdviceAction, draft?: string) => void;
}) {
  return (
    <section className="gm-usage-section" data-usage-advice="">
      <div className="gm-usage-section-head">
        <h3>{m.settingsUsageAdviceHeading()}</h3>
      </div>
      {advice.length === 0 ? (
        <p className="gm-usage-muted" style={{ margin: 0 }} data-usage-advice-empty="">
          {m.settingsUsageAdviceNone()}
        </p>
      ) : (
        <>
          <ul className="gm-usage-advice">
            {advice.map((each) => (
              <li key={each.kind} data-usage-advice-kind={each.kind}>
                <span className="gm-usage-advice-share gm-usage-mono">
                  {m.settingsUsageAdviceShare({ percent: percent(each.share) })}
                </span>
                <Way advice={each} canAsk={canAsk} onAction={onAction} />
              </li>
            ))}
          </ul>
          <p className="gm-usage-legend">{m.settingsUsageAdviceLegend()}</p>
        </>
      )}
    </section>
  );
}

/** The selection's most expensive task. */
function useDearestTask({ period, scope }: UsageQuery, sortsTasks: boolean): UsageTask | null {
  const [task, setTask] = useState<UsageTask | null>(null);
  useEffect(() => {
    setTask(null);
    if (!sortsTasks) return;
    return appReadExecutor().subscribe(
      "usage.tasks",
      { period, scope, limit: USAGE_TASK_PAGE, sort: "highest-cost" },
      {
        onValue: (value) => setTask((value as UsageTasks).tasks[0] ?? null),
        onError: () => setTask(null),
      },
    );
  }, [period, scope, sortsTasks]);
  return task;
}
