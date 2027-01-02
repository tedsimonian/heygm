import { cardMetaWords, GM_CARD_META } from "@shared/cards";
import { HELPER_KINDS, helperName } from "@shared/helperNames";
import { inLanguage } from "@shared/i18n/current";
import { expect, it } from "vitest";
import { CARD_AUTHORING, HELPER_CARD_AUTHORING } from "./cardContract";

it("names every helper by its kind of work, and every reader of the card rules knows the names", () => {
  expect(helperName("art")).toBe("art guy");
  const names = HELPER_KINDS.map(helperName);
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) {
    expect(name).toMatch(/ guy$/);
    expect(CARD_AUTHORING).toContain(name);
    expect(HELPER_CARD_AUTHORING).toContain(name);
  }
  // "Guy" is a name here, not a man: a card that says "he" picks one for the user.
  for (const words of [CARD_AUTHORING, HELPER_CARD_AUTHORING])
    expect(words).toContain("a helper they, never he, by its kind of work");
  expect(inLanguage("pt-BR", () => helperName("sound"))).toBe("cara do som");
});

it("heads the GM's own cards with GM, never the old name", () => {
  expect(cardMetaWords(GM_CARD_META)).toBe("GM");
});
