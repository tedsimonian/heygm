import { type HomeQuestionOptions, homeQuestionTurns } from "../session/homeQuestionTurns";
import type { QuestionTurns, QuestionUsage } from "../session/questionTurns";

/** One turn without tools about a game, on the person's own model: new answers, and what players wrote. */
export type GameTurns = {
  turns: Pick<QuestionTurns, "turn" | "pinState">;
  /** The models in use, each with its slot. */
  slotted: () => { provider: string; id: string; slot?: string }[];
  recordUsage: (input: { taskId: string } & QuestionUsage) => void;
};

/** A middle model does these well enough; the costliest kind is never taken for them. */
export function middleModel({
  turns,
  slotted,
}: Pick<GameTurns, "turns" | "slotted">): { provider: string; id: string } | undefined {
  const ready = slotted().filter((model) => turns.pinState(model) === "ready");
  const named = ["medium", "high", "low"]
    .map((slot) => ready.find((model) => model.slot === slot))
    .find((model) => model !== undefined);
  return named && { provider: named.provider, id: named.id };
}

export function startGameTurns(
  options: HomeQuestionOptions & Pick<GameTurns, "recordUsage">,
): GameTurns {
  return {
    turns: homeQuestionTurns(options),
    slotted: options.models.availableModels,
    recordUsage: options.recordUsage,
  };
}
