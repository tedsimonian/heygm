import type { BasicOutcome, GameCheckResult } from "@shared/factory/gameCheck";
import type { GameJudgement } from "@shared/factory/gameJudgement";
import { inLanguage } from "@shared/i18n/current";
import { type Said, wordSaid } from "@shared/i18n/said";
import { describe, expect, it } from "vitest";
import { gameFacts } from "./gameFacts";

const HEAD = "a".repeat(40);
const EARLIER = "b".repeat(40);
const words = (all: readonly unknown[] | undefined, language = "en") =>
  inLanguage(language, () => (all ?? []).map((one) => wordSaid(one as Said)).join(" "));

describe("a game on the merge card's fact strip", () => {
  // A look is never read as a tested game, and a game nobody opened never as a pass.
  it.each<[BasicOutcome, GameCheckResult[], string, string, string, string]>([
    ["ran", ["passed", "passed"], "ok", "opens and runs", "It runs without errors: passed.", ""],
    [
      "ran",
      ["passed", "failed"],
      "failed",
      "failed",
      "It opens and stays open: passed.",
      "It runs without errors: failed.",
    ],
    ["no-page", ["not-tested"], "warn", "not checked", "", "found none in this version."],
  ])("says what the basic check saw: %s %s", (basic, results, dot, value, rest, open) => {
    const rows = results.map((result, at) => ({
      id: ["opens", "clean-log"][at] ?? "",
      kind: "look" as const,
      what: "served to the helper",
      result,
    }));
    const [fact] = gameFacts({ gameCheck: { head: HEAD, at: 1, basic, rows } }, HEAD);
    expect(fact).toMatchObject({ fact: "game-check", dot });
    expect(words([fact?.value])).toBe(value);
    expect(words(fact?.rest)).toContain(rest);
    expect(words(fact?.needed)).toContain(open);
    if (!open) expect(fact?.needed).toEqual([]);
    expect(words([...(fact?.rest ?? []), ...(fact?.needed ?? [])])).not.toContain("served to");
  });

  const judged = (more: Partial<GameJudgement>): GameJudgement => ({
    head: HEAD,
    at: 1,
    answered: true,
    lines: [],
    ...more,
  });

  // The judge only advises: a break stands in the open, and anything less stays quiet.
  it.each([
    ["breaks", true, "warn", "1 line to look at"],
    ["holds", true, "ok", "found nothing"],
    ["cannot-tell", true, "ok", "could not tell"],
    ["holds", false, "ok", "could not judge"],
  ] as const)("shows what the judge said: %s, answered %s", (verdict, answered, level, value) => {
    const line = { line: "Falling never sends you far back.", verdict, shows: "It starts again." };
    const [fact] = gameFacts(
      { gameJudgement: judged({ answered, lines: answered ? [line] : [] }) },
      HEAD,
    );
    expect(fact).toMatchObject({ fact: "judge", level });
    expect(words([fact?.value])).toBe(value);
    expect(words(fact?.needed)).toBe(
      verdict === "breaks"
        ? "The judge doubts your line “Falling never sends you far back”: It starts again."
        : "",
    );
  });

  it("says in the open when a version edits the vision page itself, for that version alone", () => {
    const edits = { gameJudgement: judged({ editsVision: true }) };
    const [fact] = gameFacts(edits, HEAD);
    expect(fact?.level).toBe("warn");
    expect(words(fact?.needed, "de")).toBe("Diese Version ändert auch deine Visionsseite.");
    const [older] = gameFacts(edits, EARLIER);
    expect(older).toMatchObject({ level: "ok", needed: [] });
    expect(words([older?.value])).toBe("read an earlier version");
  });
});
