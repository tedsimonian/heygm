import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { focusOn } from "./windowKeys";

const p = (x: string) => ({ "@path": x });
const num = (key: string, label: string) => ({ key, label, kind: "number" });
const FILES: Record<string, unknown> = {
  "data/things.json": [
    {
      id: "a",
      name: "Alpha",
      type: "fire",
      power: 5,
      note: "one",
      tags: ["x"],
      on: true,
      icon: "art/a.png",
    },
    { id: "b", name: "Beta", type: "ice", power: 2, note: "two", tags: [], on: false },
    { id: "c", name: "Gamma", type: "ice", power: 9, note: "", tags: [], on: false },
  ],
  "data/tree.json": [
    { id: "one", name: "One", x: 0, y: 0, links: ["two"], cost: 1 },
    { id: "two", name: "Two", x: 100, y: 0, links: [], cost: 2 },
    { id: "three", name: "Three", x: 100, y: 100, links: [], cost: 3 },
  ],
  "data/b.json": {
    xp: [10, 20, 40],
    rows: ["#.#", "...", "#.#"],
    drops: [
      { id: "x", name: "Coin", weight: 30 },
      { id: "y", name: "Gem", weight: 10 },
    ],
  },
};
const fields = [
  { key: "name", label: "Name" },
  {
    key: "type",
    label: "Element",
    kind: "choice",
    options: ["fire", "ice", "wind"].map((v) => ({ value: v, label: v })),
  },
  num("power", "Damage"),
  { key: "note", label: "Note", kind: "long" },
  { key: "tags", label: "Tags", kind: "tags" },
  { key: "on", label: "Boss only", kind: "yesno" },
];
const ed = (title: string, data: object, ...components: object[]) => ({
  version: 1,
  title,
  data,
  components,
});
Object.assign(FILES, {
  ".heygm/editors/a-cards.json": ed(
    "Cards",
    { t: "data/things.json" },
    {
      id: "root",
      component: "Collection",
      items: p("/t"),
      name: "name",
      group: "type",
      picture: "icon",
      fields,
    },
  ),
  ".heygm/editors/b-sheet.json": ed(
    "Sheet",
    { t: "data/things.json" },
    { id: "root", component: "Table", items: p("/t"), name: "name", fields },
  ),
  ".heygm/editors/c-tree.json": ed(
    "Tree",
    { t: "data/tree.json" },
    {
      id: "root",
      component: "SkillTree",
      nodes: p("/t"),
      name: "name",
      cost: "cost",
      fields: [{ key: "name", label: "Name" }, num("cost", "Cost")],
    },
  ),
  ".heygm/editors/d-balance.json": ed(
    "Balance",
    { b: "data/b.json" },
    { id: "root", component: "Column", children: ["c", "d"] },
    { id: "c", component: "Curve", points: p("/b/xp"), label: "XP needed", step: "Level" },
    { id: "d", component: "Chances", items: p("/b/drops"), name: "name" },
  ),
  ".heygm/editors/e-map.json": ed(
    "Map",
    { b: "data/b.json" },
    {
      id: "root",
      component: "MapGrid",
      rows: p("/b/rows"),
      tiles: [
        { value: ".", label: "Floor" },
        { value: "#", label: "Wall" },
      ],
    },
  ),
});
const boxOf = async (what: Locator) => {
  const box = await what.boundingBox();
  if (!box) throw new Error("it is not drawn");
  return box;
};
/** Every control of every part of ours, pressed once in the running app, by what it leaves in the game's file (docs/game-editors.md). */
const shots = process.env.HEYGM_GAME_EDITORS_SHOTS;
const theme = process.env.HEYGM_GAME_EDITORS_THEME === "light" ? "light" : "dark";
test("every control of the editors does what it says", async () => {
  test.setTimeout(160_000);
  const launched = await launchApp({ withMockProvider: true });
  const errors: string[] = [];
  try {
    const { page } = launched;
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => e.type() === "error" && errors.push(e.text()));
    await page.emulateMedia({ colorScheme: theme });
    await page.evaluate(async (t) => {
      await window.heygm.repos.setup({ kind: "init", name: "all" });
      document.documentElement.dataset.theme = t;
    }, theme);
    const folder = await page.evaluate(
      async () => (await window.heygm.repos.list()).find((r) => r.name === "all")?.path ?? "",
    );
    const put = (f: string, d: unknown) => {
      mkdirSync(dirname(join(folder, f)), { recursive: true });
      // e2e-fixture: input -- the game a helper made, with its editors
      writeFileSync(join(folder, f), `${JSON.stringify(d, null, 2)}\n`);
    };
    for (const [f, d] of Object.entries(FILES)) put(f, d);
    mkdirSync(join(folder, "art"));
    // e2e-fixture: input -- a picture of the game
    writeFileSync(
      join(folder, "art/a.png"),
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8Dwn4EIwDiqEAAKIgMBnmZLWwAAAABJRU5ErkJggg==",
        "base64",
      ),
    );
    const read = (f: string) => JSON.parse(readFileSync(join(folder, `data/${f}.json`), "utf8"));
    const btn = (name: string | RegExp, exact = true) => page.getByRole("button", { name, exact });
    const save = async () => {
      await btn(m.editorSave()).click();
      await expect(btn(m.editorSave())).toBeDisabled();
      await expect(page.getByText(m.editorSaved())).toBeVisible();
    };
    const go = (id: string) => page.locator(`[data-editors-item="${id}"]`).click();
    const shot = async (n: string) => {
      if (shots) await page.screenshot({ path: join(shots, `all-${theme}-${n}.png`) });
    };
    const item = async (name: string) => {
      await page
        .getByRole("menuitem", { name })
        .or(page.getByRole("menuitemcheckbox", { name }))
        .click();
    };
    await page.locator("[data-topbar]").getByRole("button", { name: m.editorsTitle() }).click();

    // Cards
    await go("a-cards");
    await page.getByRole("searchbox").fill("gam");
    await expect(btn(/Alpha/, false)).toHaveCount(0);
    await expect(btn(/Gamma/, false)).toBeVisible();
    await page.getByRole("searchbox").fill("zzz");
    await expect(page.getByText(m.editorNothingFound())).toBeVisible();
    await page.getByRole("searchbox").fill("");
    await page.getByRole("radio", { name: "fire" }).check({ force: true });
    await expect(btn(/Beta/, false)).toHaveCount(0);
    await page.getByRole("radio", { name: m.editorAll() }).check({ force: true });
    await btn(/Beta/, false).click();
    await page.getByRole("combobox", { name: "Element" }).selectOption("wind");
    await page.getByRole("textbox", { name: "Note" }).fill("a longer note");
    await page.getByRole("textbox", { name: "Tags" }).fill("ice, slow");
    await page.keyboard.press("Tab");
    await page.getByRole("switch", { name: "Boss only" }).click();
    await shot("cards");
    await btn(m.editorCopy()).click();
    await save();
    expect(read("things")).toHaveLength(4);
    expect(read("things")[1]).toMatchObject({
      type: "wind",
      note: "a longer note",
      tags: ["ice", "slow"],
      on: true,
    });
    await btn(m.editorRemove()).click();
    await btn(m.editorAdd()).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Newbie");
    await save();
    expect(read("things").map((t: { name: string }) => t.name)).toEqual([
      "Alpha",
      "Beta",
      "Gamma",
      "Newbie",
    ]);
    // Properties: each kind
    for (const [name, kind, extra] of [
      ["Area", m.editorKindNumber(), "tiles"],
      ["Pierces", m.editorKindYesNo(), ""],
      ["Rarity", m.editorKindChoice(), "common, rare"],
      ["Lore", m.editorKindText(), ""],
    ] as const) {
      await btn(`+ ${m.editorPropertyAdd()}`).click();
      await page.getByRole("textbox", { name: m.editorPropertyName() }).fill(name);
      await page
        .getByRole("combobox", { name: m.editorPropertyKind() })
        .selectOption({ label: kind });
      if (kind === m.editorKindChoice()) {
        await page.getByRole("textbox", { name: m.editorPropertyOptions() }).fill(extra);
        await page.keyboard.press("Tab");
      }
      if (extra === "tiles")
        await page.getByRole("textbox", { name: m.editorPropertyUnit() }).fill(extra);
      await shot(`prop-${name}`);
      await btn(m.editorPropertyAdd()).click();
    }
    await shot("props");
    await btn(m.editorPropertyMenu({ name: "Pierces" })).click();
    await shot("prop-menu");
    await item(m.editorPropertyRename());
    await page.getByRole("textbox", { name: m.editorPropertyName() }).fill("Goes through walls");
    await page.keyboard.press("Enter");
    await btn(m.editorPropertyMenu({ name: "Lore" })).click();
    await item(m.editorPropertyRemove());
    await btn(m.editorPropertyMenu({ name: "Area" })).click();
    await item(m.editorPropertyOptional());
    await page.keyboard.press("Escape");
    await save();
    expect(read("things")[0]).toMatchObject({ area: 0, pierces: false, rarity: "common" });
    expect(read("things")[0]).not.toHaveProperty("lore");
    // Undo one add is one step for every record
    await btn(m.editorUndo()).click();
    await btn(m.editorRedo()).click();
    await expect(page.getByText(m.editorUnsaved())).toHaveCount(0);

    // Sheet
    await go("b-sheet");
    await shot("sheet");
    const first = page.locator("tbody tr").first();
    await page.getByRole("columnheader", { name: "Damage" }).getByRole("button").first().click();
    await shot("sheet-sorted");
    await expect(page.locator("tbody tr")).toHaveCount(4);
    await page.getByRole("spinbutton", { name: "Alpha, Damage" }).fill("77");
    await btn(m.editorPropertyMenu({ name: "Note" })).click();
    await item(m.editorPropertyOptional());
    await page.keyboard.press("Escape");
    await page.getByRole("switch", { name: /Beta, .*Note/ }).click();
    await btn(m.editorAdd()).click();
    await save();
    expect(read("things")[0].power).toBe(77);
    expect(read("things")[1]).not.toHaveProperty("note");
    expect(read("things")).toHaveLength(5);
    await expect(first).toBeVisible();

    // A draft outlives switching, closing and coming back; discard drops it
    await page.getByRole("spinbutton", { name: "Alpha, Damage" }).fill("88");
    await go("c-tree");
    await go("d-balance");
    await go("b-sheet");
    await expect(page.getByRole("spinbutton", { name: "Alpha, Damage" })).toHaveValue("88");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await page.reload();
    await page.evaluate((t) => {
      document.documentElement.dataset.theme = t;
    }, theme);
    await page.locator("[data-topbar]").getByRole("button", { name: m.editorsTitle() }).click();
    await go("b-sheet");
    await expect(page.getByRole("spinbutton", { name: "Alpha, Damage" })).toHaveValue("88");
    expect(read("things")[0].power).toBe(77);
    await btn(m.editorDiscard()).click();
    await expect(page.getByRole("spinbutton", { name: "Alpha, Damage" })).toHaveValue("77");
    // A helper changes the same number
    await page.getByRole("spinbutton", { name: "Alpha, Damage" }).fill("88");
    const other = read("things");
    other[0].power = 5;
    other[1].power = 55;
    put("data/things.json", other);
    await btn(m.editorSave()).click();
    await expect(page.getByText(m.editorMoved())).toBeVisible();
    await shot("conflict");
    await btn(m.editorMovedMine()).click();
    await expect.poll(() => read("things")[0].power).toBe(88);
    expect(read("things")[1].power).toBe(55);
    await page.getByRole("spinbutton", { name: "Alpha, Damage" }).fill("99");
    other[0].power = 6;
    put("data/things.json", other);
    await btn(m.editorSave()).click();
    await btn(m.editorMovedTheirs()).click();
    await expect(page.getByRole("spinbutton", { name: "Alpha, Damage" })).toHaveValue("6");
    await expect(page.getByText(m.editorMoved())).toHaveCount(0);

    // Tree
    await go("c-tree");
    const pt = (id: string) => page.locator(`[data-point="${id}"]`);
    const c = async (l: ReturnType<typeof pt>) => {
      const b = await boxOf(l.locator("circle").first());
      return [b.x + b.width / 2, b.y + b.height / 2] as const;
    };
    await btn(m.editorZoomIn()).click();
    await btn(m.editorZoomOut()).click();
    await btn(m.editorZoomOut()).click();
    await btn(m.editorZoomAll()).click();
    await page.mouse.move(...(await c(pt("three"))));
    await shot("tree-dots");
    const d = await boxOf(pt("three").locator("[data-dot]").nth(2));
    await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2);
    await page.mouse.down();
    const o = await c(pt("one"));
    await page.mouse.move(o[0], d.y + 60, { steps: 5 });
    await shot("tree-pull");
    await page.mouse.up();
    await expect(page.locator("[data-point]")).toHaveCount(4);
    await page.getByRole("textbox", { name: "Name" }).fill("Fresh");
    await btn(m.editorTreePartFrom({ name: "Three" })).click();
    await expect(page.locator("[data-line]")).toHaveCount(1);
    await btn(m.editorAdd()).click();
    await btn(m.editorRemove()).click();
    await expect(page.locator("[data-point]")).toHaveCount(4);
    await save();
    expect(read("tree")[3]).toMatchObject({ name: "Fresh", links: [] });
    await page.getByText(m.editorTreeTry(), { exact: true }).click();
    await pt("two").click();
    await expect(page.getByText(m.editorTreePoints({ count: "3" }))).toBeVisible();
    await shot("tree-build");
    await btn(m.editorTreeClear()).click();
    await expect(page.getByText(m.editorTreePoints({ count: "0" }))).toBeVisible();

    // Balance
    await go("d-balance");
    await shot("balance");
    const lv = page.getByRole("slider", { name: "Level 2", exact: true });
    await focusOn(lv);
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowRight");
    await btn("+ Add a step after Level 3").click();
    await btn("Remove Level 4").click();
    await btn("+ Add a step after Level 3").click();
    await page.getByRole("textbox", { name: `Gem, ${m.editorName()}` }).fill("Ruby");
    await btn(m.editorAdd()).click();
    await btn("Remove Coin").click();
    await btn(/Test 1,000/, false).click();
    await shot("balance-2");
    await save();
    expect(read("b").xp).toHaveLength(4);
    expect(read("b").drops.map((x: { name: string }) => x.name)[0]).toBe("Ruby");
    expect(read("b").drops).toHaveLength(2);
    // Map, by keyboard and by mouse, each way
    await go("e-map");
    const map = page.getByRole("application");
    await focusOn(map);
    await shot("map");
    for (const w of [
      m.editorMapRowAbove(),
      m.editorMapRowBelow(),
      m.editorMapColumnLeft(),
      m.editorMapColumnRight(),
    ]) {
      await focusOn(map);
      await page.keyboard.press("Shift+F10");
      await item(w);
    }
    await save();
    expect(read("b").rows).toEqual([".....", ".#..#", ".....", ".....", ".#..#"]);
    for (const w of [m.editorMapRowRemove(), m.editorMapColumnRemove()]) {
      await focusOn(map);
      await page.keyboard.press("Shift+F10");
      await item(w);
    }
    const b = await boxOf(map);
    await page.mouse.move(b.x + b.width - 4, b.y + b.height - 4);
    for (const w of [
      m.editorMapRowAbove(),
      m.editorMapRowBelow(),
      m.editorMapRowRemove(),
      m.editorMapColumnLeft(),
      m.editorMapColumnRight(),
      m.editorMapColumnRemove(),
    ]) {
      const q = await boxOf(map);
      await page.mouse.move(q.x + q.width - 4, q.y + q.height - 4);
      await btn(w).click();
    }
    await page.getByRole("radio", { name: "Wall" }).click();
    await map.click({ position: { x: 5, y: 5 } });
    await shot("map-end");
    await save();
    await btn(m.editorAskGm()).click();
    await expect(page.getByRole("textbox").last()).toContainText(
      m.editorAskWords({ editor: "Map", game: "all" }).trim(),
    );
    await shot("ask");
    await page.locator("[data-topbar]").getByRole("button", { name: m.editorsTitle() }).click();
    await launched.app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]?.setSize(860, 640),
    );
    for (const id of ["a-cards", "b-sheet", "c-tree", "d-balance", "e-map"]) {
      await go(id);
      if (id === "a-cards") await btn(/Beta/, false).click();
      await shot(`small-${id}`);
    }
    expect(errors).toEqual([]);
  } finally {
    await launched.close();
  }
});
