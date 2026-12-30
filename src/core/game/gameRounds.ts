import { isAnswerPart, type PlanPart } from "@shared/planParts";

/**
 * Whether an approved plan's part waits for the person's own yes
 * (docs/game-path.md, "Rounds"). In a game (`GameNotebook.isGame`) each round
 * ends with the person playing it, and a round is paid work, so a part built
 * on another part's change is filed for later and never starts because that
 * part merged.
 */
export function waitsForRound(
  part: Pick<PlanPart, "needs">,
  parts: readonly PlanPart[],
  game: boolean,
): boolean {
  return (
    game &&
    part.needs.some(({ on }) => parts.some((other) => other.id === on && !isAnswerPart(other)))
  );
}
