import { type Card, onStage } from "@shared/cards";
import { countsAsWorking, nowGroupOf, workingLightOf } from "@shared/nowPanel";
import { studioKindOf, waitsInFinished } from "@shared/studioCards";
import { notJoined, type TaskView } from "@shared/tasks";
import { WORK_AREA_IDS } from "@shared/workAreas";
import { type JobPlace, jobPlaceOf } from "../../character/cartridge/places";

/** The cards the three facts count, newest first in each (docs/renderer.md, "The three facts"). */
export type StudioCards = { asks: Card[]; problems: Card[]; news: Card[] };

/**
 * `newsWaits` is false while news comes forward as cards of its own; then
 * nothing waits in Finished.
 */
export function studioCards(cards: readonly Card[], newsWaits = true): StudioCards {
  const sorted: StudioCards = { asks: [], problems: [], news: [] };
  for (const card of [...cards].sort((a, b) => b.createdAt - a.createdAt)) {
    if (!onStage(card)) continue;
    const kind = studioKindOf(card);
    if (kind === "ask") sorted.asks.push(card);
    else if (kind === "problem") sorted.problems.push(card);
    // News that was read and put aside, or cleared, is no longer news.
    else if (newsWaits && !card.minimized && waitsInFinished(card)) sorted.news.push(card);
  }
  return sorted;
}

/** All work's sections, in the order they stand. */
export const WORK_SECTIONS = [
  "needsYou",
  "problem",
  "notJoined",
  "working",
  "waiting",
  "later",
  "finished",
] as const;
export type WorkSection = (typeof WORK_SECTIONS)[number];

export type WorkRow = { task: TaskView; area: JobPlace };
export type WorkList = Record<WorkSection, WorkRow[]>;

/**
 * Every task under the one word that says what it needs. A task whose card
 * says it is stuck is a problem and nothing else.
 */
export function workList(
  tasks: readonly TaskView[],
  problems: readonly Pick<Card, "taskId">[],
  area: JobPlace | null = null,
): WorkList {
  const stuck = new Set(problems.map(({ taskId }) => taskId));
  const list: WorkList = {
    needsYou: [],
    problem: [],
    notJoined: [],
    working: [],
    waiting: [],
    later: [],
    finished: [],
  };
  for (const task of tasks) {
    const row = { task, area: jobPlaceOf(task) };
    if (area !== null && row.area !== area) continue;
    const section = sectionOf(task, stuck);
    if (section) list[section].push(row);
  }
  const newest = (a: WorkRow, b: WorkRow) => sinceOf(b.task) - sinceOf(a.task);
  for (const section of WORK_SECTIONS) list[section].sort(newest);
  return list;
}

function sectionOf(task: TaskView, stuck: ReadonlySet<string | undefined>): WorkSection | null {
  const group = nowGroupOf(task);
  if (group === null) return null;
  if (group !== "landed" && stuck.has(task.id)) return "problem";
  if (group === "waiting") return "needsYou";
  if (group === "backlog") return "later";
  if (group === "landed") return notJoined(task) ? "notJoined" : "finished";
  return group === "working" && countsAsWorking(task) ? "working" : "waiting";
}

/** When a task came to where it stands now. */
export const sinceOf = (task: Pick<TaskView, "closedAt" | "startedAt" | "createdAt">): number =>
  task.closedAt ?? task.startedAt ?? task.createdAt;

/** How many rows each area has, for the areas that have any, in the table's order. */
export function areasOf(rows: readonly WorkRow[]): { area: JobPlace; count: number }[] {
  return WORK_AREA_IDS.map((area) => ({
    area,
    count: rows.filter((row) => row.area === area).length,
  })).filter(({ count }) => count > 0);
}

/** The helpers at work and those at rest, whose pieces lie in the board's resting tray. */
export function helpersOf(tasks: readonly TaskView[]): {
  working: TaskView[];
  resting: TaskView[];
} {
  return {
    working: tasks.filter((task) => workingLightOf(task) === "now"),
    resting: tasks.filter((task) => workingLightOf(task) === "idle"),
  };
}
