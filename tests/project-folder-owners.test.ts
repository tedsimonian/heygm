import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { hasItsOwnReader } from "@shared/projectFiles";
import { describe, expect, it } from "vitest";
import { RUNS_FOLDER } from "../src/core/playtest/gameFiles";

/**
 * Every place the app itself keeps in a project's `.heygm` folder is known to
 * the folder's reader (docs/project-files.md, "Faults"); one that is not
 * makes the app tell the first mate that its own file is a stray.
 */
describe("the app's own places in a project's folder", () => {
  it("are all known to the reader that names strays", () => {
    const src = join(import.meta.dirname, "../src");
    const places = readdirSync(src, { recursive: true, encoding: "utf8" })
      .filter((name) => /\.tsx?$/.test(name) && !/\.(test|generated)\.tsx?$/.test(name))
      .flatMap((name) =>
        [
          ...readFileSync(join(src, name), "utf8").matchAll(
            /export const \w+\s*=\s*"(\.heygm\/[^"]+)"/g,
          ),
        ].map((match) => match[1] ?? ""),
      );
    expect(places.length).toBeGreaterThan(1);
    const strays = places.filter(
      (place) =>
        // Play runs stay out of Git, and the reader sees only what is committed.
        place !== RUNS_FOLDER && !hasItsOwnReader(place) && !hasItsOwnReader(`${place}/page.json`),
    );
    expect(strays).toEqual([]);
  });
});
