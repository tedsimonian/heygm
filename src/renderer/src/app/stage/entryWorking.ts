import { cardAnswerer } from "@shared/cards";
import type { TaskView } from "@shared/tasks";
import { studioStatusOf } from "../../character/studio/studioSignal";
import type { StackEntry } from "../stack";

/**
 * Whether a helper is working on a stage entry's task now, which its list
 * row shows as an orange dot: a card whose helper answers it
 * (`cardAnswerer`), or a task's held view (browser, helper tab or record).
 * GM rows never light here.
 */
export function entryHelperWorking(
  entry: Pick<StackEntry, "author" | "taskId" | "replies" | "answeredBy"> &
    Partial<Pick<StackEntry, "browserTaskId" | "helperTaskId" | "recordTaskId">>,
  studioActivity: Readonly<Record<string, TaskView["activity"]>>,
): boolean {
  const taskId =
    cardAnswerer(entry) === "helper"
      ? entry.taskId
      : (entry.browserTaskId ?? entry.helperTaskId ?? entry.recordTaskId);
  return taskId !== undefined && studioStatusOf(studioActivity[taskId] ?? null) === "working";
}

/**
 * Whether the one who answers a stage entry is working now, which its thread
 * shows as the working row: the GM on a card it wrote or answers,
 * the app's own cards it answers included. A browser view has no author of its own: the
 * request docked beside its page is its task's helper's, so that
 * helper's work is what it shows (docs/task-browser.md, "The request
 * beside the page").
 */
export function entryWorking(
  entry: Pick<StackEntry, "author" | "taskId" | "browserTaskId" | "replies" | "answeredBy">,
  gmBusy: boolean,
  studioActivity: Readonly<Record<string, TaskView["activity"]>>,
): boolean {
  if (entry.author === "gm" || cardAnswerer(entry) === "gm") return gmBusy;
  const taskId = cardAnswerer(entry) === "helper" ? entry.taskId : entry.browserTaskId;
  return taskId !== undefined && studioStatusOf(studioActivity[taskId] ?? null) === "working";
}

/**
 * Where a live card shows that the one who answers it is working, in one
 * place at a time (docs/card-threads.md, "Working before a thread"): the
 * thread's own working row while its thread is open, beside the card or in
 * its place; the folded thread's latest line while it is collapsed; and,
 * on a card its helper answers that has no thread message yet, the
 * working row at the card's foot where that latest line would sit. A
 * GM card with no thread shows none here: the composer's mark says the
 * GM works. A held card takes no reply and
 * shows none.
 */
export type CardWorkingSign = "thread" | "latest-line" | "before-thread";

export function cardWorkingSign(
  card: Pick<StackEntry, "author" | "taskId" | "replies" | "answeredBy">,
  thread: {
    /** The card takes a reply now (`EntryView.replyable`): not held, not a prepared drawing. */
    replyable: boolean;
    home: "beside" | "in-place" | "none";
    collapsed: boolean;
    /** Its thread's messages; a latest line draws only with one. */
    messages: number;
  },
  working: boolean,
): CardWorkingSign | undefined {
  if (!working || !thread.replyable) return undefined;
  if (thread.home !== "none") return "thread";
  if (thread.collapsed && thread.messages > 0) return "latest-line";
  return cardAnswerer(card) === "helper" ? "before-thread" : undefined;
}
