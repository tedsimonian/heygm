import { PATH_STEPS, type PathStepId } from "@shared/game/path";
import { describe, expect, it } from "vitest";
import { DOTS, STEP_PICTURES } from "./stepPictures";
import { LOOP_STEPS, ROW_MAX, stepRows } from "./stepRows";

describe("the step map's rows", () => {
  it("keeps every step once and in order, first at the top", () => {
    expect(stepRows(PATH_STEPS).flatMap((row) => row.steps)).toEqual([...PATH_STEPS]);
  });

  it("gives Build and Demo one row of their own", () => {
    expect(stepRows(PATH_STEPS).filter((row) => row.loop)).toEqual([
      { loop: true, steps: [...LOOP_STEPS] },
    ]);
  });

  it("takes any number of steps, and leaves none alone in a row", () => {
    for (let count = 2; count <= 13; count++) {
      const steps = Array.from({ length: count }, (): PathStepId => "idea");
      const rows = stepRows(steps);
      expect(rows.flatMap((row) => row.steps)).toHaveLength(count);
      for (const row of rows) {
        expect(row.steps.length).toBeLessThanOrEqual(ROW_MAX);
        expect(row.steps.length).toBeGreaterThan(1);
      }
    }
    expect(stepRows([])).toEqual([]);
  });

  it("keeps every step's picture on its label", () => {
    for (const blocks of Object.values(STEP_PICTURES))
      for (const [x, y, w, h] of blocks) {
        expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
        expect(x + w).toBeLessThanOrEqual(DOTS.columns);
        expect(y + h).toBeLessThanOrEqual(DOTS.rows);
      }
  });
});
