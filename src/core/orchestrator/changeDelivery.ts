import { branchWorkGoesInto } from "@shared/workingBranch";
import { GameChecks } from "../factory/gameChecks";
import { GameJudge } from "../factory/gameJudge";
import { ReviewTrial } from "../factory/reviewTrial";
import type { TaskRecord } from "../storage/taskRecords";
import { landingBranch } from "../workspace/localLand";
import { ChangeChecks } from "./changeChecks";
import { ChangeContext, type ChangeDeliveryOptions } from "./changeContext";
import { ChangeMerge } from "./changeMerge";
import { ChangePublication } from "./changePublication";
import { CheckChangeTool } from "./checkChangeTool";
import { sendDraftOnly } from "./draftHandoff";
import { DraftReadiness } from "./draftReadiness";
import { MergeCardSteps } from "./mergeCardSteps";
import { MergeReviews } from "./mergeReviews";
import { PullComments } from "./pullComments";
import type { SettleServiceHost } from "./settleHost";

/**
 * A task's change where the project lives, by owner: its checks read, its
 * merge sent, the person's merge reviews prepared and sent, the helper's
 * check_change, and the change story published with the change opened.
 * Every owner shares one context: the task, project and forge it acts on.
 */
export type ChangeDelivery = {
  checks: ChangeChecks;
  merges: ChangeMerge;
  reviews: MergeReviews;
  sendDraftOnly: (taskId: string, cardId: string, offerId: string, round: string) => Promise<void>;
  settleHooks: Pick<SettleServiceHost, "mergePullRequest" | "removeQueuedApproval" | "mergeReview">;
  checkTool: CheckChangeTool;
  publication: ChangePublication;
  /** show_merge_card's steps up to the card: the story, the push, the proof and the publication. */
  mergeCard: MergeCardSteps;
  /** HeyGM's own checks of a game (docs/game-map.md). */
  games: GameChecks;
  /** The second AI that reads a version of a game against the person's vision (docs/game-judge.md). */
  judge: GameJudge;
  /** The silent trial of a stricter review rule (docs/review-trial.md); absent where it is off. */
  reviewTrial?: ReviewTrial;
  /** New comments on a task's or a batch's pull request (docs/forge.md, "Comments on a pull request"). */
  comments: PullComments;
  /** Stops what it runs of its own: the checks, the judge and the trial. */
  dispose: () => void;
};

export function createChangeDelivery(options: ChangeDeliveryOptions): ChangeDelivery {
  options.repos.onAddressChange((former, next) => {
    if (former.origin)
      options.tasks.delivery.retirePresentationsAtOrigin(former.id, former.origin, next);
  });
  const context = new ChangeContext(options);
  const readiness = new DraftReadiness(context);
  const checks = new ChangeChecks(context, readiness);
  const merges = new ChangeMerge(context, checks);
  const reviews = new MergeReviews(context, checks, merges);
  const publication = new ChangePublication(context, checks, readiness);
  options.presentations?.startingCommitsFrom((taskId, base, head) =>
    publication.startingCommit(taskId, base, head),
  );
  const games = new GameChecks({
    tasks: options.tasks,
    projectDir: (record) => context.projectDir(record.repoId, record.repoDir),
    head: (taskId) => publication.presentationHead(taskId),
    steer: options.steer,
    playtests: options.playtests,
    ...options.games,
    now: options.now ?? Date.now,
  });
  const projectDir = (record: TaskRecord) => context.projectDir(record.repoId, record.repoDir);
  // Where work merges on this computer, the branch it goes into holds the newest page.
  const baseRef = async (record: TaskRecord) => {
    if (!publication.localStoryDestination(record.id)) return undefined;
    const repo = record.repoId ? options.repos.get(record.repoId) : undefined;
    const into = await landingBranch(projectDir(record), branchWorkGoesInto(record, repo));
    return into && `refs/heads/${into}`;
  };
  const judge = new GameJudge(
    {
      tasks: options.tasks,
      projectDir,
      baseRef,
      steer: options.steer,
      now: options.now ?? Date.now,
    },
    () => options.judge?.(),
  );
  const reviewTrial = options.reviewTrialFile
    ? new ReviewTrial({
        file: options.reviewTrialFile,
        projectDir,
        baseRef,
        head: (taskId) => publication.presentationHead(taskId),
        playtests: options.playtests,
        now: options.now ?? Date.now,
      })
    : undefined;
  return {
    dispose: () => {
      games.dispose();
      judge.dispose();
      reviewTrial?.dispose();
    },
    games,
    judge,
    ...(reviewTrial ? { reviewTrial } : {}),
    checks,
    merges,
    reviews,
    sendDraftOnly: sendDraftOnly.bind(null, context),
    settleHooks: {
      mergePullRequest: merges.merge.bind(merges),
      removeQueuedApproval: merges.removeQueuedApproval.bind(merges),
      mergeReview: reviews.mergeReview.bind(reviews),
    },
    checkTool: new CheckChangeTool(context, checks, reviews),
    publication,
    mergeCard: new MergeCardSteps(context, publication, games, judge),
    comments: new PullComments(context, () => options.commentsWatched?.() === true),
  };
}
