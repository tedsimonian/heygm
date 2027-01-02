import type { MoveLeave } from "@shared/gmRoles";
import type { HomeMoveProgress } from "@shared/homeMove";
import type { PendingMove } from "./pendingMove";
import type { MoveSteps } from "./steps";

/** One move this home runs, from the person's click to the hand-over. */
export type Running = {
  remoteSignal?: AbortSignal;
  move: string;
  to: string;
  /** What this computer keeps on once the GM runs at `to`. */
  leave: MoveLeave;
  name: string;
  cancelled: boolean;
  frozen: boolean;
  /** The move's mark, once the commit asks the destination. */
  pending?: PendingMove;
  /** Since when the destination has been out of reach during the commit. */
  outSince?: number;
  /** The person started the GM here again: no answer counts from then. */
  startedHere?: boolean;
  /** An order of the commit is on its way to the destination, unanswered yet. */
  asking?: boolean;
  /** The last step offered Start my GM here again. */
  offered?: boolean;
  /**
   * The destination keeps what an earlier unfinished move left there: the
   * copy asks it what it holds before sending each file (`gm:home:holds`).
   */
  reuse?: boolean;
  /** It speaks `home-move-resume`: a move that fails before the stop leaves what arrived for the next one. */
  resumes?: boolean;
  /** The destination's addresses that answered the reach check before the stop, in its own order. */
  reached?: string[];
  givenAddress?: string;
  /** Whether the GM starts when `to` signs in, as the Ready list's choice said; absent, left as it is there. */
  startAtLogin?: boolean;
  /** The destination went out of reach before the stop: the copy waits for it to be back. */
  away?: Promise<void>;
  /** Where each step stands, which every push carries (`MoveSteps`). */
  steps: MoveSteps;
  /** The last step said: a wait for the destination counts from it and says it again once back. */
  step?: Pick<HomeMoveProgress, "stage" | "text" | "done" | "total">;
  /**
   * Secrets kept here: `stay` when they do not go along, which the first and
   * last steps say, since the Ready list the person read may have said they
   * go; otherwise the person confirmed, and they are sealed after the stop,
   * then whether that was written.
   */
  secrets?: "stay" | { sealed: boolean };
};

export class Cancelled extends Error {}
