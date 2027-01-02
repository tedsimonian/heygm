import { describe, expect, test } from "vitest";
import { NOTE_GOT_IT_LABEL, noteDoneOf, wordedNoteDone } from "./cardLeave.ts";
import { inLanguage } from "./i18n/current.ts";
import * as m from "./i18n/messages.generated.ts";

// The note's Got it button and its rest words were typed English,
// so every language read "Got it" under a translated note.
describe("a live note's button", () => {
  test("reads as it always did in English, Done on an answer and Got it otherwise", () => {
    expect(noteDoneOf("HGM-7", false)).toMatchObject({
      label: "Got it",
      restWords: "Got it · the note stays on HGM-7's record",
      closesTask: false,
    });
    expect(noteDoneOf(undefined, false)).toMatchObject({
      label: "Got it",
      restWords: "Got it · the note stays saved",
      closesTask: false,
    });
    expect(noteDoneOf("HGM-7", true)).toMatchObject({
      label: "Done",
      restWords: "Done · closes HGM-7 as answered; the answer stays on its record",
      closesTask: true,
    });
    // An answer note with no task key cannot close anything, so it reads Got it.
    expect(noteDoneOf(undefined, true)).toMatchObject({ label: "Got it", closesTask: false });
  });

  test("is worded in the home's language, beside the facts it was worded from", () => {
    const french = inLanguage("fr", () => noteDoneOf("HGM-7", false));
    expect(french.label).toBe(inLanguage("fr", () => m.cardGotIt()));
    expect(french.label).not.toBe(NOTE_GOT_IT_LABEL);
    expect(french.restWords).toBe(inLanguage("fr", () => m.cardGotItRestRecord({ key: "HGM-7" })));
    expect(french.said).toEqual({
      label: { m: "cardGotIt" },
      restWords: { m: "cardGotItRestRecord", a: { key: "HGM-7" } },
    });
    // The past card saves and the helper's read wake names Got it in English.
    expect(inLanguage("fr", () => NOTE_GOT_IT_LABEL)).toBe("Got it");
  });

  test("reads in the window's own language whatever the home's", () => {
    const fromEnglishHome = noteDoneOf("HGM-7", false);
    expect(inLanguage("ar", () => wordedNoteDone(fromEnglishHome))).toEqual({
      label: "فهمت",
      restWords: "فهمت · تبقى الملاحظة في سجل HGM-7",
    });
    const answer = noteDoneOf("HGM-7", true);
    expect(inLanguage("ja", () => wordedNoteDone(answer))).toEqual({
      label: inLanguage("ja", () => m.cardAnswerDone()),
      restWords: inLanguage("ja", () => m.cardAnswerDoneRest({ key: "HGM-7" })),
    });
  });

  test("from a home before its facts reads as that home sent it", () => {
    const { said: _, ...older } = noteDoneOf(undefined, false);
    expect(inLanguage("ar", () => wordedNoteDone(older))).toEqual({
      label: "Got it",
      restWords: "Got it · the note stays saved",
    });
  });
});
