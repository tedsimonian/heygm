/**
 * Compares what the app drew on Linux, Windows and a Mac
 * (tests/e2e/same-window.spec.ts, docs/testing/same-window.md) and fails on
 * any difference. What a system itself decides is evened out before, in the
 * spec's `drawn`.
 *
 * usage: same-window.ts <folder>, holding same-window-linux, -windows and -mac
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

type Drawn = {
  looks: string[];
  elements: { tag: string; words: string; box: number[]; look: string[] }[];
  moving: string[];
};

const folder = process.argv[2];
if (!folder) throw new Error("usage: same-window.ts <folder>");

const screensOf = (system: string) =>
  readdirSync(join(folder, `same-window-${system}`)).filter((name) => name.endsWith(".json"));
const read = (system: string, screen: string): Drawn =>
  JSON.parse(readFileSync(join(folder, `same-window-${system}`, screen), "utf8"));

/** Each difference once, with the screens it is on: the top bar is on all of them. */
const found = new Map<string, string[]>();
const say = (system: string, screen: string, line: string) => {
  const key = `${system}: ${line}`;
  found.set(key, [...(found.get(key) ?? []), screen]);
};

const screens = screensOf("linux").filter((name) => !name.endsWith("-fonts.json"));
if (screens.length === 0) throw new Error("Linux drew no screen");
for (const system of ["windows", "mac"]) {
  const theirs = screensOf(system);
  for (const screen of screens) {
    const name = screen.replace(".json", "");
    const differs = (line: string) => say(system, name, line);
    if (!theirs.includes(screen)) {
      differs("not drawn");
      continue;
    }
    const one = read("linux", screen);
    const other = read(system, screen);
    if (JSON.stringify(one.moving) !== JSON.stringify(other.moving)) differs("other motion");
    if (one.elements.length !== other.elements.length)
      differs(`${other.elements.length} parts, Linux has ${one.elements.length}`);
    for (const [index, part] of one.elements.entries()) {
      const twin = other.elements[index];
      if (!twin) break;
      const what = `${part.tag} "${part.words.slice(0, 50)}"`;
      if (part.tag !== twin.tag) {
        differs(`${what} is a ${twin.tag} "${twin.words.slice(0, 50)}"`);
        break;
      }
      if (part.words !== twin.words) differs(`${what} reads "${twin.words.slice(0, 50)}"`);
      for (const [at, value] of part.look.entries())
        if (value !== twin.look[at])
          differs(`${what} ${one.looks[at]} ${value} is ${twin.look[at]}`);
      if (part.box.some((side, at) => Math.abs(side - (twin.box[at] ?? 0)) > 1))
        differs(`${what} at ${part.box.join(" ")} is at ${twin.box.join(" ")}`);
    }
  }
}
for (const [line, where] of found) console.log(`${line} (${where.length}: ${where.slice(0, 3).join(", ")})`);
console.log(`${screens.length} screens on each system, ${found.size} differences.`);
if (found.size > 0) process.exitCode = 1;
