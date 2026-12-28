import { type Card, onStage } from "@shared/cards";
import { countsAsWorking, nowGroupOf, workingLightOf } from "@shared/nowPanel";
import { studioKindOf, waitsInFinished } from "@shared/studioCards";
import { notJoined, type TaskView } from "@shared/tasks";
import { WORK_AREA_IDS } from "@shared/workAreas";
import { type JobPlace, jobPlaceOf } from "../../character/cartridge/places";
import type { FinishedSeen } from "./finishedSeen";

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

/** One thing that is finished: the card that tells it, or the work itself when no card does. */
export type FinishedItem =
  | { card: Card; task?: undefined; at: number }
  | { task: TaskView; card?: undefined; at: number };

/** Finished, and the notes that belong beside a list without being counted in it. */
export type FinishedFacts = {
  finished: FinishedItem[];
  /** Notes written while a now finished piece of work was still going. */
  earlier: Card[];
  /** The GM's notes about work that is still going. */
  underway: Card[];
};

const aboutOf = (card: Card): string[] =>
  [card.taskId, ...(card.projects ?? []).map(({ taskId }) => taskId)].filter(
    (id): id is string => id !== undefined,
  );

/**
 * What Finished counts (docs/renderer.md, "The three facts"). A GM's note
 * about work that still goes on is no finished work, whatever it says; a
 * helper's own report is; and a piece of work counts once however many cards
 * tell of it.
 */
export function finishedFacts(
  news: readonly Card[],
  tasks: readonly TaskView[],
  seen: FinishedSeen,
): FinishedFacts {
  const { working, resting } = helpersOf(tasks);
  const going = new Set([...working, ...resting].map(({ id }) => id));
  const fresh = new Map(
    tasks
      .filter(
        (task) =>
          task.parentId == null &&
          sectionOf(task, new Set()) === "finished" &&
          (task.closedAt ?? 0) > seen.before &&
          !seen.opened.includes(task.id),
      )
      .map((task) => [task.id, task]),
  );
  const facts: FinishedFacts = { finished: [], earlier: [], underway: [] };
  const told = new Set<string>();
  for (const card of news) {
    const about = aboutOf(card);
    if (card.author !== "crewmate" && about.some((id) => going.has(id))) {
      facts.underway.push(card);
      continue;
    }
    const ended = about.filter((id) => fresh.has(id));
    // A helper's report is how its work ended; the GM's note tells the end only when it came after.
    const tells = (id: string) =>
      card.author === "crewmate" || card.createdAt >= (fresh.get(id)?.closedAt ?? 0);
    if (ended.length > 0 && !ended.some(tells)) {
      facts.earlier.push(card);
      continue;
    }
    for (const id of ended) told.add(id);
    facts.finished.push({ card, at: card.createdAt });
  }
  for (const task of fresh.values())
    if (!told.has(task.id)) facts.finished.push({ task, at: sinceOf(task) });
  facts.finished.sort((a, b) => b.at - a.at);
  return facts;
}
