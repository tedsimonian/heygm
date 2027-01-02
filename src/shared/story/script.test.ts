import { describe, expect, it } from "vitest";
import { scriptLines, scriptText, speakerOf, withLine } from "./script";

const knows = (name: string) => ["mara", "the ferryman"].includes(name.toLowerCase());

describe("a scene's script, line by line", () => {
  it("tells who speaks from what players see", () => {
    const lines = scriptLines(
      "Night. One rule: no light.\n\nMara: Every lamp went out.\nTHE SEA: Come.\nNote: later",
      knows,
    );
    expect(lines.map((line) => [speakerOf(line), line.text])).toEqual([
      ["", "Night. One rule: no light."],
      ["Mara", "Every lamp went out."],
      ["THE SEA", "Come."],
      ["", "Note: later"],
    ]);
  });
  it("gives back every letter of any script", () => {
    for (const body of [
      "",
      "\n",
      "Mara:",
      "Mara :  You?  \n\n\n  \nThe Ferryman:\tOne memory.\n",
      "\n\nA page.\nMARA: 10:30.\n ",
    ])
      expect(scriptText(scriptLines(body, knows))).toBe(body);
  });
  it("puts a new line after another one, or last", () => {
    const lines = scriptLines("Night.\n\nMara: Who?", knows);
    const line = { lead: "Mara: ", text: "Hello?" };
    expect(scriptText(withLine(lines, line, 0))).toBe("Night.\n\nMara: Hello?\nMara: Who?");
    expect(scriptText(withLine(lines, line))).toBe("Night.\n\nMara: Who?\nMara: Hello?");
    expect(scriptText(withLine([], line))).toBe("Mara: Hello?");
  });
});
