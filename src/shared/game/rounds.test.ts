import { describe, expect, it } from "vitest";
import { type RoundPart, roundFix, roundNumbers, usdPerPart } from "./rounds";

const LINE = "Falling never sends you far back.";
const good = (usd: number | null = 1): RoundPart => ({
  versions: [{ head: "a", at: 1, check: "passed" }],
  usd,
});
const broken = (...lines: string[]): RoundPart => ({
  versions: [
    {
      head: "a",
      at: 1,
      judge: "breaks",
      sentBack: ["judge"],
      broke: lines.map((line) => ({ line, shows: `${line} is gone` })),
    },
    { head: "b", at: 2, judge: "breaks", broke: lines.map((line) => ({ line })) },
  ],
  usd: 2,
});
const wrote = (words: string, follows = true): RoundPart => ({
  versions: [
    { head: "a", at: 1, words, sentBack: ["person"] },
    ...(follows ? [{ head: "b", at: 2 }] : []),
  ],
  usd: 3,
});

describe("how a round went", () => {
  it("counts parts that passed the first time and versions sent back", () => {
    const failed: RoundPart = {
      versions: [
        { head: "a", at: 1, check: "failed", sentBack: ["check"] },
        { head: "b", at: 2 },
      ],
      usd: 1,
    };
    const parts = [good(), broken(LINE), wrote("Slower"), wrote("Why?", false), failed];
    expect(roundNumbers(2, 9, parts)).toEqual({
      round: 2,
      end: 9,
      parts: 5,
      passedFirst: 2,
      sentBack: { check: 1, judge: 1, person: 1 },
      usd: 10,
    });
  });

  it("names no cost when one part has none", () => {
    expect(usdPerPart(roundNumbers(1, 9, [good(1), good(2)]))).toBe(1.5);
    expect(usdPerPart(roundNumbers(1, 9, [good(1), good(null)]))).toBeNull();
  });

  it("finds the reason that came back in the most parts", () => {
    const other = "The moth is never alone.";
    expect(roundFix([broken(other), broken(LINE), broken(LINE)])).toEqual({
      by: "judge",
      words: LINE,
      shows: `${LINE} is gone`,
      parts: 2,
    });
    // One part broke it in two versions, which is one part.
    expect(roundFix([broken(LINE)])?.parts).toBe(1);
    expect(roundFix([wrote("Slower"), broken(LINE)])?.by).toBe("judge");
    expect(roundFix([wrote("Slower")])).toEqual({ by: "person", words: "Slower", parts: 1 });
  });

  it("asks for no check twice, and for none about a question or a clean round", () => {
    expect(roundFix([broken(LINE)], [LINE])).toBeUndefined();
    expect(roundFix([wrote("Why?", false), good()])).toBeUndefined();
  });
});
