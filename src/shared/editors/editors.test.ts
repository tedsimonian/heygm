import { describe, expect, it } from "vitest";
import { changeLines, clashesOf } from "./changes";
import {
  editsBetween,
  entriesOf,
  type Json,
  type JsonObject,
  keyFor,
  namedEdits,
  placeOf,
  withEdits,
  withEditsOver,
  withEntry,
  withoutEntry,
  withValue,
} from "./data";
import { dataProblems, type Editor, mayEdit, readEditor, sourceOf } from "./editor";
import { dataIn, globalOf, rewriteJson, withDataIn } from "./jsonText";
import { lostLinks, nameAt, namesIn } from "./links";
import { type Field, fieldSchema, PART_NAMES, partsPage } from "./parts";
import { newRow, ofKind, shownAs, withPicks } from "./rows";

const tree = {
  version: 1,
  title: "Passive tree",
  data: { tree: "data/passives.json" },
  components: [
    { id: "root", component: "Column", children: ["points", "nodes"] },
    {
      id: "points",
      component: "Stat",
      label: "Points per level",
      value: { "@path": "/tree/perLevel" },
      min: 1,
      max: 5,
    },
    {
      id: "nodes",
      component: "SkillTree",
      nodes: { "@path": "/tree/nodes" },
      name: "name",
      cost: "cost",
      fields: [{ key: "damage", label: "Damage", kind: "number" }],
    },
  ],
};
const data: Record<string, Json> = {
  tree: {
    perLevel: 1,
    nodes: [
      { id: "a", name: "Start", x: 0, y: 0, links: ["b"], cost: 0, damage: 0 },
      { id: "b", name: "Iron skin", x: 90, y: 40, links: [], cost: 1, damage: 2 },
    ],
  },
};
const editorOf = (raw: unknown): Editor => {
  const read = readEditor(raw);
  if ("problems" in read) throw new Error(read.problems.join("\n"));
  return read.editor;
};
const problemsOf = (raw: unknown) => {
  const read = readEditor(raw);
  return "problems" in read ? read.problems.join("\n") : "";
};

describe("an editor's file", () => {
  it("reads one that fits the game's data", () => {
    expect(dataProblems(editorOf(tree), data)).toEqual([]);
  });

  it.each([
    ["an unknown part", { component: "Wheel" }, /no part named Wheel/],
    ["a missing prop", { component: "SkillTree", name: "name" }, /nodes/],
    ["an extra prop", { ...tree.components[2], glow: true }, /glow/],
    [
      "a file it does not name",
      { ...tree.components[2], nodes: { "@path": "/powers" } },
      /not a name under data/,
    ],
  ])("names what is wrong with %s", (_, part, words) => {
    const components = [...tree.components.slice(0, 2), { id: "nodes", ...part }];
    expect(problemsOf({ ...tree, components })).toMatch(words);
  });

  it("takes a dash in an id, which Google's library does not", () => {
    const read = readEditor({
      ...tree,
      components: [
        { id: "root", component: "Card", child: "the-tree" },
        { ...tree.components[2], id: "the-tree" },
      ],
    });
    expect(read).toMatchObject({
      editor: { components: [{ child: "the_tree" }, { id: "the_tree" }] },
    });
  });

  it("refuses a part shown twice, never shown or inside itself", () => {
    const root = (children: string[]) => ({
      ...tree,
      components: [{ ...tree.components[0], children }, ...tree.components.slice(1)],
    });
    expect(problemsOf(root(["points"]))).toMatch(/"nodes" is never shown/);
    expect(problemsOf(root(["points", "nodes", "nodes"]))).toMatch(/used twice/);
    expect(problemsOf(root(["points", "nodes", "root"]))).toMatch(/used twice/);
  });

  it.each([
    "../secrets.json",
    "/etc/x.json",
    ".git/x.json",
    "a/.env.json",
    "a\\b.json",
    "C:/a.json",
    "game.js",
    "a//b.json",
    ".hidden/a.data.js",
  ])("refuses the data file %s", (path) => {
    expect(problemsOf({ ...tree, data: { tree: path } })).toMatch(/data/);
  });

  it("names a line to nowhere and a value of the wrong kind", () => {
    const broken: Record<string, Json> = {
      tree: {
        perLevel: 1,
        nodes: [{ id: "a", name: "A", x: 0, y: 0, links: ["z"], damage: "lots" }],
      },
    };
    const said = dataProblems(editorOf(tree), broken).join("\n");
    expect(said).toMatch(/a is joined to z/);
    expect(said).toMatch(/damage of a is not of the kind number/);
  });
});

describe("the parts page", () => {
  it("names every part and what it takes, short enough to read in one go", () => {
    const page = partsPage();
    for (const name of PART_NAMES) expect(page).toContain(`${name} {`);
    expect(page).toContain(
      "SkillTree {nodes: @path, name: string, fields: [Field], x?: string = x",
    );
    expect(page.length).toBeLessThan(6500);
  });
});

describe("edits", () => {
  it("sets, adds and removes a value without touching the rest", () => {
    const at = placeOf("/tree/nodes/1/damage");
    const next = withValue(data, at, 7) as typeof data;
    expect((next.tree as { nodes: Json[] }).nodes[1]).toMatchObject({
      damage: 7,
      name: "Iron skin",
    });
    expect((data.tree as { nodes: Json[] }).nodes[1]).toMatchObject({ damage: 2 });
    expect(withValue({ a: 1, b: 2 }, ["a"], undefined)).toEqual({ b: 2 });
    expect(withValue({ a: 1 }, ["b", "c"], 3)).toEqual({ a: 1, b: { c: 3 } });
  });

  it("refuses a place that cannot be", () => {
    expect(withValue([1], ["4"], 1)).toBeNull();
    expect(withValue([1], ["0"], undefined)).toBeNull();
    expect(withValue("text", ["0"], 1)).toBeNull();
    expect(withValue({}, ["__proto__", "x"], 1)).toBeNull();
  });

  it("gives a new record a free id, in a list and in an object", () => {
    expect(withEntry([{ id: "fire" }], { id: "fire" }).id).toBe("fire-2");
    expect(withEntry([{ id: 4 }], { id: 4 })).toEqual({ data: [{ id: 4 }, { id: 5 }], id: "5" });
    expect(withEntry({ fire: { d: 1 } }, { id: "fire", d: 1 }).data).toHaveProperty("fire-2");
    expect(entriesOf(withoutEntry([{ id: "a" }, { id: "b" }], "0")).map((e) => e.id)).toEqual([
      "b",
    ]);
  });
});

describe("a draft", () => {
  const saved: JsonObject = {
    p: [
      { id: "a", hit: 1, wait: 2 },
      { id: "b", hit: 3 },
    ],
  };
  const draft: JsonObject = {
    p: [
      { id: "a", hit: 9, wait: 2 },
      { id: "b", hit: 3 },
    ],
  };

  it("saves only what differs", () => {
    expect(editsBetween(saved, saved)).toEqual([]);
    expect(editsBetween(saved, draft)).toEqual([{ at: ["p", "0", "hit"], was: 1, now: 9 }]);
  });

  it("joins what a helper changed elsewhere, and keeps the person's own", () => {
    const elsewhere: JsonObject = {
      p: [
        { id: "a", hit: 1, wait: 5 },
        { id: "b", hit: 3 },
      ],
    };
    expect(withEditsOver(saved, elsewhere, editsBetween(saved, draft))).toEqual({
      p: [
        { id: "a", hit: 9, wait: 5 },
        { id: "b", hit: 3 },
      ],
    });
  });

  it("never lands in a neighbor when a helper put a record in front", () => {
    const front: JsonObject = { p: [{ id: "new", hit: 1 }, ...(saved.p as JsonObject[])] };
    const edits = namedEdits(saved, draft);
    expect(withEdits(saved, edits)).toEqual(draft);
    expect(withEdits(front, edits)).toBeNull();
    expect(edits.every(mayEdit)).toBe(true);
    expect(withEditsOver(saved, front, edits)).toEqual({
      p: [{ id: "new", hit: 1 }, ...(draft.p as JsonObject[])],
    });
  });

  it("gives a new property a key the game's code can read, never one in use", () => {
    expect(keyFor("Area of effect", ["areaOfEffect"])).not.toBe("areaOfEffect");
    expect(keyFor("Area of effect", [])).toBe("areaOfEffect");
    expect(keyFor("効果範囲", [])).toMatch(/^[A-Za-z]\w*$/);
  });
});

describe("data kept as a script, for a game opened from the disk", () => {
  const text = '// The log speeds.\nwindow.SPEEDS = {\n  "slow": 1.0,\n  "fast": 3\n};\n';

  it("reads the data and writes back only what changed", () => {
    expect(dataIn("data/speeds.js", text)).toEqual({ slow: 1, fast: 3 });
    expect(globalOf("data/speeds.js", text)).toBe("SPEEDS");
    expect(withDataIn("data/speeds.js", text, { slow: 1, fast: 5 })).toBe(
      text.replace('"fast": 3', '"fast": 5'),
    );
  });

  it("takes no script that does more than set data", () => {
    for (const more of ["go();", "window.A = {}; go();", "window.A = {a: 1};", "const A = {};"])
      expect(dataIn("a.js", more)).toBeUndefined();
    expect(dataIn("a.json", text)).toBeUndefined();
  });

  it("reads past the comments above the data, and answers at once however many there are", () => {
    expect(dataIn("a.js", `/* log */\n/** speeds **/ // slow\n${text}`)).toEqual({
      slow: 1,
      fast: 3,
    });
    const before = performance.now();
    expect(dataIn("a.js", `${"/**/".repeat(31)}go();`)).toBeUndefined();
    expect(performance.now() - before).toBeLessThan(1_000);
  });
});

describe("writing an edit into the game's file", () => {
  const text = `{
\t"perLevel": 1.0,
\t"nodes": [
\t\t{ "id": "a", "x": 0, "links": ["b"] },
\t\t{ "id": "b", "x": 90, "links": [] }
\t]
}
`;
  const now = (change: (value: { perLevel: number; nodes: Json[] }) => void) => {
    const value = JSON.parse(text);
    change(value);
    return rewriteJson(text, value);
  };

  it("changes one line for one number and keeps every other character", () => {
    const after = now((value) => {
      value.nodes[1] = { id: "b", x: 12, links: [] };
    });
    expect(after).toBe(text.replace('"x": 90', '"x": 12'));
  });

  it("keeps an entry written half on one line as it is", () => {
    const file =
      '{ "soup": { "name": "Night soup", "price": 5,\n    "needs": ["egg", "chili"] }, "bowl": 1 }\n';
    const value = JSON.parse(file);
    value.soup.price = 6;
    expect(rewriteJson(file, value)).toBe(file.replace("5", "6"));
  });

  it("adds a record as its neighbors are written, and takes one out", () => {
    const added = now((value) => value.nodes.push({ id: "c", x: 5, links: ["a"] }));
    expect(added).toContain('"links": [] },\n\t\t{ "id": "c", "x": 5, "links": ["a"] }\n\t]');
    expect(added).toContain("1.0");
    const removed = now((value) => value.nodes.shift());
    expect(removed).toContain('"nodes": [\n\t\t{ "id": "b", "x": 90, "links": [] }\n\t]');
  });

  it("holds the new value whatever the layout", () => {
    const shapes: Json[] = [
      {},
      [],
      { a: [] },
      { a: { b: [1, { c: 'q"}]' }] }, "k,:": null },
      [[1, 2], [3]],
      "x",
      -1.5e3,
    ];
    for (const from of shapes)
      for (const to of shapes)
        for (const space of [undefined, 2, "\t"]) {
          const file = JSON.stringify(from, null, space);
          expect(JSON.parse(rewriteJson(file, to))).toEqual(to);
          expect(rewriteJson(file, from)).toBe(file);
        }
  });
});

describe("what a helper hears", () => {
  it("names each record and what changed, and nothing else", () => {
    const next = structuredClone(data) as { tree: { perLevel: number; nodes: Json[] } };
    next.tree.perLevel = 2;
    next.tree.nodes[1] = { ...(next.tree.nodes[1] as object), damage: 5, x: 10 };
    next.tree.nodes.push({ id: "c", name: "Frost", x: 1, y: 1, links: ["b"], cost: 1 });
    expect(changeLines(editorOf(tree), data, next)).toEqual([
      "Iron skin (b): damage 2 → 5",
      'added Frost (c): {"id":"c","name":"Frost","x":1,"y":1,"links":["b"],"cost":1}',
      "moved on the editor: Iron skin",
      "perLevel: 1 → 2",
    ]);
  });
});

const copied = () =>
  structuredClone(data) as {
    tree: { perLevel: number; nodes: [JsonObject, JsonObject] };
  };
describe("whose change stays", () => {
  it("names only what both changed, by the words on the editor, wherever the record is now", () => {
    const [mine, theirs] = [copied(), copied()];
    mine.tree.perLevel = 2;
    mine.tree.nodes[1].damage = 5;
    mine.tree.nodes[1].cost = 3;
    theirs.tree.perLevel = 4;
    theirs.tree.nodes[1].damage = 9;
    theirs.tree.nodes.reverse();
    expect(clashesOf(editorOf(tree), data, mine, theirs)).toEqual([
      { name: "", label: "Points per level", mine: 2, theirs: 4 },
      { name: "Iron skin", label: "Damage", mine: 5, theirs: 9 },
    ]);
  });

  it("says so when a helper took the record out", () => {
    const [mine, theirs] = [copied(), copied()];
    mine.tree.nodes[1].damage = 5;
    theirs.tree.nodes.pop();
    expect(clashesOf(editorOf(tree), data, mine, theirs)).toEqual([
      { name: "Iron skin", label: "Damage", mine: 5, theirs: undefined },
    ]);
  });
});

describe("links and rows", () => {
  const path = (at: string) => ({ "@path": at });
  const game: Record<string, Json> = {
    items: [
      { id: "fang", name: "Cinder Fang", set: "ash", rules: [] },
      { id: "helm", name: "Ash Helm", set: "ash", rules: [{ when: "hit", act: [] }] },
    ],
    sets: { ash: { name: "Ashwalker" } },
    foes: [{ id: 7, name: "Ash Knight", loot: [{ item: "fang", odds: 3 }], says: ["grr"] }],
  };
  const does: Field = fieldSchema.parse({
    key: "act",
    label: "Do",
    kind: "list",
    by: "do",
    kinds: [
      {
        value: "burn",
        label: "Burn",
        fields: [{ key: "power", label: "Power", kind: "number", min: 1 }],
      },
      {
        value: "give",
        label: "Give an item",
        fields: [{ key: "item", label: "Item", kind: "pick", from: path("/items") }],
      },
    ],
  });
  const editor = editorOf({
    version: 1,
    title: "Loot",
    data: { items: "data/items.json", sets: "data/sets.json", foes: "data/foes.json" },
    components: [
      { id: "root", component: "Column", children: ["items", "foes"] },
      {
        id: "items",
        component: "Collection",
        items: path("/items"),
        name: "name",
        fields: [
          { key: "set", label: "Set", kind: "pick", from: path("/sets") },
          {
            key: "rules",
            label: "Rules",
            kind: "list",
            fields: [{ key: "when", label: "When" }, does],
          },
        ],
      },
      {
        id: "foes",
        component: "Table",
        items: path("/foes"),
        name: "name",
        fields: [
          {
            key: "loot",
            label: "Loot",
            kind: "list",
            weight: "odds",
            fields: [
              { key: "item", label: "Item", kind: "pick", from: path("/items") },
              { key: "odds", label: "Weight", kind: "number" },
            ],
          },
          { key: "says", label: "Says", kind: "list", fields: [{ key: "/", label: "Line" }] },
        ],
      },
    ],
  });
  const withRule = (act: Json): Record<string, Json> => ({
    ...game,
    items: [{ id: "fang", name: "Cinder Fang", set: "ash", rules: [{ when: "hit", act }] }],
  });

  it("offers the records of any list, and the words of a plain one", () => {
    const pick = (from: string): Field => ({
      key: "x",
      label: "X",
      kind: "pick",
      from: path(from),
    });
    const options = (from: string, data: Json) => withPicks([pick(from)], data)[0]?.options;
    expect(options("/sets", game)).toEqual([{ value: "ash", label: "Ashwalker" }]);
    expect(options("/foes", game)).toEqual([{ value: 7, label: "Ash Knight" }]);
    expect(options("/kinds", { kinds: ["fire", "ice"] })).toEqual([
      { value: "fire", label: "fire" },
      { value: "ice", label: "ice" },
    ]);
    expect(options("/cars", { cars: [{ name: "Comet" }] })).toEqual([
      { value: "Comet", label: "Comet" },
    ]);
  });

  it("fits a game that links its lists, and names a link that leads nowhere without stopping a save", () => {
    expect([...dataProblems(editor, game), ...lostLinks(editor, game)]).toEqual([]);
    const lost = { ...withRule([{ do: "give", item: "gone" }]), sets: {} };
    expect(dataProblems(editor, lost)).toEqual([]);
    expect(lostLinks(editor, lost).map(({ id, name, to }) => [id, name, to])).toEqual([
      ["fang", "Cinder Fang", "ash"],
      ["fang", "Cinder Fang", "gone"],
    ]);
    const [{ source = "", to = "" } = {}] = lostLinks(editor, lost);
    const before = new Map(namesIn(editor, game).map(({ at, name }) => [at, name]));
    expect(before.get(nameAt(source, to))).toBe("Ashwalker");
  });

  it("names a row of a kind the editor does not know, or a wrong value inside one", () => {
    expect(dataProblems(editor, withRule([{ do: "sing" }])).join()).toMatch(/a row of a kind/);
    expect(dataProblems(editor, withRule([{ do: "burn", power: "lots" }])).join()).toMatch(
      /power of .*not of the kind number/,
    );
    const bare = structuredClone(editor);
    const part = bare.components[2];
    if (part && "fields" in part)
      part.fields = [
        { key: "a", label: "A", kind: "pick" },
        { key: "b", label: "B", kind: "list" },
      ];
    expect(dataProblems(bare, game).join()).toMatch(/pick a needs from.*list b needs fields/);
  });

  it("refuses a link to a file the editor does not name", () => {
    const [root, items] = editor.components;
    expect(
      problemsOf({
        version: 1,
        title: "T",
        data: { items: "data/items.json" },
        components: [{ ...root, children: ["items"] }, items],
      }),
    ).toMatch(/sets, which is not a name under data/);
  });

  it("starts a row with what it needs, and keeps what two kinds share", () => {
    const first = newRow(does);
    expect(first).toEqual({ do: "burn", power: 1 });
    expect(ofKind(does, { ...(first as JsonObject), note: "mine" }, "give")).toEqual({
      do: "give",
      item: "",
      note: "mine",
    });
    expect(
      newRow({
        key: "deck",
        label: "Deck",
        kind: "list",
        fields: [{ key: "/", label: "Card", kind: "text" }],
      }),
    ).toBe("");
    // One drawn by weight can come up at once.
    const foes = editor.components[2];
    const loot = foes && "fields" in foes ? foes.fields[0] : undefined;
    expect(loot && newRow(loot)).toEqual({ item: "", odds: 1 });
    expect(shownAs(does, [{ do: "burn" }, { do: "give" }])).toBe("Burn, Give an item");
  });

  it("tells a helper the one number in a row, and knows the same list in two editors", () => {
    const now = structuredClone(game) as { foes: { loot: JsonObject[] }[] };
    now.foes[0]?.loot.splice(0, 1, { item: "fang", odds: 9 });
    now.foes[0]?.loot.push({ item: "helm", odds: 1 });
    expect(changeLines(editor, game, now as unknown as Record<string, Json>)).toEqual([
      "Ash Knight (7): loot/0/odds 3 → 9",
      'Ash Knight (7): loot/1 nothing → {"item":"helm","odds":1}',
    ]);
    const other = { ...editor, data: { all: "data/items.json" } };
    expect(sourceOf(other, "/all")).toBe(sourceOf(editor, "/items"));
  });
});
