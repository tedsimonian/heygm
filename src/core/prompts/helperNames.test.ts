import { cardMetaWords, FIRSTMATE_CARD_META } from "@shared/cards";
import { HELPER_KINDS, helperName } from "@shared/helperNames";
import { inLanguage } from "@shared/i18n/current";
import { expect, it } from "vitest";
import { CARD_AUTHORING, CREWMATE_CARD_AUTHORING } from "./cardContract";

it("names every helper by its kind of work, and every reader of the card rules knows the names", () => {
  expect(helperName("art")).toBe("art guy");
  const names = HELPER_KINDS.map(helperName);
  expect(new Set(names).size).toBe(names.length);
  for (const name of names) {
    expect(name).toMatch(/ guy$/);
    expect(CARD_AUTHORING).toContain(name);
    expect(CREWMATE_CARD_AUTHORING).toContain(name);
  }
  expect(inLanguage("pt-BR", () => helperName("sound"))).toBe("cara do som");
});

it("heads the GM's own cards with GM, never the old name", () => {
  expect(cardMetaWords(FIRSTMATE_CARD_META)).toBe("GM");
});
