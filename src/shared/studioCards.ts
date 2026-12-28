import type { Card } from "./cards.ts";

/**
 * What a card is to the person in the studio (docs/renderer.md, "The three
 * facts"): a question that needs them, a problem, or news of finished work.
 * Questions and problems come forward one at a time; news waits in Finished
 * until it is pressed.
 */
export type StudioKind = "ask" | "problem" | "news";

/** The host's own buttons that get stopped work or a stopped GM going again. */
const RESCUES: ReadonlySet<string> = new Set([
  "retry-firstmate",
  "try-again",
  "move-flagship",
  "continue-task",
  "start-again",
]);

type Facts = Pick<
  Card,
  | "author"
  | "actions"
  | "holdsPlace"
  | "answering"
  | "asking"
  | "quick"
  | "requiredActions"
  | "attachment"
>;

export function studioKindOf(card: Facts): StudioKind {
  if (card.author === "host") {
    // A host note says what stopped and has no button that could help.
    const rescue = card.actions.some(
      ({ effect }) => effect?.kind === "host" && RESCUES.has(effect.op),
    );
    return card.actions.length === 0 || rescue ? "problem" : "ask";
  }
  const steps = card.requiredActions !== undefined;
  const handoff = card.attachment?.kind === "browser" && card.attachment.handoff === true;
  return card.actions.length > 0 || card.asking || steps || handoff ? "ask" : "news";
}

/**
 * Whether a card waits in Finished rather than taking the stage: news, unless
 * it answers what the person just asked or its author said to keep it in front.
 */
export function waitsInFinished(card: Facts): boolean {
  if (studioKindOf(card) !== "news" || card.holdsPlace) return false;
  return !(card.answering && (card.author === "firstmate" || card.quick));
}
