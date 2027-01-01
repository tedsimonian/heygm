/**
 * The merge offer's hold decision for a task the GM set at its start
 * to merge by itself under one direction. It merges only when that direction
 * still stands as cited, its words were read as permitting merges, no
 * direction's ban holds it, its kept risk reading is clear, the change's
 * declared ratings pass its rule, and the merge question chose that this
 * direction covers the change. Everything else asks the person, an unsure or
 * none choice and an ask naming another direction included: the maintainer's
 * rule is to always ask when nothing the person said before permits it.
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
import type { MergeWords } from "./mergeWords";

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
  ["not the user's", { ...STANDS, origin: "agent" }],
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
          const kept = { radar: reading, words: "permits" as const };
          const held = startHold(CITED, current, kept, choice, risk, false) !== undefined;
          if (held !== expected)
            expect(held, JSON.stringify({ risk, reading, choice, state })).toBe(expected);
          cases++;
        }
  expect(cases).toBe((LEVELS.length ** RISK_DIMENSIONS.length + 1) * 14 * 6 * 5);
});

const ALL_LOW = Object.fromEntries(
  RISK_DIMENSIONS.map((dimension) => [dimension, { level: "low", why: "declared" }]),
) as RiskDeclaration;
const UNDO_HIGH: RiskDeclaration = { ...ALL_LOW, undo: { level: "high", why: "declared" } };

const WORDS_READ: (MergeWords | undefined)[] = [
  undefined,
  "permits",
  "permits-bans-some",
  "permits-elsewhere",
  "asks",
  "bans-some",
  "bans-all",
  "nothing",
  "unsure",
];

/**
 * The merge a direction never permitted: the GM
 * cited a direction on how work is done, and the setting merged under it. A
 * merge set at start stands only while the cited direction's own words were
 * read as permitting merges, and no direction's ban holds it. The ratings are
 * the three an answer can turn on here: none declared, all low and one high.
 */
it("holds a start-set merge unless the cited direction's words permit merging and nothing bans it, for every words reading", () => {
  let cases = 0;
  for (const words of WORDS_READ)
    for (const banned of [false, true])
      for (const risk of [undefined, ALL_LOW, UNDO_HIGH])
        for (const radar of READINGS)
          for (const choice of CHOICES)
            for (const [state, current] of DIRECTIONS) {
              const merges =
                !banned &&
                state === "stands" &&
                (words === "permits" || words === "permits-bans-some") &&
                radar !== undefined &&
                radar !== "unsure" &&
                !ruleHolds(radar, risk) &&
                choice === `merge:d:${CITED.id}`;
              const hold = startHold(CITED, current, { radar, words }, choice, risk, banned);
              if ((hold === undefined) !== merges)
                expect(hold, JSON.stringify({ words, banned, risk, radar, choice, state })).toBe(
                  merges ? undefined : "held",
                );
              cases++;
            }
  expect(cases).toBe(9 * 2 * 3 * 14 * 6 * 5);
});

it("names why it holds: a ban, the direction moved, an unclear reading, words that permit nothing or nothing here, its risk rule, the question's ask, or no clear yes", () => {
  const covers = `merge:d:${CITED.id}` as const;
  const permits = "permits" as const;
  const held = (
    kept: Parameters<typeof startHold>[2],
    choice: MergeChoice = covers,
    risk: RiskDeclaration | undefined = ALL_LOW,
  ) => startHold(CITED, STANDS, kept, choice, risk, false);
  expect(startHold(CITED, STANDS, { radar: "none", words: permits }, covers, ALL_LOW, true)).toBe(
    "banned",
  );
  expect(startHold(CITED, undefined, {}, covers, ALL_LOW, false)).toBe("changed");
  expect(held({ radar: "unsure", words: permits })).toBe("unread");
  expect(held({ radar: "none", words: "unsure" })).toBe("unread");
  expect(held({ radar: "none" })).toBe("unread");
  expect(held({ radar: "none", words: "nothing" })).toBe("unpermitted");
  expect(held({ radar: "none", words: "asks" })).toBe("unpermitted");
  expect(held({ radar: "none", words: "permits-elsewhere" })).toBe("elsewhere");
  expect(
    startHold(CITED, STANDS, { radar: "merge-all-low", words: permits }, covers, undefined, false),
  ).toBe("risk");
  expect(held({ radar: "none", words: permits }, `ask:d:${CITED.id}`)).toBe("ask");
  expect(held({ radar: "none", words: permits }, "unsure")).toBe("unsure");
  expect(held({ radar: "none", words: permits }, "none")).toBe("unsure");
  expect(held({ radar: "merge-all-low", words: permits })).toBeUndefined();
});
