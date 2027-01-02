import type { AttachmentRef } from "@shared/attachments";
import { type CutOff, isAuthFailureMessage } from "@shared/authFailure";
import type { TurnFailureReason } from "@shared/diagnostics";
import { commandWaitedOn, isRunawayProviderError } from "@shared/plainProblem";
import type { PersonInputPlace } from "../devices/personPlaces";
import type { TurnOrigin } from "./askCapture";
import type { ReplyFacts } from "./replyLine";
import type { TagSuggestionFacts } from "./tagSuggestionNote";
import type { HeldRead } from "./turnSources";

/**
 * The running turn, field by field: what it read, did and met. One record
 * for the agent and the owners its tools and context reach; `runTurn`
 * clears what each turn starts afresh, and the wake that begins a turn
 * stamps its origin first.
 */
export type GmTurn = {
  /**
   * Set when the current turn ends in a provider error (Pi resolves such
   * turns instead of rejecting), so runTurn's ack-after-handling releases
   * the inbox batch for retry instead of deleting it.
   */
  failed: boolean;
  contextOverflow: boolean;
  /** The running turn's failure text, for the ask it files. */
  error?: string;
  /** The coarse kind of this turn's first failure, for Diagnostics; never its text. */
  failureKind?: TurnFailureReason;
  /** The closing assistant text of the running turn: its reply line, a card-thread answer, a fallback question's answer. */
  closingText?: string;
  delivered: boolean;
  replyFacts: ReplyFacts;
  /** Exact inputs waiting for the backend's read witness, in send order. */
  pendingReads: { sha: string; asks: string[]; inboxIds: number[] }[];
  read: Set<string>;
  /**
   * Every inbox row the running turn has read other than a message of the
   * person's, in reading order: the sources an action may name for its
   * authority (`./turnSources`), beside the messages in `read`.
   */
  sourcesRead: HeldRead[];
  /**
   * The person's card choices the running turn read in its context's
   * `person_resolutions`, such as a choice on a helper's card, which wakes
   * that helper and never the GM: an action may name one as the
   * origin of work answering it, and none is ever the default.
   */
  toldChoices: TurnOrigin[];
  /**
   * The GM card this person turn is about (phase 2). Set only for
   * an idle runTurn so closing prose can land in that card's thread.
   */
  aboutCardId?: string;
  /** The tools the running turn called, for the digest. */
  tools: string[];
  cutOff?: CutOff;
  /** That cut-off paused the seat: the ladder's card speaks for it. */
  pausing: boolean;
  /** The person's live words the running turn carries on no inbox row. */
  livePerson?: AcceptedSteer;
};

/** What each turn starts afresh: its card and live words were stamped before it. */
export function beginTurn(turn: GmTurn): void {
  Object.assign(turn, {
    failed: false,
    contextOverflow: false,
    error: undefined,
    failureKind: undefined,
    closingText: undefined,
    delivered: false,
    replyFacts: {},
    pendingReads: [],
    sourcesRead: [],
    toldChoices: [],
    tools: [],
    cutOff: undefined,
    pausing: false,
  } satisfies Partial<GmTurn>);
  turn.read.clear();
}

/** What a command that outlives its turn keeps of it: the turn, and the person's messages it held. */
export type LateTurn = { turn: GmTurn; messages: readonly string[] };

/** The turn as it stands, for a command that outlives it: nothing written here reaches a later turn. */
export function keptTurn(turn: GmTurn, messages: readonly string[]): LateTurn {
  return {
    messages,
    turn: {
      ...turn,
      read: new Set(turn.read),
      sourcesRead: [...turn.sourcesRead],
      toldChoices: [...turn.toldChoices],
      pendingReads: [],
      tools: [],
      replyFacts: {},
    },
  };
}

/** The person's messages accepted as steers that the session has not marked read, each once. */
export function unreadSteerAsks(
  steers: readonly { askId?: string }[],
  read: ReadonlySet<string>,
): string[] {
  const unread = steers.flatMap(({ askId }) => (askId && !read.has(askId) ? [askId] : []));
  return [...new Set(unread)];
}

/** One conclusion for every owner settling a running turn. */
export type TurnEnd =
  | { kind: "clean"; failure?: never }
  | {
      kind: "broke" | "failed";
      failure: {
        reason: TurnFailureReason;
        error: string | undefined;
        cutOff: CutOff | undefined;
        pausing: boolean;
        recoverContext: boolean;
      };
    };

export function endedTurn(turn: GmTurn, threw: boolean, recoveryAttempted: boolean): TurnEnd {
  if (!threw && !turn.failed) return { kind: "clean" };
  return {
    kind: threw ? "broke" : "failed",
    failure: {
      reason: turn.failureKind ?? turnFailureReason(turn.error, turn.failed),
      error: turn.error,
      cutOff: turn.cutOff,
      pausing: turn.cutOff !== undefined && turn.pausing,
      recoverContext: turn.contextOverflow && !recoveryAttempted && !threw,
    },
  };
}

/**
 * The coarse kind of a failed turn, for Diagnostics: a refused sign-in,
 * the provider's time limit, a provider-failed turn, or anything else that
 * threw. Only the kind leaves; the message never does.
 */
export function turnFailureReason(
  error: string | undefined,
  providerFailed: boolean,
): TurnFailureReason {
  // Classified from the raw message: the model-labelled one moves a status
  // code out of the position the auth classifier reads.
  const message = error ?? "";
  if (isAuthFailureMessage(message) || message.includes("No signed-in model")) return "sign_in";
  if (isRunawayProviderError(message) || commandWaitedOn(message) !== undefined)
    return "time_limit";
  return providerFailed ? "provider" : "error";
}

export type AcceptedSteer = {
  words: string;
  attachments?: AttachmentRef[];
  aboutCardId?: string;
  askId?: string;
  /** The Suggest tags press these words came from; its note rides every copy of them. */
  tagSuggestion?: TagSuggestionFacts;
  /** Where the person wrote from, kept for parked turns and retries. */
  place?: PersonInputPlace;
};
