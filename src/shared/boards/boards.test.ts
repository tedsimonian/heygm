import { describe, expect, it } from "vitest";
import { type Board, dataProblems, readBoard } from "./board";
import { changeLines } from "./changes";
import { entriesOf, type Json, placeOf, withEntry, withoutEntry, withValue } from "./data";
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
const boardOf = (raw: unknown): Board => {
  const read = readBoard(raw);
  if ("problems" in read) throw new Error(read.problems.join("\n"));
  return read.board;
};
const problemsOf = (raw: unknown) => {
  const read = readBoard(raw);
  return "problems" in read ? read.problems.join("\n") : "";
};

describe("a board's file", () => {
  it("reads one that fits the game's data", () => {
    expect(dataProblems(boardOf(tree), data)).toEqual([]);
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
    const read = readBoard({
      ...tree,
      components: [
        { id: "root", component: "Card", child: "the-tree" },
        { ...tree.components[2], id: "the-tree" },
      ],
    });
    expect(read).toMatchObject({
      board: { components: [{ child: "the_tree" }, { id: "the_tree" }] },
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
    const said = dataProblems(boardOf(tree), broken).join("\n");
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
    expect(changeLines(boardOf(tree), data, next)).toEqual([
      "Iron skin (b): damage 2 → 5",
      'added Frost (c): {"id":"c","name":"Frost","x":1,"y":1,"links":["b"],"cost":1}',
      "moved on the board: Iron skin",
      "perLevel: 1 → 2",
    ]);
  });
});
