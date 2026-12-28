import { holds, parseCondition } from "./expr";
import type { StoryLine, StoryState } from "./types";

/** Whether one condition holds; one nobody can read holds for no line, so a slip never puts words in a mouth. */
function fits(condition: string, state: StoryState): boolean {
  const parsed = parseCondition(condition);
  return parsed.ok && holds(parsed.ast, state);
}

/**
 * What somebody says now (docs/story.md, "Lines"): of the lines whose
 * conditions all hold, the ones with the most of them. More than one when
 * they fit equally well, and the game says any.
 */
export function linesNow<T extends StoryLine>(lines: readonly T[], state: StoryState): T[] {
  const open = lines.filter(
    ({ text, when }) => text.trim() !== "" && when.every((condition) => fits(condition, state)),
  );
  const most = Math.max(0, ...open.map(({ when }) => when.length));
  return open.filter(({ when }) => when.length === most);
}
