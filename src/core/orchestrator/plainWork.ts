import { stat } from "node:fs/promises";
import { join } from "node:path";
import type { ChangePresentationDraft } from "@shared/changePresentation";
import * as m from "@shared/i18n/messages.generated";
import { branchWorkGoesInto } from "@shared/workingBranch";
import { helperCardPicturesDir } from "../paths";
import { stageChangePresentation } from "../pi/changePresentation";
import type { FinishedVersions } from "../pi/finishWork";
import { resolveCommitName } from "../workspace/commitName";
import { git } from "../workspace/git";
import { landingBranch } from "../workspace/localLand";
import type { StudioCore } from "./studioCore";
import type { TaskRuntime } from "./studioRuntime";

/** The one merge card of a plain job, revised by each later turn. */
const CARD_ID = "small-change";

/** The helper's closing words as the card's lines: a paragraph or list item each, the last holding the rest. */
export function closingLines(words: string): string[] {
  const lines = words
    .split("\n")
    .map((line) =>
      line
        .replace(/^\s*(?:#{1,6}|[-*•]|\d+[.)])\s+/, "")
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .trim(),
    )
    .filter(Boolean);
  const kept = lines.length > 5 ? [...lines.slice(0, 4), lines.slice(4).join(" ")] : lines;
  return kept.map((line) => line.slice(0, 4_000));
}

/** Commits what a helper left, under the person's name; false while a command of its own still runs beside it. */
async function commitLeftWork(
  core: StudioCore,
  task: TaskRuntime,
  cwd: string,
  message: string,
): Promise<boolean> {
  if (!(await git(cwd, ["status", "--porcelain"]))) return true;
  if (core.options.hasRunningJobs?.(task.id)) return false;
  const named = await (core.options.commitName?.(cwd, task.id) ?? resolveCommitName(cwd));
  await git(cwd, ["add", "-A"]);
  await git(cwd, [
    "-c",
    `user.name=${named.name}`,
    "-c",
    `user.email=${named.email}`,
    "commit",
    "-m",
    message,
  ]);
  return true;
}

/** Where a local change started from the branch it goes into. */
async function changeBase(
  core: StudioCore,
  task: TaskRuntime,
  cwd: string,
  head: string,
): Promise<string | undefined> {
  const record = core.options.tasks.get(task.id);
  if (!record) return undefined;
  const repo = record.repoId ? core.options.repos.get(record.repoId) : undefined;
  const into = await landingBranch(cwd, branchWorkGoesInto(record, repo));
  return into ? git(cwd, ["merge-base", head, `refs/heads/${into}`]) : undefined;
}

/** Files that change no picture, such as the notes a helper writes last. */
const NO_PICTURE_FILE = /\.(md|txt)$/i;

/**
 * The commit and versions of a small job that ends in one command
 * (`src/core/pi/finishWork.ts`); a throw says what stands in the way.
 */
export async function finishedVersions(
  core: StudioCore,
  task: TaskRuntime,
  title: string,
): Promise<FinishedVersions> {
  const cwd = task.workspace?.cwd;
  // i18n-exempt: refusals served only to the helper
  const words = {
    elsewhere: "This task's work does not merge on this computer: use story instead of finish.",
    running: "A command of yours still runs beside files you did not commit: wait for it first.",
    nothing: "Nothing changed since your task began, so there is no card to show.",
  };
  if (!cwd || !core.options.tasks.get(task.id)?.branch) throw new Error(words.elsewhere);
  if (!(await commitLeftWork(core, task, cwd, title))) throw new Error(words.running);
  const head = await git(cwd, ["rev-parse", "HEAD"]);
  const base = await changeBase(core, task, cwd, head);
  if (!base) throw new Error(words.elsewhere);
  if (base === head) throw new Error(words.nothing);
  const files = (await git(cwd, ["diff", "--name-only", "--diff-filter=d", "-z", base, head]))
    .split("\0")
    .filter((file) => file && !NO_PICTURE_FILE.test(file));
  let written: FinishedVersions["written"];
  for (const file of files) {
    const at = (await stat(join(cwd, file)).catch(() => undefined))?.mtimeMs;
    if (at !== undefined && at > (written?.at ?? 0)) written = { file, at };
  }
  return { base, head, ...(written ? { written } : {}) };
}

/**
 * Finishes a plain job (docs/orchestrator-contract.md, "A small job goes to a
 * plain model"): its helper was told nothing of cards, so when its turn ends
 * the app commits what it left, writes the story from the person's words and
 * the helper's closing ones, and shows the merge card. No model takes part.
 * It answers why a change got no card, such as a game check that failed, for
 * the GM to read with the report; with no change there is none.
 */
export async function offerPlainWork(
  core: StudioCore,
  task: TaskRuntime,
  closing: string,
): Promise<string | undefined> {
  const record = core.options.tasks.get(task.id);
  const cwd = task.workspace?.cwd;
  const walk = core.options.mergeCardSteps;
  const words = closingLines(closing);
  if (!record?.branch || !cwd || !walk || words.length === 0) return undefined;
  try {
    // Uncommitted work beside a running command is not done: the command's end wakes the helper.
    if (!(await commitLeftWork(core, task, cwd, task.title))) return undefined;
    const head = await git(cwd, ["rev-parse", "HEAD"]);
    const base = await changeBase(core, task, cwd, head);
    if (!base) return undefined;
    if (base === head) return undefined;
    // A turn the app started, such as a notebook notice, that moved nothing leaves the card its words.
    const up = core.helperCards.openMergeCard(task.id);
    if (
      up &&
      !core.cards.answerOwed(up.id) &&
      head === record.delivery?.presentation?.revisions.at(-1)?.head
    )
      return undefined;
    // Nobody rated it, so no direction that merges only low risks takes it.
    const rated = { level: "medium" as const, why: m.gamePlainRisk() };
    const story: ChangePresentationDraft = {
      title: task.title,
      base,
      head,
      // It stays on this computer: a plain job is one that merges locally (`isSmallJob`).
      publishable: true,
      why: [(record.intent?.userWords.trim() || task.title).slice(0, 4_000)],
      whatChanged: words,
      before: [m.gamePlainBefore()],
      after: [m.gamePlainAfter()],
      views: [],
      noPicture: `${m.gamePlainNoPicture()} ${m.gamePlainUnchecked()}`,
      checked: [{ check: m.gamePlainSafe(), result: m.gamePlainSafeWhy() }],
      verification: [],
      risk: {
        blast: rated,
        behavior: rated,
        undo: rated,
        evidence: rated,
        sensitivity: rated,
        novelty: rated,
        deps: rated,
      },
      requiredActions: [],
      unfinished: [],
    };
    const cards = core.helperCards;
    return await cards.whileShowing(task.id, async () => {
      const staged = await stageChangePresentation(story, {
        worktree: cwd,
        dir: helperCardPicturesDir(core.options.paths, task.id),
        taskId: task.id,
      });
      const steps = await walk(task.id, staged, { plain: true });
      if (steps.stop) return steps.stop.missing;
      // A follow-up's words answer the message on the card that asked for it.
      const open = cards.openMergeCard(task.id);
      const asked = open && core.cards.answerOwed(open.id) ? open.id : undefined;
      const answersMessage =
        asked && core.cards.thread(asked).messages.findLast(({ who }) => who === "person")?.id;
      const answer = await cards.showMergeCard(task, steps, {
        id: CARD_ID,
        ...(answersMessage ? { reply: closing, answersMessage } : {}),
      });
      // The turn that made it is over, so no close-out of its own brings the card.
      core.cards.closeOut({ kind: "helper", taskId: task.id }, "idle");
      return cards.openMergeCard(task.id) ? undefined : answer;
    });
  } catch (caught) {
    console.warn(`[plain] could not offer ${task.key}:`, caught);
    return caught instanceof Error ? caught.message : String(caught);
  }
}
