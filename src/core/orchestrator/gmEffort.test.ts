// The approved plan's harness-fit part: a key in the home's settings file sets
// the effort the GM answers the person at; with none it stays medium.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { readGmEffort } from "./gmEffort";

function home(file?: string): string {
  const dir = scratchDir("heygm-gm-effort-");
  if (file !== undefined) writeFileSync(join(dir, "settings.json"), file);
  return dir;
}

describe("the GM's effort from the home's settings file", () => {
  it("stays medium, saying nothing, when the home has no settings file", () => {
    const notes: string[] = [];
    expect(readGmEffort(home(), (line) => notes.push(line))).toBe("medium");
    expect(notes).toEqual([]);
  });

  it("stays medium when the file names no effort", () => {
    expect(readGmEffort(home("{}"), () => {})).toBe("medium");
  });

  it("takes the effort the file names", () => {
    expect(readGmEffort(home('{ "gmEffort": "high" }'), () => {})).toBe("high");
    expect(readGmEffort(home('{ "gmEffort": "max" }'), () => {})).toBe("max");
  });

  it("keeps medium and says why for a file it cannot use", () => {
    for (const file of ["{ gmEffort: high", "[]", '{ "gmEffort": "highest" }']) {
      const notes: string[] = [];
      expect(readGmEffort(home(file), (line) => notes.push(line))).toBe("medium");
      expect(notes).toHaveLength(1);
      expect(notes[0]).toContain("effort stays medium");
    }
  });
});
