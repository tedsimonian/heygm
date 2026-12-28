import type { FreshAsk } from "@shared/game/ownAnswers";
import { type Journey, newJourney } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { describe, expect, it } from "vitest";
import type { QuestionUsage } from "../session/questionTurns";
import { FreshChoices } from "./freshChoices";

const model = (id: string, slot?: string) => ({
  provider: "stand-in",
  id,
  ...(slot ? { slot } : {}),
});
const ask: FreshAsk = {
  question: "size",
  asked: "How big should it be?",
  seen: ["A few minutes", "An evening"],
  words: "one bus ride",
};

function thinker(text: string, models = [model("big", "high"), model("middle", "medium")]) {
  const asked: { id: string; instruction: string; text: string }[] = [];
  const paid: string[] = [];
  const fresh = new FreshChoices({
    turns: {
      pinState: (one) => (one?.id === "resting" ? "unavailable" : "ready"),
      turn: async (turn) => {
        asked.push({ id: turn.named?.id ?? "", instruction: turn.instruction, text: turn.text });
        return { text, usage: { totalTokens: 9 } as unknown as QuestionUsage };
      },
    } as ConstructorParameters<typeof FreshChoices>[0]["turns"],
    slotted: () => models,
    recordUsage: ({ taskId }) => void paid.push(taskId),
  });
  return { fresh, asked, paid };
}
const journey = (): Journey =>
  newJourney({ name: "Lantern", way: "idea" }, "2026-12-27T00:00:00.000Z");
const choices = (...titles: string[]) =>
  JSON.stringify({ choices: titles.map((title) => ({ title, about: "You see it." })) });

describe("new answers to a question", () => {
  it("asks a middle model once, with the question, what was seen and what was typed", async () => {
    const { fresh, asked, paid } = thinker(`Here: ${choices("A bus ride", "Two stops")}`);
    const got = await fresh.think(journey(), ask);
    expect(got.map(({ title }) => title)).toEqual(["A bus ride", "Two stops"]);
    expect(asked).toHaveLength(1);
    expect(asked[0]?.id).toBe("middle");
    for (const words of [ask.asked, ...ask.seen, ask.words])
      expect(asked[0]?.text).toContain(words);
    expect(asked[0]?.instruction).not.toContain("SVG");
    expect(paid).toEqual(["game-choices"]);
  });

  it("asks for drawings on a question of looks, and keeps only what is a drawing", async () => {
    const { fresh, asked } = thinker(
      JSON.stringify({
        choices: [
          { title: "Paper", about: "Cut paper.", picture: "<svg></svg>" },
          { title: "Clay", about: "Soft clay.", picture: "a clay ball" },
          { about: "no title" },
        ],
      }),
    );
    expect(await fresh.think(journey(), { ...ask, question: "style" })).toEqual([
      { title: "Paper", about: "Cut paper.", picture: "<svg></svg>" },
      { title: "Clay", about: "Soft clay." },
    ]);
    expect(asked[0]?.instruction).toContain("SVG");
  });

  it("shows four at most", async () => {
    const { fresh } = thinker(choices("a", "b", "c", "d", "e"));
    expect(await fresh.think(journey(), ask)).toHaveLength(4);
  });

  it("says what to do when no AI is ready, and when the answer cannot be read", async () => {
    const none = thinker("", [model("resting", "medium"), model("plain")]);
    await expect(none.fresh.think(journey(), ask)).rejects.toThrow(m.gameFreshNoModel());
    expect(none.asked).toHaveLength(0);
    const lost = thinker("I would rather not.");
    await expect(lost.fresh.think(journey(), ask)).rejects.toThrow(m.gameFreshFailed());
    expect(lost.paid).toHaveLength(1);
  });
});
