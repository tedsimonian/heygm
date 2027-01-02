import { type SaidPart, saidPart } from "@shared/i18n/said";

/**
 * Where a computer that runs work keeps the home's default workspace in its
 * own (docs/work-mode.md, "Its working copies"): the commit a task with no
 * project there starts from.
 */
export const SEEDED_REF = "refs/heygm/home-main";

/**
 * Where a closed task's unlanded work is kept once its worktree and branch
 * are gone: a ref outside `refs/heads`, `refs/tags` and `refs/remotes`, so
 * no branch listing, no branch picker and no push of branches or tags ever
 * shows it. `git log refs/heygm/kept/<id>` reads it back; nothing
 * expires it yet.
 */
export const KEPT_REF_PREFIX = "refs/heygm/kept/";
export function keptRefFor(taskId: string): string {
  return `${KEPT_REF_PREFIX}${taskId}`;
}

/**
 * Where the home keeps the other branch a placed task's helper checked
 * out on the computer that runs it, to deliver it: one ref of
 * the task's own, so a branch of the same name here is never moved.
 */
export function checkedOutRefFor(taskId: string): string {
  return `refs/heygm/checked-out/${taskId}`;
}

/** Where the copies a task left on computers it moved off are kept, each on its own ref (`awayCopyRefFor`). */
export const AWAY_COPY_REF_PREFIX = "refs/heygm/away-copy/";

/**
 * Where the home keeps what a task's copy left on a computer it moved off
 * while that computer was out of reach held that never merged, once that
 * computer is back (docs/work-mode.md, "Moving a task off a computer that is
 * out of reach"): one ref per move, so the task's own kept ref is never
 * written over.
 */
export function awayCopyRefFor(taskId: string, movedAt: number): string {
  return `${AWAY_COPY_REF_PREFIX}${taskId}/${movedAt}`;
}

/**
 * The private ref a destination computer fetches a task's starting work
 * into (docs/work-mode.md, "Starting from a source task").
 */
export function sourceRefFor(taskId: string, sourceId: string): string {
  return `refs/heygm/sources/${taskId}-${sourceId}`;
}

/** The refs a destination computer may keep a task's starting work under. */
export function sourceRefPattern(taskId: string): string {
  return `refs/heygm/sources/${taskId}-*`;
}

/** The one commit a retired worktree's unlanded work was saved as. */
export type KeptWork = {
  ref: string;
  sha: string;
  dirty: boolean;
  unlandedCommits: number;
};

/** What a save held, worded in the reader's language: "its 2 commits not in yet and uncommitted edits". */
export function keptWorkSaid(kept: KeptWork): SaidPart {
  const count = kept.unlandedCommits;
  if (count > 0)
    return kept.dirty
      ? saidPart("recordNoteHostKeptCommitsAndEdits", { count })
      : saidPart("recordNoteHostKeptCommits", { count });
  return kept.dirty ? saidPart("recordNoteHostKeptEdits") : saidPart("recordNoteHostKeptWork");
}
