import type { CardResolved } from "@shared/cardLeave";
import type {
  Card,
  CardMessage,
  CardThread,
  ChoiceCarriedRecord,
  TaskFactsPart,
} from "@shared/cards";
import type { GmEvent } from "@shared/events";
import type { KeptCardDraft } from "@shared/putOff";
import type { StudioResponse } from "@shared/studioResponses";
import type { StepRunner } from "../freeze/passSteps";
import type { CardSliceRead } from "../storage/cardSearch";
import type { CardStore } from "../storage/cardStore";
import type { TaskService } from "../tasks/taskService";
import type { AskEnding } from "./askEnding";
import type { CardEvidence } from "./cardEvidence";
import type { CardService } from "./cardService";
import type { CardStage } from "./cardStage";
import type { ReworkVerdict } from "./reworkHold";
import type { MergeBehind, SettleFactsTarget } from "./settleCardFacts";

/** Who resolved a card: `host` is the app's own choice under a Decision cards setting. */
export type CardActor = "person" | "gm" | "helper" | "host";
type CardResponse = Parameters<AskEnding["personResponded"]>[1];

/**
 * The author whose close-out releases its cards to the stage: a helper by
 * its task, or the GM.
 */
export type CardAuthorRef = { kind: "helper"; taskId: string } | { kind: "gm" };

/**
 * What closed the author out: a helper's `report` or its idle (a turn
 * end, or the task ending), the GM's turn end, or a restart, which
 * ended every author's turn.
 */
export type CloseOut = "report" | "idle" | "turn-end" | "restart";

/** What the card stack needs from the supervisor that composes it. */
export type CardServiceHost = {
  /** The host's one clock (the ticker's). */
  now: () => number;
  /**
   * Runs the stack's broadcast and presentation check as named steps for the
   * freeze recorder (docs/freeze-recorder.md, "Work outside the pass"); absent, they only run.
   */
  step?: StepRunner;
  tasks: TaskService;
  cardStore: CardStore;
  /** Reads the card search off this thread; absent, `cardStore` reads it here. */
  cardSlices?: CardSliceRead | undefined;
  /** A card placed, revised or gone on a task: the ladder's person gate follows. */
  syncPersonGate(taskId: string, now: number): void;
  /** An answer task closes on its card's resolution (Task B); whether it did. */
  closeAnsweredTask(
    card: Card,
    resolved: CardResolved,
    by: CardActor,
    /** What else the person's choice carried, for the GM's closing notice. */
    carried?: ChoiceCarriedRecord,
  ): boolean;
  /** The fact strip a settle card carries (an HTML fragment), as much of it as the card takes. */
  settleFacts(taskId: string, part: TaskFactsPart, target?: SettleFactsTarget): string | undefined;
  /** Someone else's pull request a card is about, for the mark in its head (`SettleFacts.theirMark`). */
  theirMark?: (card: Card) => Card["theirs"];
  /** The words a settle card's merge reads now, when the host names it; undefined leaves it. */
  mergeLabel?(card: Card): string | undefined;
  sendOnlyRound?(card: Card): string | null | undefined;
  /** The action ID for the exception the card offers now, absent when its checks cannot be passed. */
  mergeAnyway?(card: Card): string | undefined;
  /** Why a merge card no longer shows its task's current change (`CardActions.mergeBehind`). */
  mergeBehind?(card: Card): MergeBehind | null | undefined;
  /**
   * A merge card the strip's pass read behind its change: the
   * host redraws it at the current story or wakes its author. Called after
   * the pass, never inside the task read it runs in.
   */
  mergeFellBehind?(cardId: string, behind: MergeBehind): void;
  /**
   * Whether a story note stays off the stack until its task's merge has a
   * result: the task merges on its own, is open, and its change
   * has not merged. Read from typed facts, never the card's words.
   */
  holdsUntilMerge?(card: Card): boolean;
  /**
   * What keeps a reworked merge card in its close-out wait (an earlier task,
   * `reworkHold`), or undefined when it returns as every card does. Read
   * from typed facts, never the card's words.
   */
  reworkHold?(card: Card): ReworkVerdict | undefined;
  /**
   * Whether a plan card the Critique press sent away still waits for its
   * critique (`critiqueHolds` in `critiqueHold.ts`); `closeOut` says its
   * planner's close-out asks, which ends the wait once the verdict is in.
   */
  critiqueHold?(card: Card, closeOut: boolean): boolean;
  /** A plan card its Critique press sent away reached the stage: the send-away ends (`endCritiqueAway`). */
  critiqueBack?(card: Card): void;
  /** Read the task's change now if the read after its helper's turn is still owed. */
  readAfterTurn?(taskId: string): void;
  /**
   * The merged line a story note carries once its change's receipt says
   * merged; undefined while it has not, and for any other card.
   */
  mergedLine?(card: Card): string | undefined;
  /**
   * Another of the task's pull requests the record keeps that has not
   * merged, besides the one its completion offer merges.
   */
  otherChangeOpen?(taskId: string): boolean;
  followupNotice(taskId: string): string | undefined;
  /**
   * Whether the person's choice on this card still waits on its author's
   * lane, not yet handed to a turn (`InboxStore.holdsUndeliveredChoice`).
   * Absent reads as heard.
   */
  choiceUnheard?(card: Card): boolean;
  broadcastStudioCounts(): void;
  broadcastEvent: (event: GmEvent) => void;
  broadcastCards: (cards: Card[]) => void;
  presentationChanged?: () => void;
  /** One card's thread, whole, after any message lands on it (phase 1). */
  broadcastThread?: (thread: CardThread) => void;
  /**
   * The person chose an action on a card or closed it: the message it may
   * answer hears it (`AskEnding.personResponded`).
   */
  personResponded?: (card: Card, response: CardResponse, action?: string) => void;
  /**
   * A card was placed, revised or released onto the stage from its
   * close-out hold: a notice it answers may be taken back.
   */
  cardPlaced?: (card: Card) => void;
  /**
   * A helper's card first reached the stage: the app takes its choice when
   * a Decision cards setting allows it (`CardActions.chooseAutomatically`),
   * before any broadcast or phone push shows it. Whether it chose.
   */
  chooseAutomatically?: (card: Card) => boolean;
  /**
   * A helper's card on the stage was revised or came back after the
   * person's reply: Recommend defaults' untouched picks follow its newest
   * recommendation (`CardActions.recommendAgain`).
   */
  recommendAgain?: (card: Card) => void;
  /**
   * What the person left on an open card's draft as its author puts it off,
   * read before the resolve deletes it (`CardDrafts.kept`); absent, nothing
   * is kept.
   */
  keptDraft?: (cardId: string) => KeptCardDraft | undefined;
  /** A put-off card came back: what the person left on it becomes its new opening's draft (`CardDrafts.giveBack`). */
  giveBackDraft?: (cardId: string, lifecycle: string | undefined, draft: KeptCardDraft) => void;
  /** The app build every observation is stamped with (docs/card-evidence.md). */
  build?: string;
  /**
   * A card answer carries a correlated response (an earlier task's one writer):
   * check it names a live request, this card's lifecycle and the person
   * message the line answers, before anything is written; then save it in
   * the same transaction as the line. Absent, a response is refused.
   */
  checkCardResponse?: (
    taskId: string,
    response: StudioResponse,
    card: { id: string; lifecycleId?: string; messageId?: number },
  ) => void;
  submitCardResponse?: (
    taskId: string,
    response: StudioResponse,
    text: string,
    line: { cardId: string; messageId: number; clarification?: true },
  ) => void;
};

/**
 * The open stack as its owners share it (`CardThreads`, `CardEmits`): the
 * cards and what the stage holds back (`CardStage`), the one evidence writer, and the
 * stack's own moves, so a write from any owner lands, places and broadcasts
 * the way every other write does.
 */
export type CardStack = {
  cards: Map<string, Card>;
  stage: CardStage;
  evidence: CardEvidence;
  shown(id: string): Card | undefined;
  snapshot(): Card[];
  addMessage: CardService["addMessage"];
  placed(card: Card): void;
  scheduleBroadcast(): void;
  broadcastSnapshot(): void;
  topPriority(floor: number): number;
  othersOpen(taskId: string, except: string | undefined): boolean;
  resolve: CardService["resolve"];
  ended: Pick<CardService["ended"], "has" | "get">;
  /** Where a card stands for the person (`CardService.place`). */
  place: CardService["place"];
};
