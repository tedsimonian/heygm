import { describe, expect, it } from "vitest";
import { inHundred, makeStrangers, tellStranger } from "./cast";
import { storyProblems } from "./checks";
import { linesNow } from "./lines";
import { findMentions, nameIndex, namesThatBegin, unknownNames } from "./mentions";
import { approvedStory, storyPack } from "./pack";
import {
  EMPTY_CAST,
  emptyContent,
  type StoryCast,
  type StoryContent,
  type StoryOutline,
  type StoryPage,
  type StoryPageKind,
  smallSuggestion,
  storyContentSchema,
} from "./types";

const content = (kind: StoryPageKind, title: string, more: Partial<StoryContent> = {}) => ({
  ...emptyContent(kind, title),
  ...more,
});
const page = (id: string, draft: StoryContent): StoryPage => ({
  id,
  draft,
  revision: 1,
  updatedAt: 1,
  approved: { version: 1, at: 1, content: draft },
});
const NO_OUTLINE: StoryOutline = { title: "", chapters: [], variables: [] };

const pages = [
  { id: "mirra", content: content("character", "Mirra") },
  { id: "fang", content: content("item", "Cinder Fang") },
  { id: "light", content: content("rules", "Light") },
  { id: "knight", content: content("character", "Ash Knight") },
];
const index = nameIndex(pages);
const found = (text: string) =>
  findMentions(text, index).map(({ quote, pageIds, sure }) => [quote, pageIds[0], sure]);
const unknown = (text: string, notNames: string[] = []) =>
  unknownNames(text, nameIndex(pages, notNames)).map(({ quote }) => quote);

describe("names a person typed in a hurry", () => {
  it("knows a name of two words in any case, and one letter off", () => {
    expect(found("They fear the cinder fang.")).toEqual([["cinder fang", "fang", true]]);
    expect(found("She took the Cinder Fnag from two Ash Knights.")).toEqual([
      ["Cinder Fnag", "fang", false],
      ["Ash Knights", "knight", true],
    ]);
  });
  it("offers the capital for a person's name, and leaves light alone", () => {
    expect(found("Then mirra finds a light.")).toEqual([["mirra", "mirra", false]]);
  });
  it("finds the names inside a scene's own sentence of a name", () => {
    const scene = { id: "deal", content: content("scene", "Mirra asks Ash Knight") };
    const text = "Mirra asks Ash Knight for oil.";
    const names = findMentions(text, nameIndex([...pages, scene]), "deal");
    expect(names.map(({ pageIds }) => pageIds[0])).toEqual(["mirra", "knight"]);
  });
  it("stays quiet about a word the person said is no name", () => {
    expect(findMentions("then mirra ran", nameIndex(pages, ["mirra"]))).toEqual([]);
  });
});

describe("names that only begin sentences", () => {
  it("are found when they stand there twice and are never written small", () => {
    const text = "Mara lights a lamp. Lamps go out. Mara runs. She falls. She gets up. Lamps burn.";
    expect(namesThatBegin(text)).toEqual(["Mara", "Lamps"]);
    expect(namesThatBegin(`${text} The lamps burn.`)).toEqual(["Mara"]);
  });
});

describe("names with no page yet", () => {
  it("finds them inside a sentence and where a script lets them speak", () => {
    expect(unknown("Mirra met Old Wick. Old Wick laughed at Bo’s hat.")).toEqual([
      "Old Wick",
      "Old Wick",
      "Bo",
    ]);
    expect(unknown("ODILE: You came.\nMIRRA: I did.")).toEqual(["ODILE"]);
  });
  it("does not take the first word of a sentence, or a shout, for a name", () => {
    expect(unknown("Rain falls. Nobody comes. The door is OPEN.")).toEqual([]);
  });
  // Intent: on Windows the hero lost the underline first, because the hero is named most.
  it("keeps one the story uses often, and still knows a word the story also writes small", () => {
    const body =
      "Then Pip ran. Here Pip fell. Now Pip sleeps. The harbor froze. A harbor, my harbor.";
    const book = [{ id: "main", content: { ...content("lore", "Tale"), body } }];
    const names = unknownNames(`${body} We saw Harbor lights.`, nameIndex(book));
    expect(names.map(({ quote }) => quote)).toEqual(["Pip", "Pip", "Pip"]);
  });
  it("lets go of one the person said is no name", () => {
    expect(unknown("Every Sunday the shop is shut.", ["sunday"])).toEqual([]);
  });
  it("finds only speakers in a language that writes each noun with a capital", () => {
    expect(
      unknown("Der alte Mann geht mit dem Hund durch den Wald und sieht das Licht im Haus."),
    ).toEqual([]);
  });
  it("finds them in a short text that is mostly names", () => {
    const text = "The city burned on Bread Day. A woman called Sister Maren saw who did it.";
    expect(unknown(text)).toEqual(["Bread Day", "Sister Maren"]);
  });
});

describe("a page saved before the tools", () => {
  it("reads its clues as things to find, with no lines and no cast", () => {
    const { lines: _lines, cast: _cast, ...old } = content("place", "The pier");
    expect(storyContentSchema.parse({ ...old, clues: ["A wet boot."] })).toMatchObject({
      clues: [{ text: "A wet boot.", tells: "", wrong: false }],
      lines: [],
      cast: null,
    });
  });
});

describe("a small suggestion", () => {
  it("is one statement or one thing to find, and nothing else", () => {
    const fact = { text: "Pim never speaks.", truth: "true" as const };
    expect(smallSuggestion({ change: { addFacts: [fact] } })).toBe("keep");
    expect(
      smallSuggestion({ change: { addClues: [{ text: "Soot.", tells: "", wrong: false }] } }),
    ).toBe("find");
    expect(smallSuggestion({ change: { addFacts: [fact], body: "x" } })).toBeNull();
    expect(smallSuggestion({ change: { addFacts: [fact, fact] } })).toBeNull();
  });
});

describe("what somebody says now", () => {
  const lines = [
    { text: "Watch it.", when: [] },
    { text: "My good shoes.", when: ["it_rains"] },
    { text: "Lights off.", when: ["it_rains", "is_night"] },
    { text: "Never.", when: ["no such ("] },
  ];
  const said = (state: Record<string, boolean>) =>
    linesNow(lines, { it_rains: false, is_night: false, ...state }).map(({ text }) => text);
  it("is the line with the most conditions that all hold", () => {
    expect(said({})).toEqual(["Watch it."]);
    expect(said({ it_rains: true })).toEqual(["My good shoes."]);
    expect(said({ it_rains: true, is_night: true })).toEqual(["Lights off."]);
  });
  it("is nothing when no line fits", () => {
    expect(linesNow(lines.slice(1), { it_rains: false, is_night: true })).toEqual([]);
  });
});

const cast: StoryCast = {
  ...EMPTY_CAST,
  say: "A {Job} from {home}.",
  names: ["Oda", "Brin", "Kesh", "Tully"],
  parts: [
    {
      id: "home",
      name: "Home",
      choices: [
        { id: "pit", text: "Saltpit", often: 50 },
        { id: "high", text: "Highwind", often: 50 },
      ],
    },
    {
      id: "job",
      name: "Job",
      choices: [
        { id: "miner", text: "salt miner", often: 60 },
        { id: "medic", text: "medic", often: 40 },
        { id: "king", text: "king", often: 0 },
      ],
    },
  ],
  rules: [
    { id: "1", kind: "with", a: "miner", b: "pit", on: true },
    { id: "2", kind: "once", a: "medic", b: "", on: true },
  ],
};

describe("made-up people", () => {
  /** The same numbers each run, spread over the whole range. */
  const steady = () => {
    let seed = 7;
    return () => {
      seed = (seed * 16_807) % 2_147_483_647;
      return seed / 2_147_483_647;
    };
  };
  it("follow every rule, and a choice set to never does not come", () => {
    const random = steady();
    for (let town = 0; town < 200; town++) {
      const people = makeStrangers(cast, 3, [], random);
      expect(people).toHaveLength(3);
      expect(new Set(people.map(({ name }) => name)).size).toBe(3);
      expect(people.filter(({ picks }) => picks.job === "medic").length).toBeLessThanOrEqual(1);
      for (const { picks } of people) {
        expect(picks.job).not.toBe("king");
        if (picks.job === "miner") expect(picks.home).toBe("pit");
      }
    }
  });
  it("counts the people already there, and makes nobody when the rules leave nobody", () => {
    const medic = { name: "Oda", picks: { home: "pit", job: "medic" } };
    for (const { picks } of makeStrangers(cast, 3, [medic], steady()))
      expect(picks.job).toBe("miner");
    const never = { id: "3", kind: "never" as const, a: "miner", b: "pit", on: true };
    expect(makeStrangers({ ...cast, rules: [...cast.rules, never] }, 2, [medic])).toEqual([]);
  });
  it("are told in the person's sentence, or by their parts", () => {
    const miner = { name: "Oda", picks: { home: "pit", job: "miner" } };
    expect(tellStranger(cast, miner)).toBe("A salt miner from Saltpit.");
    expect(tellStranger({ ...cast, say: "" }, miner)).toBe("Saltpit, salt miner");
  });
  it("are nobody while there is no choice to give them", () => {
    expect(makeStrangers({ ...EMPTY_CAST, names: ["Oda"] }, 3)).toEqual([]);
  });
  it("say how often a choice comes", () => {
    expect(inHundred([{ often: 30 }, { often: 60 }], 30)).toBe(33);
    expect(inHundred([{ often: 0 }], 0)).toBe(0);
  });
});

describe("what a helper reads of the tools", () => {
  const held = [
    page("secret", content("secret", "The king burned the city", { body: "He hid a theft." })),
    page(
      "ring",
      content("item", "The ring", {
        clues: [
          { text: "Soot under the gold.", tells: "secret", wrong: false },
          { text: "The dragon did it.", tells: "secret", wrong: true },
        ],
      }),
    ),
    page(
      "crowd",
      content("group", "Tourists", { lines: [{ text: "My shoes.", when: ["it_rains"] }] }),
    ),
    page("town", content("cast", "People of a town", { cast })),
  ];
  const story = approvedStory({ outline: NO_OUTLINE, pages: held });
  const read = (id: string) => storyPack(story, { pageIds: [id] }).text;
  it("names the secret each piece hints at, and who is wrong", () => {
    expect(read("ring")).toContain('Soot under the gold. (hints at the secret "The king burned');
    expect(read("ring")).toContain("is wrong or lies about the secret");
    expect(read("secret")).toContain('"Soot under the gold." on The ring');
  });
  it("gives lines with when they are said, and a cast with its rules", () => {
    expect(read("crowd")).toContain('"My shoes." (when it_rains)');
    expect(read("town")).toContain('"salt miner" comes only together with "Saltpit"');
    expect(read("town")).toContain("salt miner (60)");
  });
  it("says who the player already met, so nobody makes them twice", () => {
    const oda = { name: "Oda", picks: { home: "pit", job: "medic" }, pageId: "oda" };
    const met = page("met", content("cast", "Met", { cast: { ...cast, kept: [oda] } }));
    const known = approvedStory({ outline: NO_OUTLINE, pages: [met] });
    expect(storyPack(known, { pageIds: ["met"] }).text).toMatch(/Already met.*Oda/);
  });
  it("finds nothing to fix in a secret told by pieces, or in what only a line waits for", () => {
    const variables = [
      { type: "boolean" as const, id: "it_rains", description: "It rains", initial: false },
    ];
    expect(
      storyProblems(
        { ...NO_OUTLINE, variables },
        held.map(({ id, draft }) => ({ id, content: draft })),
      ),
    ).toEqual([]);
  });
});
