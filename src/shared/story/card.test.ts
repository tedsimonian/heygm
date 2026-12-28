import { describe, expect, it } from "vitest";
import { openingWords, storyCards } from "./card";
import { emptyContent, type StoryContent, type StoryPage } from "./types";

const page = (id: string, draft: StoryContent): StoryPage => ({
  id,
  draft,
  revision: 1,
  updatedAt: 0,
});
const scene = (id: string, title: string, body: string) =>
  page(id, { ...emptyContent("scene", title), body });

const cards = storyCards({
  outline: {
    title: "",
    chapters: [
      { id: "one", title: "The dark coast", scenes: ["storm", "return"] },
      { id: "two", title: "The bell", scenes: ["duel"] },
    ],
    variables: [],
  },
  // The duel is first in the list and last in the story.
  pages: [
    scene("duel", "The duel", "Mara fights at the harbor."),
    scene("return", "The return", "Mara's brother comes home."),
    scene("storm", "The storm", "A flood takes the town."),
    scene("cut", "A cut scene", "Tobin waves."),
    page("mara", {
      ...emptyContent("character", "Mara Vell"),
      aliases: ["Mara"],
      links: [
        { to: "harbor", label: "lives in" },
        { to: "gone", label: "knew" },
      ],
    }),
    page("tobin", { ...emptyContent("character", "Tobin") }),
    page("harbor", { ...emptyContent("place", "The Harbor") }),
    page("truth", { ...emptyContent("secret", "Who lied"), revealedIn: "duel" }),
  ],
});

describe("the card behind a story word", () => {
  it("names the first scene in the order of the chapters, not of the list", () => {
    expect(cards.card("mara")?.first).toEqual({
      id: "return",
      title: "The return",
      chapter: "The dark coast",
    });
    expect(cards.card("mara")?.namedIn.map(({ id }) => id)).toEqual(["duel", "return"]);
  });

  it("names no first scene while only a scene outside every chapter has it", () => {
    expect(cards.card("tobin")).toMatchObject({ first: null, namedIn: [{ id: "cut" }] });
  });

  it("names the scene that tells a secret, and a scene's own chapter", () => {
    expect(cards.card("truth")?.first).toMatchObject({ id: "duel", chapter: "The bell" });
    expect(cards.card("storm")?.first).toMatchObject({ id: "storm", chapter: "The dark coast" });
  });

  it("shows a connection from both ends, and none to a page that was taken out", () => {
    expect(cards.card("mara")?.to).toEqual([
      { id: "harbor", title: "The Harbor", label: "lives in" },
    ]);
    expect(cards.card("harbor")?.from).toEqual([
      { id: "mara", title: "Mara Vell", label: "lives in" },
    ]);
    expect(cards.card("gone")).toBeUndefined();
  });

  it("opens with whole sentences", () => {
    expect(openingWords("\n\nOne line.\n\nAnother.")).toBe("One line.");
    const long = `${"A long first sentence about the sea and the light. ".repeat(6)}`;
    expect(openingWords(long).endsWith("light.")).toBe(true);
    expect(openingWords("x".repeat(400))).toHaveLength(181);
  });

  it("says which sentence puts two pages beside each other, unless a person joined them", () => {
    expect(cards.card("tobin")?.beside).toEqual([]);
    const told = storyCards({
      outline: { title: "", chapters: [], variables: [] },
      pages: [
        scene("pier", "The pier", "It is late. Mara waits for Tobin. The sea is calm."),
        page("mara", emptyContent("character", "Mara")),
        page("tobin", emptyContent("character", "Tobin")),
      ],
    });
    const words = "Mara waits for Tobin.";
    expect(told.card("mara")?.beside).toEqual([
      { id: "tobin", title: "Tobin", words, in: "The pier" },
    ]);
    expect(told.card("tobin")?.beside).toEqual([
      { id: "mara", title: "Mara", words, in: "The pier" },
    ]);
    expect(cards.card("mara")?.beside.map(({ id }) => id)).not.toContain("harbor");
  });
});
