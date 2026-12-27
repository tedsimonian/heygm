import { BASIC_COMPONENTS } from "@a2ui/web_core/catalogs/basic/v1";
import { readBoard } from "@shared/boards/board";
import { GAME_PARTS, GOOGLE_PARTS, PART_NAMES } from "@shared/boards/parts";
import { describe, expect, it } from "vitest";
import { kept, surfaceOf } from "./BoardSurface";

const at = (path: string) => ({ "@path": path });
const words = { label: "Hero", value: at("/r/hero") };
const options = [
  { label: "Calm", value: "calm" },
  { label: "Wild", value: "wild" },
];
/** Each of Google's parts a board may name, with every property a board may give it. */
const FULL: Record<(typeof GOOGLE_PARTS)[number], object> = {
  Column: { children: ["a"] },
  Row: { children: ["a", "b"] },
  Tabs: { tabs: [{ title: "Hero", child: "a" }] },
  Card: { child: "a" },
  Divider: {},
  Text: { text: at("/r/hero"), variant: "caption" },
  TextField: { ...words, variant: "longText" },
  CheckBox: words,
  ChoicePicker: { ...words, options, variant: "multipleSelection", displayStyle: "checkbox" },
};

describe("a board in Google's A2UI library", () => {
  it.each(GOOGLE_PARTS)("%s passes here only as Google's own schema takes it", (component) => {
    const leaves = ["a", "b"].map((id) => ({ id, component: "Text", text: id }));
    const named = JSON.stringify(FULL[component]);
    const read = readBoard({
      version: 1,
      title: "T",
      data: { r: "r.json" },
      components: [
        { id: "root", component, ...FULL[component] },
        ...leaves.filter(({ id }) => named.includes(`"${id}"`)),
      ],
    });
    if (!("board" in read)) throw new Error(read.problems.join("; "));
    const {
      id: _id,
      component: _component,
      ...props
    } = read.board.components[0] as { id: string; component: string };
    const google = BASIC_COMPONENTS.find(({ name }) => name === component);
    expect(google?.schema.safeParse(props)).toMatchObject({ success: true });
  });

  it("knows every part a board may name, Google's and ours", () => {
    expect([...GOOGLE_PARTS, ...GAME_PARTS]).toEqual(PART_NAMES);
    const read = readBoard({
      version: 1,
      title: "T",
      data: { r: "r.json" },
      components: [
        { id: "root", component: "Column", children: ["luck", "hero"] },
        { id: "luck", component: "Stat", label: "Luck", value: at("/r/luck"), min: 0, max: 9 },
        { id: "hero", component: "TextField", ...words },
      ],
    });
    if (!("board" in read)) throw new Error(read.problems.join("; "));
    const surface = surfaceOf(read.board);
    expect([...surface.catalog.components.keys()].sort()).toEqual([...PART_NAMES].sort());
    expect(surface.componentsModel.get("luck")?.type).toBe("Stat");
  });

  it("keeps a choice the one text the game holds, and a list a list", () => {
    expect(kept("calm", ["wild"])).toBe("wild");
    expect(kept(["calm"], ["calm", "wild"])).toEqual(["calm", "wild"]);
    expect(kept("Moth", "Luna")).toBe("Luna");
  });
});
