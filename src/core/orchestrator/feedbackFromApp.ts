import * as m from "@shared/i18n/messages.generated";
import { RUNS_ON_THIS_MAC } from "@shared/repos";
import type { WorkShapeAsk } from "@shared/routingPolicy";
import type { PersonInputPlace } from "../devices/personPlaces";
import type { AskRecord } from "../storage/askStore";
import type { SpawnIntent } from "./intentBrief";

/**
 * /feedback while the GM cannot answer (docs/feedback.md, "When the
 * GM cannot answer"; the person's Approve and build on an earlier task's
 * plan, part feedback-when-stuck). /feedback reaches HeyGM's maker only
 * through the GM, so a GM that cannot answer stalls the one
 * way to report that it cannot. The app reads two typed facts it holds and
 * then starts the feedback task itself, the way the Feedback runbook's
 * gm guide does; otherwise the GM handles /feedback as
 * every other message. What the words mean stays the helper's judgment.
 */

/** Why the app judged the GM unable to answer. */
export type GmStuck = "turn-failed" | "answer-missing";

/** The Feedback runbook, whose helper skill drafts the report. */
export const FEEDBACK_RUNBOOK_ID = "feedback";

/**
 * The typed facts the app holds: whether the GM's failure card is
 * up (it goes up when a turn fails and comes down when one succeeds), and
 * the newest message the GM was handed.
 */
export type StuckFacts = {
  failureCardUp: boolean;
  newest?: Pick<AskRecord, "delivery" | "takenBackAt">;
};

/**
 * Its latest turn failed, else the newest message it was handed ended with
 * no answer after its one retry: the message whose missed-message notice the
 * app raised (`unresolved`), whether the person since chose Leave it or
 * left it up. A message the person took back says nothing either way.
 */
export function gmStuck(facts: StuckFacts): GmStuck | undefined {
  if (facts.failureCardUp) return "turn-failed";
  const newest = facts.newest;
  if (newest?.delivery === "unresolved" && newest.takenBackAt === undefined)
    return "answer-missing";
  return undefined;
}

/** Where the /feedback message was typed, as the guide asks the GM to pass it on. */
export type FeedbackTypedAt = {
  /** The card it was a reply under. */
  card?: { id: string; title: string };
  /** The task open beside it: its record card, or the helper tab it was typed in. */
  task?: { key: string; title: string };
  place?: PersonInputPlace;
};

function whereTyped(at: FeedbackTypedAt): string {
  // i18n-exempt: served to the helper's model, never shown to a person
  const box = at.card
    ? `as a reply under the card "${at.card.title}" (${at.card.id})`
    : at.task
      ? `with task ${at.task.key} ("${at.task.title}") open, in its record or its Helper tab`
      : "in the main message box";
  const place = at.place;
  // i18n-exempt: served to the helper's model, never shown to a person
  const from = !place
    ? "on this computer"
    : place.kind === "phone"
      ? `from a phone or iPad (${place.name})`
      : place.kind === "computer"
        ? `from the window of the computer ${place.name}`
        : "from the window on this computer";
  // i18n-exempt: served to the helper's model, never shown to a person
  return `The user typed it ${box}, ${from}.`;
}

// i18n-exempt: served to the helper's model, never shown to a person
const STUCK_WORDS: Record<GmStuck, string> = {
  "turn-failed": "the GM's latest turn had failed",
  "answer-missing":
    "the GM's answer to the user's newest message had gone missing after its one retry, and the app showed the notice 'Your GM may have missed your message'",
};

/** The goal of the feedback task the app starts, served to its helper. */
// i18n-exempt: served to the helper's model, never shown to a person
export const FEEDBACK_TASK_GOAL =
  "Turn the user's /feedback message into one report for HeyGM's maker with the feedback-report skill, and ask on your card before anything is published.";

/**
 * The feedback task as the guide has the GM start it: on this
 * computer, in no project, the person's words verbatim, where they typed
 * them, and the context the app knows. Text served to a model stays English.
 */
export function feedbackTask(
  words: string,
  stuck: GmStuck,
  at: FeedbackTypedAt,
): { title: string; intent: SpawnIntent; shape: WorkShapeAsk } {
  return {
    title: m.feedbackTaskTitle(),
    intent: {
      goal: FEEDBACK_TASK_GOAL,
      userWords: words,
      constraints: [
        { kind: "free", text: whereTyped(at) },
        {
          kind: "free",
          text: `The app started this task itself, not the GM: when the message was sent, ${STUCK_WORDS[stuck]}. Use it as context for what happened; the user's words say what the report is about.`,
        },
      ],
    },
    shape: { runs_on_ask: RUNS_ON_THIS_MAC },
  };
}
