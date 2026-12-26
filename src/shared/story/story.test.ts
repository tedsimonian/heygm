import { describe, expect, it } from "vitest";
import { storyProblems } from "./checks";
import { checkCondition, checkEffect, holds, parseCondition, parseEffect } from "./expr";
import { findMentions, nameIndex, titleVariants } from "./mentions";
import {
  approvedStory,
  pageNamed,
  searchStory,
  storyAround,
  storyPack,
  textProblems,
} from "./pack";
import { walkStory } from "./path";
import {
  emptyContent,
  type StoryContent,
  type StoryOutline,
  type StoryPage,
  type StoryPageKind,
  type StoryVariable,
  storyPageState,
  storyWaiting,
  withChange,
} from "./types";

const VARIABLES: StoryVariable[] = [
  { type: "number", id: "trust", description: "", initial: 0 },
  { type: "boolean", id: "mara_alive", description: "", initial: true },
  { type: "enum", id: "mood", description: "", values: ["calm", "tense"], initial: "calm" },
];

function content(kind: StoryPageKind, title: string, more: Partial<StoryContent> = {}) {
  return { ...emptyContent(kind, title), ...more };
}
function scene(title: string, more: Partial<NonNullable<StoryContent["scene"]>> = {}) {
  const base = emptyContent("scene", title);
  return { ...base, scene: { ...(base.scene as NonNullable<StoryContent["scene"]>), ...more } };
}
function page(id: string, draft: StoryContent, approved: StoryContent | null = draft): StoryPage {
  return {
    id,
    draft,
    revision: 1,
    updatedAt: 1,
    ...(approved ? { approved: { version: 2, at: 1, content: approved } } : {}),
  };
}
const choice = (label: string, to: string, effects: string[] = [], condition = "") => ({
  label,
  to,
  condition,
  effects,
  noticed: "",
});

/** Mara's story: the bridge scene kills or spares her, and the letter's secret comes out last. */
const outline: StoryOutline = {
  title: "Lantern Keeper",
  chapters: [
    { id: "c1", title: "Dusk", scenes: ["harbor", "bridge"] },
    { id: "c2", title: "Dawn", scenes: ["funeral", "letter"] },
  ],
  variables: VARIABLES,
};
const pages: StoryPage[] = [
  page(
    "rules",
    content("rules", "World rules", { facts: [{ text: "No one can swim.", truth: "true" }] }),
  ),
  page(
    "mara",
    content("character", "Mara Vell", {
      aliases: ["Mara"],
      facts: [
        { text: "Mara lost her left hand.", truth: "true" },
        { text: "Mara burned the mill.", truth: "believed" },
      ],
      links: [{ to: "secret", label: "hides" }],
    }),
  ),
  page("secret", content("secret", "The Forged Letter", { revealedIn: "letter" })),
  page("harbor", scene("The Harbor", { effects: ["trust += 1"], synopsis: "Mara waits." })),
  page(
    "bridge",
    scene("The Bridge", {
      choices: [
        choice("Let go", "funeral", ["mara_alive = false"]),
        choice("Hold on", "letter", ["trust += 2"]),
      ],
    }),
  ),
  page("funeral", scene("The Funeral", { condition: "not mara_alive" })),
  page("letter", scene("The Letter Opened")),
  page("scratch", content("note", "My scratch paper", { body: "maybe Mara is a ghost" })),
];
const story = approvedStory({ outline, pages });
const contents = new Map(pages.map((p) => [p.id, p.draft]));

describe("conditions and effects", () => {
  const read = (source: string) => {
    const parsed = parseCondition(source);
    if (!parsed.ok) throw new Error(`unreadable at ${parsed.error.at}`);
    return parsed.ast;
  };
  it("reads and answers a condition", () => {
    const state = { trust: 3, mara_alive: false, mood: "tense" };
    expect(holds(read("trust >= 3 and not mara_alive"), state)).toBe(true);
    expect(holds(read("mood is calm or trust + 1 == 4"), state)).toBe(true);
    expect(holds(read("mood is not tense"), state)).toBe(false);
  });
  it("names what is wrong with one", () => {
    expect(parseCondition("trust >=").ok).toBe(false);
    expect(parseCondition("(trust > 1").ok).toBe(false);
    expect(checkCondition(read("trsut > 1"), VARIABLES)).toEqual([
      { code: "unknown", name: "trsut" },
    ]);
    expect(checkCondition(read("mood == angry"), VARIABLES)).toEqual([
      { code: "unknown", name: "angry" },
    ]);
    expect(checkCondition(read("trust"), VARIABLES)).toEqual([{ code: "mismatch" }]);
    expect(checkCondition(read("mood == tense"), VARIABLES)).toEqual([]);
  });
  it("checks an effect against its variable", () => {
    const effect = parseEffect("mara_alive += 1");
    expect(effect.ok && checkEffect(effect.ast, VARIABLES)).toEqual([{ code: "mismatch" }]);
    const fine = parseEffect("mood = tense");
    expect(fine.ok && checkEffect(fine.ast, VARIABLES)).toEqual([]);
  });
});

describe("names in text", () => {
  const index = nameIndex(pages.map(({ id, draft }) => ({ id, content: draft })));
  it("finds titles and other names, the longest first, and a near miss", () => {
    const found = findMentions("Mara Vell met Maar at the Harbor. Mara's hand shook.", index);
    expect(found.map(({ quote, pageIds, sure }) => [quote, pageIds[0], sure])).toEqual([
      ["Mara Vell", "mara", true],
      ["Maar", "mara", false],
      ["the Harbor", "harbor", true],
      ["Mara's", "mara", true],
    ]);
  });
  it("leaves an ordinary word alone", () => {
    expect(findMentions("a letter by the harbor", index)).toEqual([]);
  });
  it("knows a title in the other number", () => {
    expect(titleVariants("The Keepers")).toEqual(expect.arrayContaining(["Keepers", "The Keeper"]));
  });
});

describe("the state at a scene", () => {
  it("follows choices and gates", () => {
    const { scenes, cut } = walkStory(outline, contents);
    expect(cut).toBe(false);
    expect(scenes.get("funeral")?.values.mara_alive).toEqual([false]);
    // The letter follows the funeral, and holding on leads straight to it.
    expect(scenes.get("letter")?.values.mara_alive).toEqual([true, false]);
    expect(scenes.get("letter")?.values.trust).toEqual([3, 1]);
  });
  it("ends on a story that loops with a counter", () => {
    const loop = new Map([["a", scene("A", { choices: [choice("again", "a", ["trust += 1"])] })]]);
    const { cut } = walkStory(
      { title: "", chapters: [{ id: "c", title: "", scenes: ["a"] }], variables: VARIABLES },
      loop,
    );
    expect(cut).toBe(true);
  });
});

describe("the approved story a helper reads", () => {
  it("never holds a note, a page nobody approved or a draft's words", () => {
    const changed = page(
      "mara",
      content("character", "Mara Vell", { body: "DRAFT" }),
      contents.get("mara"),
    );
    const draftOnly = page("new", content("lore", "Unapproved"), null);
    const read = approvedStory({
      outline,
      pages: [...pages.filter((p) => p.id !== "mara"), changed, draftOnly],
    });
    const { text } = storyPack(read, { pageIds: ["mara"] });
    expect(text).toContain("Mara lost her left hand.");
    for (const kept of ["DRAFT", "Unapproved", "scratch"]) expect(text).not.toContain(kept);
  });
  it("gives the rules, the page, its connections and the state, and says what it used", () => {
    const { text, used } = storyPack(story, { pageIds: ["mara"], sceneId: "funeral" });
    expect(text).toContain("No one can swim.");
    expect(text).toContain("People believe (it is NOT true): Mara burned the mill.");
    expect(text).toContain("mara_alive is false");
    expect(text).toContain('The player learns it in scene "The Letter Opened"');
    expect(used).toContainEqual({ pageId: "mara", version: 2 });
    expect(used.map(({ pageId }) => pageId)).toContain("secret");
  });
  it("lifts a secret's warning once its scene has come", () => {
    expect(storyPack(story, { pageIds: ["secret"], sceneId: "letter" }).text).toContain(
      "already revealed",
    );
  });
  it("leaves out what does not fit and says so", () => {
    const long = Array.from({ length: 6 }, (_, i) =>
      page(`l${i}`, content("lore", `Long ${i}`, { body: "x".repeat(7_900) })),
    );
    const { text, used } = storyPack(approvedStory({ outline, pages: long }), {
      pageIds: long.map(({ id }) => id),
    });
    expect(used).toHaveLength(3);
    expect(text).toContain("Left out because the answer was full: Long 3");
  });
  it("gives a long script whole when it is asked for alone, and says when it cuts one", () => {
    const script = (length: number) => ({ ...scene("Long"), body: "x".repeat(length) });
    const read = (length: number) =>
      storyPack(
        approvedStory({ outline, pages: [page("long", script(length)), page("b", scene("B"))] }),
        { pageIds: ["long"] },
      ).text;
    expect(read(15_000)).toContain("x".repeat(15_000));
    expect(read(21_000)).toContain("[cut here: 1000 more characters]");
  });
  it("gives a page's surroundings without the page", () => {
    const draft = scene("The Harbor", { synopsis: "Mara Vell waits with one hand." });
    const { text } = storyAround(story, { id: "harbor", content: draft });
    expect(text).toContain("Mara lost her left hand.");
    expect(text).not.toContain("one hand.\n");
    expect(text).toContain("trust is 0");
  });
  it("finds pages by name and by words", () => {
    expect(pageNamed(story.pages, " mara ")).toBe("mara");
    expect(searchStory(story, "left hand").map(({ id }) => id)).toEqual(["mara"]);
  });
  it("sees a misspelled name and an early secret in new text", () => {
    const text = "Marra hands you The Forged Letter.";
    expect(textProblems(story, text, "harbor")).toEqual({
      misspelled: [{ word: "Marra", name: "Mara Vell" }],
      early: ["The Forged Letter"],
    });
    expect(textProblems(story, text, "letter").early).toEqual([]);
  });
});

describe("the problems found without AI", () => {
  const checked = (extra: { id: string; content: StoryContent }[], book = outline) =>
    storyProblems(book, [...pages.map(({ id, draft }) => ({ id, content: draft })), ...extra]);
  it("finds nothing about scenes that work", () => {
    expect(checked([]).filter(({ pageId }) => pageId !== undefined)).toEqual([]);
  });
  it("finds a dead end, an unreachable scene, a lost link and an open secret", () => {
    const book = {
      ...outline,
      chapters: [...outline.chapters, { id: "c3", title: "", scenes: ["x"] }],
    };
    const found = checked(
      [
        {
          id: "x",
          content: scene("Never", {
            condition: "trust > 90 and oops",
            choices: [choice("Go", "")],
          }),
        },
        {
          id: "y",
          content: content("secret", "Loose secret", { links: [{ to: "gone", label: "" }] }),
        },
      ],
      book,
    );
    expect(found).toEqual(
      expect.arrayContaining([
        { pageId: "x", code: "unreachable" },
        { pageId: "x", code: "choice-open", choice: "Go" },
        { pageId: "x", code: "unknown-name", expression: "trust > 90 and oops", name: "oops" },
        { pageId: "y", code: "link-gone" },
        { pageId: "y", code: "secret-open" },
        { code: "never-used", name: "mood" },
      ]),
    );
  });
});

describe("a page's state", () => {
  it("is a draft, changed or approved, and a note waits for nobody", () => {
    const mara = contents.get("mara") as StoryContent;
    const states = [
      page("a", mara, null),
      page("b", { ...mara, body: "new" }, mara),
      page("c", mara),
    ];
    expect(states.map(storyPageState)).toEqual(["draft", "changed", "approved"]);
    const note = page("d", content("note", "Mine"), null);
    expect(storyWaiting({ pages: [...states, note], suggestions: [] })).toBe(2);
  });
  it("takes a suggestion in without losing what the person wrote", () => {
    const next = withChange(contents.get("mara") as StoryContent, {
      body: "New",
      addFacts: [
        { text: "mara lost her left hand.", truth: "true" },
        { text: "She fears water.", truth: "true" },
      ],
    });
    expect(next.body).toBe("New");
    expect(next.facts.map(({ text }) => text)).toEqual([
      "Mara lost her left hand.",
      "Mara burned the mill.",
      "She fears water.",
    ]);
  });
});
