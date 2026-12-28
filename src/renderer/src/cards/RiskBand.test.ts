import { RISK_DIMENSIONS, type RiskAssessment, type RiskDimension } from "@shared/risk";
import { describe, expect, it } from "vitest";
import { riskReading } from "./RiskBand";

const risk = (levels: Partial<Record<RiskDimension, ["medium" | "high", string]>>) =>
  ({
    declared: Object.fromEntries(
      RISK_DIMENSIONS.map((dimension) => {
        const [level, why] = levels[dimension] ?? ["low", "Fine."];
        return [dimension, { level, why }];
      }),
    ),
  }) as unknown as RiskAssessment;

describe("a card's risk warning", () => {
  it("says nothing where nothing can be lost", () => {
    expect(riskReading(risk({}))).toBeNull();
    expect(riskReading(risk({ novelty: ["medium", "New code."] }))).toBeNull();
  });

  it("says nothing on a small change that nobody rated", () => {
    const why = "Not rated.";
    const levels = Object.fromEntries(RISK_DIMENSIONS.map((name) => [name, ["medium", why]]));
    expect(riskReading(risk(levels as Parameters<typeof risk>[0]))).toBeNull();
  });

  it("stays quiet for a change that only touches a second area", () => {
    expect(riskReading(risk({ blast: ["medium", "The meter and its row."] }))).toBeNull();
  });

  it("warns at a middle rating only for what a person can lose", () => {
    expect(riskReading(risk({ undo: ["medium", "Old saves may break."] }))).toEqual({
      level: "medium",
      reasons: ["Old saves may break."],
    });
  });

  it("is high as soon as one rating is, and says at most two reasons, worst first", () => {
    const reading = riskReading(
      risk({
        novelty: ["high", "Never tried."],
        blast: ["high", "Every level changes."],
        undo: ["high", "Saves are gone."],
        sensitivity: ["medium", "Not said."],
      }),
    );
    expect(reading).toEqual({
      level: "high",
      reasons: ["Saves are gone.", "Every level changes."],
    });
  });
});
