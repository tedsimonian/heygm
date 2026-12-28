import { describe, expect, it } from "vitest";
import { HELPER_KINDS, helperName } from "./helperNames";
import {
  isSettingsOnly,
  WORD_GROUPS,
  WORD_IDS,
  wordAnswers,
  wordForms,
  wordName,
  wordPattern,
  wordsIn,
  wordText,
} from "./heygmWords";
import { inLanguage } from "./i18n/current";
import { isPseudoLanguage } from "./i18n/languages";
import { CATALOG_LANGUAGES } from "./i18n/messages.generated";
import { findWords } from "./wordMatch";

function found(text: string): string[] {
  const { source, ids } = wordPattern(WORD_IDS);
  return findWords(text, new RegExp(source, "gu"), ids).map(
    ({ id, start, end }) => `${id}:${text.slice(start, end)}`,
  );
}

const SPOKEN = CATALOG_LANGUAGES.filter((tag) => !isPseudoLanguage(tag));

describe("HeyGM's own words", () => {
  it.each(SPOKEN)("finds every word by its name in %s", (tag) => {
    inLanguage(tag, () => {
      for (const id of WORD_IDS) {
        for (const form of wordForms(id)) {
          expect(form, id).toBe(form.trim());
          expect(found(form), `${tag} ${form}`).toEqual([`${id}:${form}`]);
        }
        expect(wordText(id).length, id).toBeGreaterThan(5);
        expect(
          wordText(id).length,
          `${tag} ${id} is short enough to read at a glance`,
        ).toBeLessThan(200);
      }
    });
  });

  it.each(SPOKEN)("explains every kind of helper in %s", (tag) => {
    inLanguage(tag, () => {
      for (const kind of HELPER_KINDS)
        expect(found(helperName(kind)), `${tag} ${kind}`).toEqual([`${kind}:${helperName(kind)}`]);
    });
  });

  it("reads a sentence as a person does", () => {
    expect(found("I will give this to the art guy, then the Coding guy adds it.")).toEqual([
      "art:art guy",
      "code:Coding guy",
    ]);
    expect(found("Your GM's helpers work in working copies.")).toEqual([
      "gm:GM",
      "helper:helpers",
      "workingCopy:working copies",
    ]);
    expect(found("Pick a game\nengine")).toEqual(["engine:game\nengine"]);
  });

  it("leaves longer words, paths and addresses alone", () => {
    expect(found("GMs demoed democracy at demo.example.com, /demo/run and gm")).toEqual([]);
    expect(found("Done with the demo.")).toEqual(["demo:demo"]);
  });

  it("finds a word in the list by how it, or a word in its meaning, starts", () => {
    const answers = (search: string) => WORD_IDS.filter((id) => wordAnswers(id, search));
    expect(answers("art")).toEqual(["art"]);
    expect(answers(" Unity ")).toEqual(["engine", "mcp"]);
    expect(answers("(")).toEqual([]);
    expect(answers("")).toEqual(WORD_IDS);
    inLanguage("ja", () => expect(answers("効果音")).toEqual(["sound"]));
  });

  it("puts every word in one group, each with a name of its own", () => {
    expect(WORD_GROUPS.flatMap(wordsIn).toSorted()).toEqual(WORD_IDS.toSorted());
    expect(new Set(WORD_IDS.map(wordName)).size).toBe(WORD_IDS.length);
  });

  it("keeps words a game has too to Settings", () => {
    expect(["token", "skill", "model", "secret"].every((id) => isSettingsOnly(id as "token"))).toBe(
      true,
    );
    expect(isSettingsOnly("art")).toBe(false);
  });
});
