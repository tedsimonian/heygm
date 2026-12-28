import { emptyContent, type StoryBook, type StoryPage } from "@shared/story/types";
import { describe, expect, it } from "vitest";
import { chapterStrips, movedScene } from "./sceneMoves";

const scene = (id: string): StoryPage => ({
  id,
  draft: emptyContent("scene", id),
  revision: 1,
  updatedAt: 0,
});
const book = (
  chapters: string[][],
  loose: string[] = [],
): Pick<StoryBook, "pages" | "outline"> => ({
  pages: [...chapters.flat(), ...loose].map(scene),
  outline: {
    title: "",
    variables: [],
    chapters: chapters.map((scenes, at) => ({ id: `c${at}`, title: "", scenes })),
  },
});
const order = (outline: StoryBook["outline"] | null) =>
  outline?.chapters.map(({ scenes }) => scenes) ?? null;

describe("movedScene", () => {
  it("moves a scene inside its chapter", () => {
    expect(order(movedScene(book([["a", "b", "c"]]), "b", -1))).toEqual([["b", "a", "c"]]);
    expect(order(movedScene(book([["a", "b", "c"]]), "b", 1))).toEqual([["a", "c", "b"]]);
  });
  it("crosses into the chapter beside at an edge", () => {
    const two = book([["a", "b"], ["c"]]);
    expect(order(movedScene(two, "b", 1))).toEqual([["a"], ["b", "c"]]);
    expect(order(movedScene(two, "c", -1))).toEqual([["a", "b", "c"], []]);
  });
  it("answers null at the two ends of the story", () => {
    const two = book([["a", "b"], ["c"]]);
    expect(movedScene(two, "a", -1)).toBeNull();
    expect(movedScene(two, "c", 1)).toBeNull();
  });
  it("takes a scene in no chapter into the last one, and nowhere without chapters", () => {
    expect(order(movedScene(book([["a"]], ["x"]), "x", -1))).toEqual([["a", "x"]]);
    expect(movedScene(book([["a"]], ["x"]), "x", 1)).toBeNull();
    expect(movedScene(book([], ["x"]), "x", -1)).toBeNull();
  });
});

describe("chapterStrips", () => {
  it("lists the scenes in no chapter last, and leaves out pages taken away", () => {
    const held = book([["a", "gone"]], ["x"]);
    const strips = chapterStrips({ ...held, pages: held.pages.filter(({ id }) => id !== "gone") });
    expect(strips.map(({ id, scenes }) => [id, scenes.map((page) => page.id)])).toEqual([
      ["c0", ["a"]],
      [null, ["x"]],
    ]);
  });
});
