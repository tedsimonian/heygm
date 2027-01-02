import { type HeldAccount, pullIsTheirs } from "@shared/forgeAccounts";
import type { AuthorCarefulRecord, MergeReview, PullAuthor } from "@shared/mergeReview";
import type { TaskDelivery } from "../storage/taskRecords";
import { reviewCoversHead } from "./reviewCarry";

/**
 * Someone else's pull request a card is about (docs/delivery-rigor.md,
 * "Someone else's pull request"): the merge review it names, its author, and
 * how the author's HeyGM Careful record stands at the version on offer.
 * The record is display only: nothing here sets a care, passes a hold or
 * feeds a merge decision.
 */
export type TheirChange = {
  review: MergeReview;
  author: PullAuthor;
  /** The author's record and whether it covers the version on offer; absent when it carried none. */
  record?: { record: AuthorCarefulRecord; covers: boolean };
};

/**
 * The merge review a card is about: the one its merge effect names, else the
 * pull request the task selected as its current change (`checkTarget`).
 */
export function cardReviewOf(
  delivery: TaskDelivery | null | undefined,
  reviewId: string | undefined,
): MergeReview | undefined {
  if (!reviewId) return delivery?.checkTarget;
  return delivery?.checkTarget?.id === reviewId
    ? delivery.checkTarget
    : delivery?.mergeReviews?.find((entry) => entry.id === reviewId);
}

/**
 * Whether the author's record covers `offered`, under the rule the studio's own
 * reviews follow (`reviewCoversHead`): the version it names, or one whose
 * files are the same file for file (`reviewSameFilesAt`). The studio's own
 * carry and change readings belong to the studio's review, so they never stretch
 * the author's record.
 */
export function authorRecordCovers(
  delivery: TaskDelivery | null | undefined,
  record: AuthorCarefulRecord,
  offered: string,
): boolean {
  if (!delivery) return record.head === offered;
  const { reviewCarrySha: _carry, reviewChange: _change, ...rest } = delivery;
  return reviewCoversHead({ ...rest, reviewVerdict: "pass", reviewSha: record.head }, offered);
}

/**
 * Someone else's pull request the card is about, or undefined for the
 * person's own and for one whose author the app cannot tell apart from the
 * person's sign-ins (`pullIsTheirs`). `offered` is the version on offer,
 * the review's own when the delivery names none.
 */
export function theirChangeOf(
  delivery: TaskDelivery | null | undefined,
  reviewId: string | undefined,
  held: (host: string) => readonly HeldAccount[],
  offered?: string,
): TheirChange | undefined {
  const review = cardReviewOf(delivery, reviewId);
  const author = review?.author;
  if (!review || !author || !pullIsTheirs(author, review.host, held(review.host))) return undefined;
  const record = review.authorRecord;
  return {
    review,
    author,
    ...(record
      ? {
          record: {
            record,
            covers: authorRecordCovers(delivery, record, offered ?? review.headSha),
          },
        }
      : {}),
  };
}

/** How the studio's own review stands at the version on offer, as the strip reads it. */
export type StudioReviewStanding = "none" | "covers" | "earlier" | "other";
/** How the author's record stands at the version on offer; `none` for the person's own pull request. */
export type AuthorRecordStanding = "none" | "covers" | "earlier";

/**
 * What fills a fact strip's Review slot, first that holds (an earlier task's
 * plan): the studio's own review covering the version, or any verdict of the
 * studio's that is not a pass, since the studio's finding is never hidden; the
 * author's record covering it; the studio's pass at another version; the
 * author's record at an earlier version; the studio's review while it runs;
 * for someone else's pull request, "none recorded"; else nothing.
 */
export type ReviewSlot =
  | "studio"
  | "record"
  | "studio-earlier"
  | "record-earlier"
  | "open"
  | "none-recorded"
  | "empty";

export function reviewSlot(input: {
  studio: StudioReviewStanding;
  record: AuthorRecordStanding;
  open: boolean;
  theirs: boolean;
}): ReviewSlot {
  if (input.studio === "covers" || input.studio === "other") return "studio";
  if (input.theirs && input.record === "covers") return "record";
  if (input.studio === "earlier") return "studio-earlier";
  if (input.theirs && input.record === "earlier") return "record-earlier";
  if (input.open) return "open";
  return input.theirs ? "none-recorded" : "empty";
}
