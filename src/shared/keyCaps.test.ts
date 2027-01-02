import { describe, expect, it } from "vitest";
import { inLanguage } from "./i18n/current";
import * as m from "./i18n/messages.generated";
import { COMMAND_IDS, DEFAULT_BINDINGS, keyHint } from "./keyboard";
import { keyCapFaces, keyName, keyWords, markKey, withoutKeyMarks } from "./keyCaps";
import { presetKeymap, resolveBindings } from "./keymap";
import { PRESET_IDS } from "./keyPresets";

const caps = (label: string, windows = false) =>
  keyCapFaces(label, windows).map((press) => press.map((face) => face.raw));

describe("a hint as the keys on a keyboard", () => {
  it("draws every key of a chord, and the second press of two after it", () => {
    expect(caps("Ctrl+Shift+L")).toEqual([["Ctrl", "Shift", "L"]]);
    expect(caps("Ctrl+K S")).toEqual([["Ctrl", "K"], ["S"]]);
    expect(caps("⌥⇧⌘]")).toEqual([["⌥", "⇧", "⌘", "]"]]);
    expect(caps("Ctrl+Plus")).toEqual([["Ctrl", "Plus"]]);
    expect(caps("+")).toEqual([["+"]]);
  });

  it("names the Windows key as a Windows keyboard does", () => {
    expect(keyCapFaces("Super", true)[0]?.[0]).toMatchObject({ text: "Win", picture: "windows" });
    expect(keyCapFaces("Super")[0]?.[0]).toMatchObject({ text: "Super" });
  });

  it("leaves words that are not keys whole", () => {
    expect(caps("Cursor mode")).toEqual([["Cursor mode"]]);
  });

  it("splits every key any preset gives into single keys, on every system", () => {
    for (const system of ["mac", "ctrl"] as const)
      for (const preset of PRESET_IDS) {
        const bindings = resolveBindings(presetKeymap(preset), [], system);
        for (const id of COMMAND_IDS) {
          const hint = keyHint(id, bindings, system);
          for (const face of hint ? keyCapFaces(hint).flat() : [])
            expect(face.raw, `${preset} ${id}: ${hint}`).toMatch(
              /^(.|Ctrl|Alt|Shift|Super|Plus|Minus|Space|Enter|Esc|Tab|Backspace|Home|End|Delete|Page(Up|Down)|F\d+)$/u,
            );
        }
      }
    expect(DEFAULT_BINDINGS["commands.search"].length).toBeGreaterThan(0);
  });
});

describe("a sentence's keys", () => {
  it("finds the marked key wherever a language puts it, and the plain words without it", () => {
    const words = m.shellPromptReturnToMessage({ key: markKey("i") });
    expect(keyWords(words)).toEqual([
      { words: "press " },
      { key: "i" },
      { words: " to write a message" },
    ]);
    expect(withoutKeyMarks(words, false)).toBe("press i to write a message");
    const talk = `hold right ${markKey("Super")} to talk`;
    expect(withoutKeyMarks(talk, true)).toBe("hold right Win to talk");
    expect(withoutKeyMarks(talk, false)).toBe("hold right Super to talk");
  });

  it("finds Enter and Esc in the recorder's hint in every language", () => {
    for (const language of [
      "en",
      "ar",
      "cs",
      "de",
      "es",
      "fr",
      "ja",
      "ko",
      "pl",
      "pt-BR",
      "ru",
      "vi",
      "zh-Hans",
      "zh-Hant",
    ]) {
      const hint = inLanguage(language, () => m.settingsKeyboardPrefixKeys());
      const keys = keyWords(hint).flatMap((part) => ("key" in part ? [part.key] : []));
      expect(keys, language).toEqual(["Enter", "Esc"]);
      const join = keyWords(inLanguage(language, () => m.editorTreeJoinPick()));
      expect(
        join.filter((part) => "key" in part),
        language,
      ).toEqual([{ key: "Enter" }]);
    }
  });
});

it("one key's name in words follows the computer's own keyboard", () => {
  expect(keyName("Super", true)).toBe("Win");
  expect(keyName("Super", false)).toBe("Super");
  expect(keyName("⌥", false)).toBe("⌥");
  // A key drawn as a picture alone keeps its sign, never an empty name.
  expect(keyName("⇧", false)).toBe("⇧");
});
