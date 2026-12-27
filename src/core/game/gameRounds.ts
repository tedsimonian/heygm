import { existsSync } from "node:fs";
import { join } from "node:path";
import { isAnswerPart, type PlanPart } from "@shared/planParts";
import type { RepoView } from "@shared/repos";
import { GAME_FOLDER, JOURNEY_FILE } from "./gamePaths";

/**
 * Whether an approved plan's part waits for the person's own yes
 * (docs/game-path.md, "Rounds"). In a game each round ends with the person
 * playing it, and a round is paid work, so a part built on another part's
 * change is filed for later and never starts because that part merged.
 */
export function waitsForRound(
  part: Pick<PlanPart, "id" | "kind" | "needs">,
  parts: readonly PlanPart[],
  repo: Pick<RepoView, "path"> | undefined,
): boolean {
  const builtOnAnother = part.needs.some(({ on }) =>
    parts.some((other) => other.id === on && !isAnswerPart(other)),
  );
  return (
    builtOnAnother && repo !== undefined && existsSync(join(repo.path, GAME_FOLDER, JOURNEY_FILE))
  );
}
