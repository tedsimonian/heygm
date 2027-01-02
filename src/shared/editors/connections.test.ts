import { describe, expect, it } from "vitest";
import { type Connections, connectionsOf, touchedBy, withDrafts } from "./connections";
import { type Json, namedEdits } from "./data";

const at = (path: string) => ({ "@path": path });
const pick = (key: string, label: string, from: string, more = {}) => ({
  key,
  label,
  kind: "pick",
  from: at(from),
  ...more,
});
const list = (key: string, label: string, ...fields: object[]) => ({
  key,
  label,
  kind: "list",
  fields,
});
const text = { key: "name", label: "Name" };
const editor = (
  id: string,
  title: string,
  files: Record<string, string>,
  data: Record<string, Json>,
  ...components: object[]
) => ({
  id,
  file: { version: 1, title, data: files, components } as Json,
  data,
});
const cards = (items: string, fields: object[], more = {}) => ({
  id: "root",
  component: "Collection",
  items: at(items),
  name: "name",
  fields,
  ...more,
});

const items: Json = [
  { id: "fang", name: "Cinder Fang", icon: "fang.png", set: "ash" },
  { id: "crown", name: "Storm Crown", icon: "" },
];
const sets: Json = { ash: { name: "Ashwalker" } };
const foes: Json = [
  { id: "knight", name: "Ash Knight", loot: [{ item: "fang" }, { item: "fang" }] },
];
const loot = [
  editor(
    "foes",
    "Enemies",
    { foes: "foes.json", things: "items.json" },
    { foes, things: items },
    cards("/foes", [list("loot", "Loot", pick("item", "Item", "/things"))]),
  ),
  editor(
    "items",
    "Items",
    { items: "items.json", sets: "sets.json" },
    { items, sets },
    cards("/items", [text, pick("set", "Set", "/sets", { optional: true })], {
      picture: "icon",
      unreached: "Players can never find it.",
    }),
  ),
  editor(
    "sets",
    "Item sets",
    { sets: "sets.json" },
    { sets },
    {
      ...cards("/sets", [text]),
      component: "Table",
    },
  ),
];
const titles = ({ columns }: Connections) =>
  columns.map((column) => column.map(({ title }) => title));
const named = (found: Connections) => {
  const names = new Map(
    found.columns.flat().flatMap(({ things }) => things.map(({ key, name }) => [key, name])),
  );
  return found.connections.map(({ from, to, label }) => [names.get(from), label, names.get(to)]);
};
const keyOf = (found: Connections, name: string) =>
  found.columns
    .flat()
    .flatMap(({ things }) => things)
    .find((one) => one.name === name)?.key ?? "";

describe("how a game connects", () => {
  it("is read from the lists its editors show and what their fields pick", () => {
    const found = connectionsOf(loot);
    expect(titles(found)).toEqual([["Enemies"], ["Items"], ["Item sets"]]);
    expect(named(found)).toEqual([
      ["Ash Knight", "Loot", "Cinder Fang"],
      ["Cinder Fang", "Set", "Ashwalker"],
    ]);
    expect(found.columns[1]?.[0]).toMatchObject({
      editor: "items",
      things: [{ id: "fang", picture: "fang.png" }, { id: "crown" }],
    });
    const touched = touchedBy(found.connections, keyOf(found, "Cinder Fang"));
    expect([...touched.values()]).toEqual(["Loot", "Set"]);
  });

  it("points at what nothing leads to only where the list says what that means", () => {
    expect(connectionsOf(loot).look).toMatchObject([
      {
        kind: "unreached",
        editor: "items",
        why: "Players can never find it.",
        thing: { id: "crown" },
      },
    ]);
    const quiet = JSON.parse(JSON.stringify(loot).replace(/,"unreached":"[^"]+"/, ""));
    expect(connectionsOf(quiet).look).toEqual([]);
  });

  it("counts what is not saved yet, from every editor of the same file", () => {
    const [enemies, things, all] = loot;
    if (!enemies || !things || !all) throw new Error("three editors");
    const drops = structuredClone(foes) as { loot: object[] }[];
    drops[0]?.loot.push({ item: "crown" });
    const drafts: Record<string, ReturnType<typeof namedEdits>> = {
      foes: namedEdits(enemies.data, { ...enemies.data, foes: drops as Json }),
      items: namedEdits(things.data, {
        ...things.data,
        items: [{ id: "fang", name: "Fang", set: "ash" }, (items as Json[])[1] ?? null],
      }),
      sets: namedEdits(all.data, { sets: {} }),
    };
    const found = connectionsOf(withDrafts(loot, (id) => drafts[id] ?? []));
    expect(named(found)).toEqual([
      ["Ash Knight", "Loot", "Fang"],
      ["Ash Knight", "Loot", "Storm Crown"],
    ]);
    expect(found.look).toMatchObject([{ kind: "lost", gone: "ash", thing: { name: "Fang" } }]);
    expect(withDrafts(loot, () => [])).toEqual(loot);
  });

  it("handles one thing alone, words, tabs, links to its own list and a circle", () => {
    const race = editor(
      "race",
      "Race",
      { race: "race.json" },
      {
        race: {
          tires: ["soft", "rain"],
          cup: { name: "Cup", tire: "rain" },
          bestCars: [
            { name: "Comet", next: "Bolt", tuner: 7 },
            { name: "Bolt", next: "Bolt" },
          ],
          studio: [{ id: 7, name: "Ada", car: "Comet" }],
        },
      },
      {
        id: "root",
        component: "Tabs",
        tabs: [
          { title: "The cup", child: "cup" },
          { title: "People", child: "studio" },
        ],
      },
      {
        id: "cup",
        component: "Record",
        value: at("/race/cup"),
        fields: [pick("tire", "Tires", "/race/tires")],
      },
      {
        id: "studio",
        component: "Column",
        children: ["cars", "people"],
      },
      {
        ...cards("/race/bestCars", [
          pick("next", "Upgrade", "/race/bestCars"),
          pick("tuner", "Tuner", "/race/studio"),
        ]),
        id: "cars",
      },
      { ...cards("/race/studio", [pick("car", "Car", "/race/bestCars")]), id: "people" },
    );
    const found = connectionsOf([race]);
    expect(named(found)).toEqual([
      ["The cup", "Tires", "rain"],
      ["Comet", "Upgrade", "Bolt"],
      ["Comet", "Tuner", "Ada"],
      ["Ada", "Car", "Comet"],
    ]);
    // Every list stands in one place, though the cars and the people lead to each other.
    expect(titles(found).flat().sort()).toEqual(["Best cars", "Studio", "The cup", "Tires"]);
    expect(found.look).toEqual([]);
  });

  it("is nothing for a game whose editors stand alone, or cannot be read", () => {
    const alone = editor(
      "a",
      "A",
      { a: "a.json" },
      { a: [{ id: "x", name: "X" }] },
      cards("/a", [text]),
    );
    expect(connectionsOf([alone])).toEqual({ columns: [], connections: [], look: [] });
    expect(connectionsOf([{ id: "b", file: null, data: {} }]).columns).toEqual([]);
  });
});
