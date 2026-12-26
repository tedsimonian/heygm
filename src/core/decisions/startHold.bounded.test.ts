/**
 * The merge offer's hold decision for a task the first mate set at its start
 * to merge by itself under one direction. It merges only when that direction
 * still stands as cited, its kept risk reading is clear, the change's declared
 * ratings pass its rule, and the merge question chose that this direction
 * covers the change. Everything else asks the person, an unsure or none choice
 * and an ask naming another direction included: the maintainer's rule is to
 * always ask when nothing the person said before permits it.
 * The gate, the batch and the dispatch read the decision through
 * `answerAsks`, which settleOwners.startSetMerge.test.ts drives end to end.
 *
 * A bounded check: every declared rating on every dimension (3^7, and none
 * declared), every reading the reading question can keep or not keep, every
 * choice and every way the cited direction can stand or not.
 */
import { RISK_DIMENSIONS, type RiskDeclaration, type RiskLevel } from "@shared/cards";
import { expect, it } from "vitest";
import {
  type MergeChoice,
  type MergeDirection,
  type RadarReading,
  startHold,
} from "./mergeQuestion";

const CITED = { id: "d-meter-fixes", revision: 3 };
const WORDS =
  "In meter, a fix for a broken main or a held batch merges on its own once all checks pass.";

const LEVELS: RiskLevel[] = ["low", "medium", "high"];

/** Every declaration of one level per dimension, and none declared. */
function* declarations(): Generator<RiskDeclaration | undefined> {
  yield undefined;
  const total = LEVELS.length ** RISK_DIMENSIONS.length;
  for (let n = 0; n < total; n++) {
    let rest = n;
    const declared: Partial<RiskDeclaration> = {};
    for (const dimension of RISK_DIMENSIONS) {
      declared[dimension] = { level: LEVELS[rest % LEVELS.length] as RiskLevel, why: "declared" };
      rest = Math.floor(rest / LEVELS.length);
    }
    yield declared as RiskDeclaration;
  }
}

const READINGS: (RadarReading | undefined)[] = [
  undefined,
  "none",
  "unsure",
  "merge-all-low",
  "merge-no-high",
  "ask-any-high",
  "ask-not-all-low",
  ...RISK_DIMENSIONS.map((dimension) => `ask-high-${dimension}` as const),
];

const CHOICES: MergeChoice[] = [
  `merge:d:${CITED.id}`,
  "merge:d:d-other",
  `ask:d:${CITED.id}`,
  "ask:d:d-other",
  "none",
  "unsure",
];

const STANDS: MergeDirection = {
  ...CITED,
  text: WORDS,
  scope: "meter",
  origin: "captain-turn",
  heard: { from: "turn" },
};
const DIRECTIONS: [string, MergeDirection | undefined][] = [
  ["stands", STANDS],
  ["revised", { ...STANDS, revision: CITED.revision + 1 }],
  ["unheard", { ...STANDS, heard: undefined }],
  ["not the captain's", { ...STANDS, origin: "agent" }],
  ["retired", undefined],
];

/** Whether the change's ratings let the reading's rule merge or make it ask, from its words. */
function ruleHolds(reading: RadarReading, risk: RiskDeclaration | undefined): boolean {
  const levels = risk ? RISK_DIMENSIONS.map((dimension) => risk[dimension].level) : undefined;
  switch (reading) {
    case "merge-all-low":
      return !levels || levels.some((level) => level !== "low");
    case "merge-no-high":
      return !levels || levels.includes("high");
    case "ask-any-high":
      return !levels || levels.includes("high");
    case "ask-not-all-low":
      return !levels || levels.some((level) => level !== "low");
    default: {
      if (!reading.startsWith("ask-high-")) return false;
      const dimension = reading.slice("ask-high-".length) as keyof RiskDeclaration;
      return !risk || risk[dimension].level === "high";
    }
  }
}

it("merges a start-set task only when its cited direction is chosen to cover the change and no rule of it asks, for every rating, reading, choice and direction", () => {
  let cases = 0;
  for (const risk of declarations())
    for (const reading of READINGS)
      for (const choice of CHOICES)
        for (const [state, current] of DIRECTIONS) {
          const expected =
            state !== "stands" ||
            reading === undefined ||
            reading === "unsure" ||
            ruleHolds(reading, risk) ||
            choice !== `merge:d:${CITED.id}`;
          const held = startHold(CITED, current, reading, choice, risk) !== undefined;
          if (held !== expected)
            expect(held, JSON.stringify({ risk, reading, choice, state })).toBe(expected);
          cases++;
        }
  expect(cases).toBe((LEVELS.length ** RISK_DIMENSIONS.length + 1) * 14 * 6 * 5);
});

it("names why it holds: the direction moved, an unclear reading, its risk rule, the question's ask, or no clear yes", () => {
  const allLow = Object.fromEntries(
    RISK_DIMENSIONS.map((dimension) => [dimension, { level: "low", why: "declared" }]),
  ) as RiskDeclaration;
  const covers = `merge:d:${CITED.id}` as const;
  expect(startHold(CITED, undefined, "none", covers, allLow)).toBe("changed");
  expect(startHold(CITED, STANDS, "unsure", covers, allLow)).toBe("unread");
  expect(startHold(CITED, STANDS, "merge-all-low", covers, undefined)).toBe("risk");
  expect(startHold(CITED, STANDS, "none", `ask:d:${CITED.id}`, allLow)).toBe("ask");
  expect(startHold(CITED, STANDS, "none", "unsure", allLow)).toBe("unsure");
  expect(startHold(CITED, STANDS, "none", "none", allLow)).toBe("unsure");
  expect(startHold(CITED, STANDS, "merge-all-low", covers, allLow)).toBeUndefined();
});
