import type { Card } from "@shared/cards";
import { withPersonsWords } from "@shared/factory/gameVersions";
import type { TaskService } from "../tasks/taskService";
import { ownMerge } from "./reworkHold";

/**
 * What the person wrote under a game's merge card, kept with the version they
 * wrote about (docs/game-judge.md, "What is kept"). Work with no game
 * versions keeps nothing.
 */
export function noteGameWords(
  tasks: Pick<TaskService, "get" | "delivery">,
  card: Card,
  words: string[],
): void {
  if (!card.taskId || !ownMerge(card)) return;
  const kept = tasks.get(card.taskId)?.delivery?.gameVersions ?? [];
  const gameVersions = withPersonsWords(kept, words.join("\n").trim());
  if (gameVersions) tasks.delivery.recordChangeEvidence(card.taskId, { gameVersions });
}
