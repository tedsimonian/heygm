import { BASIC_COMPONENTS } from "@a2ui/web_core/catalogs/basic/v1";
import { readEditor } from "@shared/editors/editor";
import { GAME_PARTS, GOOGLE_PARTS, PART_NAMES } from "@shared/editors/parts";
import { describe, expect, it } from "vitest";
import { kept, surfaceOf } from "./EditorSurface";

const at = (path: string) => ({ "@path": path });
const words = { label: "Hero", value: at("/r/hero") };
const options = [
  { label: "Calm", value: "calm" },
  { label: "Wild", value: "wild" },
];
/** Each of Google's parts an editor may name, with every property an editor may give it. */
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

describe("an editor in Google's A2UI library", () => {
  it.each(GOOGLE_PARTS)("%s passes here only as Google's own schema takes it", (component) => {
    const leaves = ["a", "b"].map((id) => ({ id, component: "Text", text: id }));
    const named = JSON.stringify(FULL[component]);
    const read = readEditor({
      version: 1,
      title: "T",
      data: { r: "r.json" },
      components: [
        { id: "root", component, ...FULL[component] },
        ...leaves.filter(({ id }) => named.includes(`"${id}"`)),
      ],
    });
    if (!("editor" in read)) throw new Error(read.problems.join("; "));
    const {
      id: _id,
      component: _component,
      ...props
    } = read.editor.components[0] as { id: string; component: string };
    const google = BASIC_COMPONENTS.find(({ name }) => name === component);
    expect(google?.schema.safeParse(props)).toMatchObject({ success: true });
  });

  it("knows every part an editor may name, Google's and ours", () => {
    expect([...GOOGLE_PARTS, ...GAME_PARTS]).toEqual(PART_NAMES);
    const read = readEditor({
      version: 1,
      title: "T",
      data: { r: "r.json" },
      components: [
        { id: "root", component: "Column", children: ["luck", "hero"] },
        { id: "luck", component: "Stat", label: "Luck", value: at("/r/luck"), min: 0, max: 9 },
        { id: "hero", component: "TextField", ...words },
      ],
    });
    if (!("editor" in read)) throw new Error(read.problems.join("; "));
    const surface = surfaceOf(read.editor);
    expect([...surface.catalog.components.keys()].sort()).toEqual([...PART_NAMES].sort());
    expect(surface.componentsModel.get("luck")?.type).toBe("Stat");
  });

  it("keeps a choice the one text the game holds, and a list a list", () => {
    expect(kept("calm", ["wild"])).toBe("wild");
    expect(kept(["calm"], ["calm", "wild"])).toEqual(["calm", "wild"]);
    expect(kept("Moth", "Luna")).toBe("Luna");
  });
});
