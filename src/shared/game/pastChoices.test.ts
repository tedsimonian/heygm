import { describe, expect, it } from "vitest";
import { picksOf } from "./answers";
import { changeMemory, type GameMemory, newGameMemory, pastChoice } from "./pastChoices";
import type { GameListing } from "./path";

const game = (name: string, startedAt: string, answers: Parameters<typeof picksOf>[0]) =>
  ({
    repoId: name,
    name,
    step: "idea",
    engine: null,
    problem: null,
    past: { startedAt, picks: picksOf(answers) },
  }) satisfies GameListing;
const older = game("Moth Post", "2026-12-01T00:00:00Z", { style: "pixel", hours: "few" });
const newer = game("Frog Road", "2026-12-20T00:00:00Z", { style: "paper" });
const now = { repoId: "third", answers: { look: "2d" } } as const;
const memory = (remembered: GameMemory["remembered"] = {}) => ({ ...newGameMemory(), remembered });

describe("past choices", () => {
  it("keeps what a person picks again, never what one game is about", () => {
    expect(
      picksOf({ pitch: "A moth", genre: "rpg2d", size: "tiny", stores: [], hours: "few" }),
    ).toEqual({ hours: "few" });
  });

  it("offers the newest other game that has an answer", () => {
    const games = [older, newer, { ...game("third", "2026-12-27", { style: "drawn" }) }];
    expect(pastChoice("style", now, games, memory()).last).toEqual({
      game: "Frog Road",
      picks: { style: "paper" },
    });
    expect(pastChoice("hours", now, games, memory()).last?.game).toBe("Moth Post");
    expect(pastChoice("work", now, games, memory())).toEqual({ remembered: null, last: null });
  });

  it("offers no look that this game cannot have, remembered or not", () => {
    const flatStyle = memory({ style: "pixel" });
    expect(pastChoice("style", now, [], flatStyle).remembered).toEqual({ style: "pixel" });
    const deep = { repoId: "third", answers: { look: "3d" } } as const;
    expect(pastChoice("style", deep, [older], flatStyle)).toEqual({ remembered: null, last: null });
  });

  it("says nothing once it is turned off, and with a home that keeps no memory", () => {
    const off = changeMemory(memory({ hours: "few" }), { suggest: false });
    expect(off.remembered).toEqual({ hours: "few" });
    for (const kept of [off, null])
      expect(pastChoice("hours", now, [older], kept)).toEqual({ remembered: null, last: null });
  });
});
