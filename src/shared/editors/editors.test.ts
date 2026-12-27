import { describe, expect, it } from "vitest";
import { changeLines, clashesOf } from "./changes";
import {
  editsBetween,
  entriesOf,
  type Json,
  type JsonObject,
  keyFor,
  placeOf,
  withEditsOver,
  withEntry,
  withoutEntry,
  withValue,
} from "./data";
import { dataProblems, type Editor, readEditor } from "./editor";
import { rewriteJson } from "./jsonText";
import { PART_NAMES, partsPage } from "./parts";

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
    expect(page.length).toBeLessThan(5000);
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

  it("gives a new property a key the game's code can read, never one in use", () => {
    expect(keyFor("Area of effect", ["areaOfEffect"])).not.toBe("areaOfEffect");
    expect(keyFor("Area of effect", [])).toBe("areaOfEffect");
    expect(keyFor("効果範囲", [])).toMatch(/^[A-Za-z]\w*$/);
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
