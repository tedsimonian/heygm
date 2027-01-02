import * as m from "@shared/i18n/messages.generated";
import type { StudioLabels } from "@shared/preferences";
import { type TaskFacts, taskFactsOf } from "@shared/taskFacts";
import type { ProjectView, TaskBoard, TaskDetail, TaskView } from "@shared/tasks";
import { taskShortTitle } from "@shared/taskTitle";
import { useEffect, useMemo, useState } from "react";
import { useModelNames } from "../../app/useModelNames";
import { appReadExecutor } from "../../plugins/reads/appExecutor";
import { projectFact } from "./projectFact";

/**
 * What a helper's summary projects (`taskFactsOf`): its board row, and the
 * one model-name lookup the stage's names and the task record read too.
 */
export type StudioFacts = { task: TaskView; modelName: (model: string) => string };

/** The board's project list, read again whenever the board changes. */
export function useBoardProjects(): readonly ProjectView[] {
  const [projects, setProjects] = useState<readonly ProjectView[]>([]);
  useEffect(
    () =>
      appReadExecutor().subscribe(
        "tasks.board",
        { closed: false },
        {
          onValue: (value) => setProjects((value as TaskBoard).projects),
          onError: () => {},
        },
      ),
    [],
  );
  return projects;
}

/**
 * The project name a Tasks row would show for this id: the board's own
 * project list, and an empty string when that list has no such project.
 */
export function useProjectName(projectId: string | undefined): string {
  const projects = useBoardProjects();
  if (!projectId) return "";
  return projects.find((project) => project.id === projectId)?.name ?? "";
}

export function useProjectFact(
  projectId: string | undefined,
  repository: string | undefined,
): string {
  const projects = useBoardProjects();
  return projectFact(
    projectId ? projects.find((project) => project.id === projectId) : undefined,
    repository,
  );
}

const NO_ROWS: readonly TaskView[] = [];

/** The rows of the same sequenced board the Tasks panel paints. */
export function useBoardTasks(): readonly TaskView[] {
  return useBoardRows() ?? NO_ROWS;
}

/** The board's open rows, or null until the board is first read. */
export function useBoardRows(): readonly TaskView[] | null {
  const [tasks, setTasks] = useState<readonly TaskView[] | null>(null);
  useEffect(
    () =>
      appReadExecutor().subscribe(
        "tasks.board",
        { closed: false },
        {
          onValue: (value) => setTasks((value as TaskBoard).tasks),
          onError: () => {},
        },
      ),
    [],
  );
  return tasks;
}

/** Labels and facts follow the same sequenced board as Tasks, including reroutes,
 * and the one model-name lookup (`useModelNames`), including by-name models.
 * Off shows no labels, so it has none.
 */
export function useStudioBoard(labels: StudioLabels): {
  names: Readonly<Record<string, string>> | undefined;
  facts: Readonly<Record<string, StudioFacts>>;
} {
  const tasks = useBoardTasks();
  const modelName = useModelNames();
  return useMemo(
    () => ({
      names: labels === "off" ? undefined : studioLabelNames(tasks, labels, modelName),
      facts: studioFacts(tasks, modelName),
    }),
    [tasks, labels, modelName],
  );
}

function inOrbit(task: Pick<TaskView, "kind" | "status">): boolean {
  return task.kind === "work" && task.status === "active";
}

/**
 * Each helper's label for a choice other than Off: its model, or its task's
 * key or short title (`taskShortTitle`), which a task has from its arrival.
 * A reviewer's short title names its builder's, since the host titles a review
 * itself from `Review: ` and the builder's title, whose first three words say
 * little; with its builder off the board it keeps its own.
 */
export function studioLabelNames(
  tasks: readonly Pick<
    TaskView,
    "id" | "kind" | "status" | "model" | "key" | "title" | "shortTitle" | "reviewOf"
  >[],
  labels: Exclude<StudioLabels, "off">,
  modelName: (model: string) => string,
): Readonly<Record<string, string>> {
  if (labels === "model") return studioModelNames(tasks, modelName);
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const shortTitle = (task: (typeof tasks)[number]) => {
    const builder = task.reviewOf ? byId.get(task.reviewOf) : undefined;
    return builder ? m.studioLabelReview({ name: taskShortTitle(builder) }) : taskShortTitle(task);
  };
  return Object.fromEntries(
    tasks.flatMap((task) =>
      inOrbit(task) ? [[task.id, labels === "key" ? task.key : shortTitle(task)]] : [],
    ),
  );
}

/** A reroute or late catalog changes only the display projection. Before
 * assignment a helper has no entry, so its label stays empty. */
export function studioModelNames(
  tasks: readonly Pick<TaskView, "id" | "kind" | "status" | "model">[],
  modelName: (model: string) => string,
): Readonly<Record<string, string>> {
  return Object.fromEntries(
    tasks.flatMap((task) =>
      inOrbit(task) && task.model ? [[task.id, modelName(task.model)]] : [],
    ),
  );
}

/**
 * One entry per mark the stage paints: each helper out, and each
 * program with every one of its parts, since its root and a part's own node
 * are pointed at and summarised as a helper is (./marks.ts).
 */
export function studioFacts(
  tasks: readonly TaskView[],
  modelName: (model: string) => string,
): Readonly<Record<string, StudioFacts>> {
  const programs = new Set(tasks.filter((task) => task.program).map((task) => task.id));
  const painted = (task: TaskView) =>
    inOrbit(task) ||
    programs.has(task.id) ||
    (task.parentId !== null && programs.has(task.parentId));
  return Object.fromEntries(
    tasks.flatMap((task) => (painted(task) ? [[task.id, { task, modelName }]] : [])),
  );
}

/**
 * The summary's facts while someone is looking at that helper: the board
 * row's at once, then the task record's own read (`tasks.detail`), live -
 * the same projection, from the same read, as the task record card. Now is
 * held open (undefined) until the read answers, and null when the record has
 * no row or cannot be read.
 */
export function useStudioRecord(taskId: string, facts: StudioFacts): TaskFacts {
  const [read, setRead] = useState<{ id: string; detail: TaskDetail | null }>();
  useEffect(
    () =>
      appReadExecutor().subscribe(
        "tasks.detail",
        { id: taskId },
        {
          onValue: (value) => setRead({ id: taskId, detail: value as TaskDetail }),
          onError: () => setRead({ id: taskId, detail: null }),
        },
      ),
    [taskId],
  );
  const answered = read?.id === taskId ? read : undefined;
  return taskFactsOf(
    answered ? (answered.detail ?? { ...facts.task, activityLog: [] }) : facts.task,
    facts.modelName,
  );
}
