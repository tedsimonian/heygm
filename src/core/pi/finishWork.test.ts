import { mkdirSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { changePresentationDraftSchema } from "@shared/changePresentation";
import { RISK_DIMENSIONS } from "@shared/risk";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { finishPictures, finishStory, finishWorkSchema } from "./finishWork";

const base = "a".repeat(40);
const head = "b".repeat(40);
const work = finishWorkSchema.parse({
  title: "Blue cactus",
  why: "The cactus was green.",
  changed: ["The cactus is blue."],
  before: "Green.",
  after: "Blue.",
  pictures: [
    { name: "Cactus", shows: "The cactus", faults: [] },
    { name: "night", shows: "The night", faults: [] },
  ],
  checked: [{ check: "Played it", result: "Blue" }],
  risk: Object.fromEntries(RISK_DIMENSIONS.map((each) => [each, { level: "low", why: "Small." }])),
  unfinished: [],
  report: "It is blue.",
  summary: "Blue cactus",
});

function evidence() {
  const dir = join(scratchDir("heygm-finish-"), "evidence");
  mkdirSync(dir);
  for (const name of ["Cactus-before", "Cactus-after", "night"])
    writeFileSync(join(dir, `${name}.png`), "png");
  return dir;
}

describe("the story of a small job that ends in one command", () => {
  it("finds a comparison's two pictures and a play's one, and makes a whole story", async () => {
    const dir = evidence();
    const shots = await finishPictures(work, dir);
    const story = await finishStory(work, shots, { base, head });
    expect(() => changePresentationDraftSchema.parse(story)).not.toThrow();
    expect(story.views).toMatchObject([
      {
        id: "cactus-1",
        kind: "changed",
        before: [{ path: join(dir, "Cactus-before.png"), captureHead: base }],
        after: [{ path: join(dir, "Cactus-after.png"), captureHead: head }],
      },
      { id: "night-2", kind: "new", before: [], after: [{ path: join(dir, "night.png") }] },
    ]);
  });

  it("asks for one picture again when the game changed after it", async () => {
    const dir = evidence();
    const shots = await finishPictures(work, dir);
    utimesSync(join(dir, "night.png"), 1_000, 1_000);
    await expect(
      finishStory(work, shots, { base, head, written: { file: "index.html", at: 2_000_000 } }),
    ).rejects.toThrow("night was taken before you last changed index.html");
  });
});
