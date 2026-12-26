import type { PathStepId } from "@shared/game/path";

/** The steps a person goes round until the whole game is built (docs/game-path.md). */
export const LOOP_STEPS: readonly PathStepId[] = ["build", "demo"];

export type StepRow = { loop: boolean; steps: PathStepId[] };

/** How many steps one row of the map holds. */
export const ROW_MAX = 4;

/** The map's rows, first step at the top: the loop has a row of its own, so its steps are never split. */
export function stepRows(steps: readonly PathStepId[]): StepRow[] {
  const groups: StepRow[] = [];
  for (const step of steps) {
    const loop = LOOP_STEPS.includes(step);
    const last = groups.at(-1);
    if (last?.loop === loop) last.steps.push(step);
    else groups.push({ loop, steps: [step] });
  }
  return groups.flatMap(({ loop, steps: own }): StepRow[] => {
    if (loop) return [{ loop, steps: own }];
    // Even rows: five steps are three and two, never four and one.
    const count = Math.ceil(own.length / ROW_MAX);
    const start = (row: number) => Math.ceil((row * own.length) / count);
    return Array.from({ length: count }, (_, row) => ({
      loop,
      steps: own.slice(start(row), start(row + 1)),
    }));
  });
}
