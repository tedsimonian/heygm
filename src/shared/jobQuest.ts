import { wordSaid } from "./i18n/said";
import type { TaskPlanItem } from "./taskPlan";
import { taskStatusOf } from "./taskPresentation";
import type { TaskActivityLine, TaskDetail, TaskEventKind } from "./tasks";

export type QuestStep = {
  /** A step the helper named, or one of the three every job without a plan has. */
  label: string | "start" | "work" | "look";
  named: boolean;
  state: TaskPlanItem["state"];
  /** What happened in it, newest first. */
  story: TaskActivityLine[];
};

/**
 * What a person follows a job by: what the helper said and showed, and what
 * was asked and answered. The app's own steps, such as which computer took
 * the job or which button a card was closed with, stand in Advanced
 * information.
 */
const TOLD: ReadonlySet<TaskEventKind> = new Set([
  "ask",
  "answered",
  "progress",
  "report",
  "failed",
  "landed",
  "merged",
  "note",
  "interrupted",
  "decided",
  "review",
  "replied",
]);
/** These stand in the app's own words, and still tell the person something. */
const APP_TELLS: ReadonlySet<TaskEventKind> = new Set([
  "landed",
  "merged",
  "failed",
  "interrupted",
]);
const told = (line: TaskActivityLine) =>
  TOLD.has(line.kind) && (APP_TELLS.has(line.kind) || !(line.saidHere || line.said));
/** Past this many lines a step's story is a list to study: the rest stand in Advanced information. */
export const STORY_LINES = 6;

type QuestFacts = Pick<TaskDetail, "activityLog" | "plan" | "startedAt"> &
  Parameters<typeof taskStatusOf>[0];

/**
 * What the helper did call by call, such as a command it ran, is not told
 * here: those lines are written for the computer, and stand under Activity.
 */
function storyOf(rows: TaskDetail["activityLog"], after: number, until: number) {
  return rows
    .flatMap((row) => [row, ...(row.folded ?? [])])
    .filter((line) => told(line) && line.at > after && line.at <= until)
    .sort((a, b) => b.at - a.at)
    .slice(0, STORY_LINES);
}

/** How the job goes now: the helper's newest words, or its checks' result where that came later; null before either. */
export function newestWord(task: Pick<TaskDetail, "activityLog">): TaskActivityLine | null {
  const words = task.activityLog
    .flatMap((row) => [row, ...(row.folded ?? [])])
    .filter(
      (line) =>
        line.kind === "ci" || ((line.kind === "progress" || line.kind === "report") && told(line)),
    );
  return words.sort((a, b) => b.at - a.at)[0] ?? null;
}

/** A line of a job's record in the window's language, where the app wrote it. */
export const lineWords = (line: TaskActivityLine): string =>
  (line.said && wordSaid(line.said)) ?? line.text.replace(STARS, "$2");

/** The marks a helper writes around bold words and code, which this page does not draw. */
const STARS = /(\*\*|`)(?=\S)(.+?)(?<=\S)\1/g;

/** The three steps of a job whose helper named none, from the task's own state. */
function plainSteps(task: QuestFacts): QuestStep[] {
  const { mark } = taskStatusOf(task);
  const begun = task.startedAt !== null;
  const over = task.status === "done";
  const looking = mark === "waiting";
  const from = task.startedAt ?? Number.POSITIVE_INFINITY;
  const work = !begun ? "next" : over || looking ? "done" : "current";
  return [
    {
      label: "start",
      named: false,
      state: begun || over ? "done" : "current",
      story: storyOf(task.activityLog, Number.NEGATIVE_INFINITY, from),
    },
    {
      label: "work",
      named: false,
      state: over ? "done" : work,
      story: storyOf(task.activityLog, from, Number.POSITIVE_INFINITY),
    },
    {
      label: "look",
      named: false,
      state: over ? "done" : looking ? "current" : "next",
      story: [],
    },
  ];
}

/**
 * What the step a job stands at says before anything has happened in it: that
 * it is being worked on, only while it is, that nobody works on a job that
 * began and stopped, such as one held after the app went down twice, or
 * nothing yet, for one that has not begun or that the person looks at.
 */
export function emptyStepOf(
  task: Pick<QuestFacts, "startedAt"> & Parameters<typeof taskStatusOf>[0],
  step: Pick<QuestStep, "label" | "named" | "state">,
): "working" | "paused" | "empty" {
  if (step.state !== "current" || (!step.named && step.label === "look")) return "empty";
  const { mark } = taskStatusOf(task);
  if (mark === "working" || mark === "starting") return "working";
  return task.startedAt === null || mark === "waiting" ? "empty" : "paused";
}

/**
 * A job as a quest (docs/advanced-information.md, "The quest list"): its steps in
 * order, each with what happened while it was the one being worked on. A
 * finished step's time ends when it first read done, so the steps share the
 * job's lines and none stands in two.
 */
export function questOf(task: QuestFacts): QuestStep[] {
  const items = task.plan?.items;
  if (!items?.length) return plainSteps(task);
  let from = Number.NEGATIVE_INFINITY;
  return items.map(({ label, state, since }) => {
    const after = from;
    if (state === "done") from = Math.max(from, since);
    const until = state === "done" ? from : Number.POSITIVE_INFINITY;
    return {
      label,
      named: true,
      state,
      story: state === "done" || state === "current" ? storyOf(task.activityLog, after, until) : [],
    };
  });
}
