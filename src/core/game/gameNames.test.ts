import { describe, expect, it } from "vitest";
import type { QuestionTurn, QuestionUsage } from "../session/questionTurns";
import { GameNames } from "./gameNames";

const IDEA = "I want a game where you steer a small ferry at night and carry letters";

function names(answer: string | { failed: string }) {
  const asked: { text: string; named?: unknown }[] = [];
  const paid: string[] = [];
  const usage = { totalTokens: 9 } as unknown as QuestionUsage;
  const turn: QuestionTurn =
    typeof answer === "string" ? { text: answer, source: "stand-in/small", usage } : answer;
  const made = new GameNames({
    turns: {
      turn: async (input) => {
        asked.push(input);
        return turn;
      },
    },
    recordUsage: ({ taskId }) => void paid.push(taskId),
  });
  return { made, asked, paid };
}

describe("a name for a game", () => {
  it("asks once, leaves the model to the cheapest one, and records what it used", async () => {
    const { made, asked, paid } = names('{"name": " Night Ferry "}');
    expect(await made.make(IDEA)).toBe("Night Ferry");
    expect(asked).toHaveLength(1);
    expect(asked[0]?.text).toBe(IDEA);
    expect(asked[0]?.named).toBeUndefined();
    expect(paid).toEqual(["game-name"]);
  });

  it("reads only the start of a long idea", async () => {
    const { made, asked } = names('{"name": "Night Ferry"}');
    await made.make(IDEA.repeat(500));
    expect(asked[0]?.text).toHaveLength(2000);
  });

  it.each([
    ["no JSON", "Night Ferry"],
    ["an empty name", '{"name": " "}'],
    ["the idea given back", JSON.stringify({ name: IDEA })],
    ["a name of two lines", '{"name": "Night\\nFerry"}'],
    ["no answer", { failed: "timeout" }],
  ])("gives none for %s", async (_, answer) => {
    expect(await names(answer).made.make(IDEA)).toBeNull();
  });
});
