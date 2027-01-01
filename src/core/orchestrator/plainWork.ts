import type { ChangePresentationDraft } from "@shared/changePresentation";
import * as m from "@shared/i18n/messages.generated";
import { branchWorkGoesInto } from "@shared/workingBranch";
import { crewmateCardPicturesDir } from "../paths";
import { stageChangePresentation } from "../pi/changePresentation";
import { resolveCommitName } from "../workspace/commitName";
import { git } from "../workspace/git";
import { landingBranch } from "../workspace/localLand";
import type { CrewCore } from "./crewCore";
import type { TaskRuntime } from "./crewRuntime";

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

/**
 * Finishes a plain job (docs/orchestrator-contract.md, "A small job goes to a
 * plain model"): its helper was told nothing of cards, so when its turn ends
 * the app commits what it left, writes the story from the person's words and
 * the helper's closing ones, and shows the merge card. No model takes part.
 * It answers why a change got no card, such as a game check that failed, for
 * the first mate to read with the report; with no change there is none.
 */
export async function offerPlainWork(
  core: CrewCore,
  task: TaskRuntime,
  closing: string,
): Promise<string | undefined> {
  const record = core.options.tasks.get(task.id);
  const cwd = task.workspace?.cwd;
  const walk = core.options.mergeCardSteps;
  const words = closingLines(closing);
  if (!record?.branch || !cwd || !walk || words.length === 0) return undefined;
  try {
    if (await git(cwd, ["status", "--porcelain"])) {
      // Uncommitted work beside a running command is not done: the command's end wakes the helper.
      if (core.options.hasRunningJobs?.(task.id)) return undefined;
      const named = await (core.options.commitName?.(cwd, task.id) ?? resolveCommitName(cwd));
      await git(cwd, ["add", "-A"]);
      await git(cwd, [
        "-c",
        `user.name=${named.name}`,
        "-c",
        `user.email=${named.email}`,
        "commit",
        "-m",
        task.title,
      ]);
    }
    const head = await git(cwd, ["rev-parse", "HEAD"]);
    const repo = record.repoId ? core.options.repos.get(record.repoId) : undefined;
    const into = await landingBranch(cwd, branchWorkGoesInto(record, repo));
    if (!into) return undefined;
    const base = await git(cwd, ["merge-base", head, `refs/heads/${into}`]);
    if (base === head) return undefined;
    // A turn the app started, such as a notebook notice, that moved nothing leaves the card its words.
    const up = core.crewmateCards.openMergeCard(task.id);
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
    const cards = core.crewmateCards;
    return await cards.whileShowing(task.id, async () => {
      const staged = await stageChangePresentation(story, {
        worktree: cwd,
        dir: crewmateCardPicturesDir(core.options.paths, task.id),
        taskId: task.id,
      });
      const steps = await walk(task.id, staged, { plain: true });
      if (steps.stop) return steps.stop.missing;
      // A follow-up's words answer the message on the card that asked for it.
      const open = cards.openMergeCard(task.id);
      const asked = open && core.cards.answerOwed(open.id) ? open.id : undefined;
      const answersMessage =
        asked && core.cards.thread(asked).messages.findLast(({ who }) => who === "captain")?.id;
      const answer = await cards.showMergeCard(task, steps, {
        id: CARD_ID,
        ...(answersMessage ? { reply: closing, answersMessage } : {}),
      });
      // The turn that made it is over, so no close-out of its own brings the card.
      core.cards.closeOut({ kind: "crewmate", taskId: task.id }, "idle");
      return cards.openMergeCard(task.id) ? undefined : answer;
    });
  } catch (caught) {
    console.warn(`[plain] could not offer ${task.key}:`, caught);
    return caught instanceof Error ? caught.message : String(caught);
  }
}
