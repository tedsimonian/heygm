/**
 * Compares what the app drew on Linux, Windows and a Mac
 * (tests/e2e/same-window.spec.ts, docs/testing/same-window.md) and fails on
 * any difference but the ones named in ALLOWED.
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

let different = 0;
const say = (line: string) => {
  different++;
  if (different <= 300) console.log(line);
};

const screens = screensOf("linux").filter((name) => !name.endsWith("-fonts.json"));
if (screens.length === 0) throw new Error("Linux drew no screen");
for (const system of ["windows", "mac"]) {
  const theirs = screensOf(system);
  for (const screen of screens) {
    const where = `${system} ${screen.replace(".json", "")}`;
    if (!theirs.includes(screen)) {
      say(`${where}: not drawn`);
      continue;
    }
    const one = read("linux", screen);
    const other = read(system, screen);
    if (JSON.stringify(one.moving) !== JSON.stringify(other.moving)) say(`${where}: other motion`);
    if (one.elements.length !== other.elements.length)
      say(`${where}: ${other.elements.length} parts, Linux has ${one.elements.length}`);
    for (const [index, part] of one.elements.entries()) {
      const twin = other.elements[index];
      if (!twin) break;
      const name = `${part.tag} "${part.words.slice(0, 50)}"`;
      if (part.tag !== twin.tag) {
        say(`${where}: ${name} is a ${twin.tag} "${twin.words.slice(0, 50)}"`);
        break;
      }
      if (part.words !== twin.words) say(`${where}: ${name} reads "${twin.words.slice(0, 50)}"`);
      for (const [at, value] of part.look.entries())
        if (value !== twin.look[at])
          say(`${where}: ${name} ${one.looks[at]} ${value} is ${twin.look[at]}`);
      if (part.box.some((side, at) => Math.abs(side - (twin.box[at] ?? 0)) > 1))
        say(`${where}: ${name} at ${part.box.join(" ")} is at ${twin.box.join(" ")}`);
    }
  }
}
console.log(`${screens.length} screens on each system, ${different} differences.`);
if (different > 0) process.exitCode = 1;
