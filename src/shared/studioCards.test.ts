import { describe, expect, it } from "vitest";
import type { Card, CardAction } from "./cards.ts";
import { studioKindOf, waitsInFinished } from "./studioCards.ts";

const choice: CardAction = { id: "a", label: "Use it", kind: "primary" } as CardAction;
const host = (op: string) => ({ ...choice, effect: { kind: "host", op } }) as CardAction;
const card = (facts: Partial<Card>) =>
  ({ author: "firstmate", actions: [], ...facts }) as unknown as Card;

describe("what a card is in the studio", () => {
  it.each([
    ["the GM's card with a button", card({ actions: [choice] }), "ask"],
    ["the GM's card that asks in its body", card({ asking: true }), "ask"],
    ["the GM's card with nothing to answer", card({}), "news"],
    ["a helper's report", card({ author: "crewmate" }), "news"],
    ["HeyGM's note that something stopped", card({ author: "host" }), "problem"],
    [
      "HeyGM's card that starts it again",
      card({ author: "host", actions: [host("try-again")] }),
      "problem",
    ],
    [
      "HeyGM's card that asks to join a change",
      card({ author: "host", actions: [host("merge")] }),
      "ask",
    ],
  ] as const)("%s", (_name, subject, kind) => {
    expect(studioKindOf(subject)).toBe(kind);
    expect(waitsInFinished(subject)).toBe(kind === "news");
  });

  it("brings news forward when it answers the person, or its author keeps it in front", () => {
    expect(waitsInFinished(card({ answering: true } as Partial<Card>))).toBe(false);
    expect(waitsInFinished(card({ holdsPlace: true } as Partial<Card>))).toBe(false);
    expect(waitsInFinished(card({ author: "crewmate", answering: true } as Partial<Card>))).toBe(
      true,
    );
  });
});
