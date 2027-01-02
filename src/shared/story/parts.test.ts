import { describe, expect, it } from "vitest";
import { storyCards } from "./card";
import {
  heldTogether,
  itemWords,
  leadsTo,
  sceneIn,
  storyLine,
  storyMovedOn,
  storyParts,
  storyQuests,
  storyTies,
  tiedTo,
  withChapter,
  withItemWords,
  wordsToMeet,
} from "./parts";
import {
  EMPTY_SCENE,
  emptyContent,
  type StoryContent,
  type StoryOutline,
  type StoryPage,
  type StoryScene,
  sameContent,
  storyContentSchema,
} from "./types";

const page = (id: string, draft: StoryContent): StoryPage => ({
  id,
  draft,
  revision: 1,
  updatedAt: 1,
});
const scene = (id: string, more: Partial<StoryScene> = {}, body = "") =>
  page(id, { ...emptyContent("scene", id), body, scene: { ...EMPTY_SCENE, ...more } });
const outline = (more: Partial<StoryOutline> = {}): StoryOutline => ({
  title: "",
  chapters: [],
  variables: [],
  ...more,
});
const chapter = (id: string, scenes: string[] = [], end?: true) => ({
  id,
  title: "",
  scenes,
  ...(end ? { end } : {}),
});

describe("the parts a story shows", () => {
  it("asks while there is nothing, and shows none when the person said so", () => {
    expect(storyParts({ outline: outline(), pages: [] })).toBeNull();
    expect(storyParts({ outline: outline({ parts: [] }), pages: [scene("duel")] })).toEqual([]);
  });
  it("are, for a story from before there were parts, all it already uses", () => {
    const pages = [
      scene("duel"),
      scene("wet letter"),
      page("main", emptyContent("lore", "The whole story")),
      page("mara", { ...emptyContent("character", "Mara"), lines: [{ text: "Hm.", when: [] }] }),
      page("coin", emptyContent("item", "Coin")),
    ];
    const held = outline({ chapters: [chapter("one", ["duel"])], main: "main" });
    expect(storyParts({ outline: held, pages })).toEqual([
      "chapters",
      "quests",
      "lines",
      "items",
      "people",
    ]);
    expect(storyParts({ outline: outline({ tools: ["scenes", "finds"] }), pages: [] })).toEqual([
      "chapters",
      "lore",
      "items",
    ]);
  });
  it("read a page saved before them, and it stays as approved", () => {
    const now = emptyContent("scene", "The duel");
    const { want: _want, block: _block, rule: _rule, ...old } = now;
    const { leadsTo: _leadsTo, ...oldScene } = now.scene ?? EMPTY_SCENE;
    const read = storyContentSchema.parse({ ...old, scene: oldScene });
    expect(read).toEqual(now);
    expect(sameContent(read, now)).toBe(true);
  });
});

describe("the story line", () => {
  const pages = [
    scene("a", { leadsTo: "Mara holds the last light" }),
    scene("b", { choices: [{ label: "Pay", to: "c", condition: "", effects: [], noticed: "" }] }),
    scene("c"),
    scene("lost"),
  ];
  const held = outline({
    chapters: [chapter("end", ["c"], true), chapter("one", ["a", "gone"]), chapter("two", ["b"])],
  });
  it("runs from the first chapter to the end, which is always last", () => {
    const line = storyLine({ outline: held, pages });
    expect(line.map(({ at, number, scenes }) => [at, number, scenes.map(({ id }) => id)])).toEqual([
      ["beginning", 1, ["a"]],
      ["middle", 2, ["b"]],
      ["end", null, ["c"]],
    ]);
    expect(heldTogether(line)).toBe(3);
    expect(storyQuests({ outline: held, pages }).map(({ id }) => id)).toEqual(["lost"]);
  });
  it("gives a story with no end a place for one", () => {
    const line = storyLine({ outline: outline({ chapters: [chapter("one", ["a"])] }), pages });
    expect(line.at(-1)).toEqual({ chapter: null, at: "end", number: null, scenes: [] });
  });
  it("holds together only as far as each chapter leads to the next", () => {
    const [a, , c, lost] = pages as [StoryPage, StoryPage, StoryPage, StoryPage];
    const line = storyLine({ outline: held, pages: [a, scene("b"), c, lost] });
    expect(heldTogether(line)).toBe(2);
    expect(leadsTo(a.draft)).toBe("Mara holds the last light");
  });
  it("puts a new chapter before the end, and moves a scene between chapters and out of them", () => {
    const more = withChapter(held, chapter("three"));
    expect(more.chapters.map(({ id }) => id)).toEqual(["one", "two", "three", "end"]);
    const scenes = (next: StoryOutline) => next.chapters.map((one) => one.scenes);
    expect(scenes(sceneIn(more, "a", "three"))).toEqual([["gone"], ["b"], ["a"], ["c"]]);
    expect(scenes(sceneIn(more, "a", null))).toEqual([["gone"], ["b"], [], ["c"]]);
    expect(sceneIn(more, "a", "one")).toBe(more);
  });
});

describe("who and where", () => {
  const pages = [
    page("mara", emptyContent("character", "Mara")),
    page("tobias", emptyContent("character", "Tobias")),
    page("pier", emptyContent("place", "Long Pier")),
    scene("named", {}, "Mara walks along the Long Pier."),
  ];
  const book = { outline: outline(), pages };
  const ids = (held: readonly StoryPage[]) => held.map(({ id }) => id);
  it("are the names in the words until the person picks, and then the picks alone", () => {
    const [, , , named] = pages as [StoryPage, StoryPage, StoryPage, StoryPage];
    const ties = storyTies(book, storyCards(book).names);
    expect(ids(ties(named).who)).toEqual(["mara"]);
    expect(ids(ties(named).where)).toEqual(["pier"]);
    const draft = tiedTo(named.draft, pages, ["character", "group"], ["tobias"]);
    const picked = ties({ ...named, draft });
    expect(ids(picked.who)).toEqual(["tobias"]);
    expect(ids(picked.where)).toEqual(["pier"]);
  });
  it("keep the person's own words for a connection that stays", () => {
    const [mara] = pages as [StoryPage];
    const links = [
      { to: "pier", label: "sleeps under" },
      { to: "tobias", label: "fears" },
    ];
    const draft = tiedTo({ ...mara.draft, links }, pages, ["place"], ["pier"]);
    expect(draft.links).toEqual(links);
    expect(tiedTo(draft, pages, ["place"], []).links).toEqual([links[1]]);
  });
});

describe("what is in the game", () => {
  it("knows an item's words, and leaves the other things to find on it", () => {
    const coin = emptyContent("item", "Coin");
    const worn = withItemWords(coin, "Warm to the touch.");
    expect(itemWords(worn)).toBe("Warm to the touch.");
    const two = { ...worn, clues: [...worn.clues, { text: "A date.", tells: "s", wrong: true }] };
    expect(withItemWords(two, "Cold.").clues.map(({ text }) => text)).toEqual(["Cold.", "A date."]);
  });
  it("says when the game still has older words", () => {
    const draft = { ...emptyContent("lore", "Letter"), body: "Mara." };
    const letter = { ...page("letter", draft), approved: { version: 2, at: 1, content: draft } };
    const placed = (version: number) => ({
      placed: [
        { pageId: "letter", taskId: "t", place: "Pier", lines: [], version, at: 1, landed: true },
      ],
    });
    expect(storyMovedOn(placed(2), letter)).toBe(false);
    expect(storyMovedOn(placed(1), letter)).toBe(true);
    expect(storyMovedOn(placed(2), { ...letter, draft: { ...draft, body: "Tobias." } })).toBe(true);
    expect(storyMovedOn({ placed: [] }, letter)).toBe(false);
  });
});

describe("the words players meet", () => {
  it("are what is said, and a speaker with nothing to say yet gives none", () => {
    expect(wordsToMeet(scene("a", {}, "GRANDPA: ").draft)).toBe("");
    expect(wordsToMeet(scene("a", {}, "Grandpa: \nThe sun sets.").draft)).toBe("The sun sets.");
    expect(wordsToMeet(scene("a", { synopsis: "One race is left." }, "GRANDPA:").draft)).toBe(
      "One race is left.",
    );
    expect(wordsToMeet(scene("a", { synopsis: "x" }, "GRANDPA: One more run.").draft)).toBe(
      "GRANDPA: One more run.",
    );
  });
});
