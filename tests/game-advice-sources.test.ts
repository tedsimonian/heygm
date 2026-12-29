import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { genreCard } from "../src/core/game/genreCards";

const skills = fileURLToPath(new URL("../resources/runbooks/game-craft/skills/", import.meta.url));

/** Copies and upload sites: the original's own page is linked instead. */
const COPIES = [
  "academia.edu",
  "slideshare.net",
  "scribd.com",
  "preview.aclanthology.org",
  "mp-docs.dl.it.unity3d.com",
  "medium.com",
];

const pages = [
  ...readdirSync(skills, { recursive: true, encoding: "utf8" })
    .filter((path) => path.endsWith(".md"))
    .map((path) => ({ name: path, text: readFileSync(join(skills, path), "utf8") })),
  ...(["racing", "roguelike_survival2d", "story"] as const).map((genre) => ({
    name: `the ${genre} card`,
    text: genreCard(genre),
  })),
];

const linksOf = (text: string) =>
  [...text.matchAll(/https?:\/\/[^\s)>"'`]+/g)].map(([link]) => new URL(link));

describe("the sources of HeyGM's game advice", () => {
  it("are linked at the original, never at a copy", () => {
    const copies = pages.flatMap(({ name, text }) =>
      linksOf(text)
        .filter(({ hostname }) =>
          COPIES.some((host) => hostname === host || hostname.endsWith(`.${host}`)),
        )
        .map((link) => `${name}: ${link.href}`),
    );
    expect(copies).toEqual([]);
  });

  it("stand beside each lesson of a card, or the lesson says it is HeyGM's own", () => {
    for (const { name, text } of pages.filter((page) => page.name.endsWith("card"))) {
      const lessons = text
        .slice(text.indexOf("## What makers learned"), text.indexOf("## Speed and memory"))
        .split("\n")
        .filter((line) => line.startsWith("- "));
      expect(lessons.length, name).toBeGreaterThan(3);
      for (const lesson of lessons)
        expect(lesson, name).toMatch(/\]\(https:\/\/|\(same source\)|\(Ours\)/);
    }
  });
});
