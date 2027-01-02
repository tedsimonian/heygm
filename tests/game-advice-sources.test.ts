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

/** Pages a better source has taken the place of, in the app, the website and the README alike. */
const REPLACED = [
  "design/design-pillars-the-core-of-your-game",
  "design/how-to-break-down-game-design",
  "design/how-randomness-contributes-to-strategic-thinking",
  "design/implementing-racing-games-an-intro",
  "design/a-rational-approach-to-racing-game-track-design",
  "design/curating-your-game-s-system-design",
  "design/a-guide-to-systems-based-game-development",
  "sparking-dialogue-great",
  "1d3.com",
  "slay-the-spire-2/correlated-rng",
  "epic-games-get-more-generous-with-the-new-unreal-engine-5-9-eula",
];

const root = fileURLToPath(new URL("../", import.meta.url));
const textsUnder = (folder: string) =>
  readdirSync(join(root, folder), { recursive: true, encoding: "utf8" })
    .filter((path) => /\.(md|mdx|astro|ts|json)$/.test(path))
    .map((path) => join(folder, path));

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

  it("are the same in the app, on the website and in the README", () => {
    const places = [
      "README.md",
      ...textsUnder("resources/runbooks"),
      ...textsUnder("src/core/game"),
      ...textsUnder("website/src"),
    ];
    const replaced = places.flatMap((path) => {
      const text = readFileSync(join(root, path), "utf8");
      return REPLACED.filter((page) => text.includes(page)).map((page) => `${path}: ${page}`);
    });
    expect(replaced).toEqual([]);
  });

  it("hold for what the GM and its helpers look up themselves", () => {
    for (const page of ["guide.md", "studio.md"]) {
      const served = readFileSync(join(skills, "..", page), "utf8");
      for (const trusted of [
        "people who shipped such games",
        "the maker of the engine or store",
        "published research",
      ])
        expect(served, page).toContain(trusted);
    }
  });
});
