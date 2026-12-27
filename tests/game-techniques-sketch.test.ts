import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "./helpers/scratchDirs";

// Each case runs one plain Node process, and one of them builds 700 maps.
vi.setConfig({ testTimeout: 20_000 });

/** The script the techniques skill hands a helper, run as a helper runs it: plain Node, nothing installed. */
const skill = fileURLToPath(
  new URL("../resources/runbooks/game-craft/skills/game-techniques/", import.meta.url),
);
const sketch = (...args: string[]) => {
  const ran = spawnSync(process.execPath, [join(skill, "scripts/sketch.mjs"), ...args], {
    encoding: "utf8",
  });
  return { code: ran.status, said: ran.stdout, wrong: ran.stderr };
};
const names = sketch("--list")
  .said.trim()
  .split("\n")
  .map((line) => line.split(":")[0] ?? "");
const maps = ["handmade", "room-kit", "rooms", "caves", "loops", "land", "tiles"];

describe("the technique sketches", () => {
  it("writes a readable picture for every name it lists", () => {
    const out = scratchDir("sketches-");
    const ran = sketch("--out", out, ...names);
    expect(ran.code).toBe(0);
    expect(readdirSync(out).sort()).toEqual(names.map((name) => `${name}.png`).sort());
    for (const name of names) {
      const png = readFileSync(join(out, `${name}.png`));
      expect(png.subarray(1, 4).toString()).toBe("PNG");
      const [wide, high] = [png.readUInt32BE(16), png.readUInt32BE(20)];
      const size = png.readUInt32BE(33);
      const pixels = inflateSync(png.subarray(41, 41 + size));
      expect(pixels.length).toBe((wide * 3 + 1) * high);
      expect(new Set(pixels).size).toBeGreaterThan(8);
    }
  });

  it("makes only maps a player can finish", () => {
    const ran = sketch("--check", "100", ...maps);
    expect(ran.code).toBe(0);
    for (const name of maps)
      expect(ran.said).toContain(`${name}: 100 of 100 maps can be finished.`);
  });

  it("draws the same picture from the same seed, and another from another", () => {
    const picture = (seed: string) => {
      const out = scratchDir("sketch-seed-");
      sketch("--out", out, "--seed", seed, "caves");
      return readFileSync(join(out, "caves.png"));
    };
    expect(picture("4").equals(picture("4"))).toBe(true);
    expect(picture("4").equals(picture("40"))).toBe(false);
  });

  it("names the sketches it has when asked for one it does not", () => {
    const ran = sketch("castle");
    expect(ran.code).toBe(2);
    expect(ran.wrong).toContain("castle");
    expect(ran.said).toContain("caves:");
  });

  it("has every sketch the skill's pages name", () => {
    const pages = readdirSync(skill)
      .filter((file) => file.endsWith(".md"))
      .map((file) => readFileSync(join(skill, file), "utf8"))
      .join("\n");
    const named = names.filter(
      (name) => pages.includes(`\`${name}\``) || pages.includes(` ${name} `),
    );
    expect(named.sort()).toEqual([...names].sort());
    for (const [, page] of pages.matchAll(/\]\(([a-z]+\.md)\)/g)) {
      expect(readdirSync(skill)).toContain(page);
    }
  });
});
