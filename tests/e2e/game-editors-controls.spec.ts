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
  ".heygm/editors/f-broken.json": ed(
    "Broken",
    { gone: "data/gone.json" },
    { id: "root", component: "Table", items: p("/gone"), name: "name", fields },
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
  test.setTimeout(200_000);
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
      await window.heygm.repos.setup({ kind: "init", name: "none-yet" });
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
    const saveButton = page.locator("[data-editors-save]");
    const save = async (count?: number) => {
      if (count) await expect(saveButton).toHaveText(m.editorSaveCount({ count }));
      const saved = Number(/\d+/.exec(await saveButton.innerText())?.[0]);
      await saveButton.click();
      await expect(page.getByText(m.editorSaved({ count: saved }))).toBeVisible();
      await expect(saveButton).toBeDisabled();
    };
    const sheet = page.getByRole("dialog");
    const inSheet = (name: string) => sheet.getByRole("button", { name, exact: true });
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

    // All editors: each opens by its card, and one names what will not open.
    await expect(page.locator("[data-editors-card]")).toHaveCount(6);
    // With a second game that has none, it says whose these are.
    await expect(page.locator("[data-editors-list] h3")).toHaveText("all");
    await expect(
      page.locator('[data-editors-card="f-broken"]').getByText(m.editorWontOpen()),
    ).toBeVisible();
    await shot("all");
    await btn(m.editorsAskOne()).click();
    await expect(inSheet(m.editorAskSend())).toBeDisabled();
    // The person may type at once.
    await expect(sheet.getByRole("textbox")).toBeFocused();
    await sheet.getByRole("textbox").fill("The shops and their prices");
    await shot("ask-one");
    await inSheet(m.editorAskSend()).click();
    await expect(page.getByText(m.editorsAsked())).toBeVisible();
    await expect
      .poll(() => (launched.mockProvider?.requestBodies() ?? []).join())
      .toContain(m.editorsAskWords({ words: "The shops and their prices" }));
    // One that will not open keeps the reason behind a press, and the GM hears it once.
    await page.locator('[data-editors-card="f-broken"]').click();
    await expect(
      page.getByRole("heading", { name: m.editorWontOpenTitle({ editor: "Broken" }) }),
    ).toBeVisible();
    await btn(m.editorAgain()).click();
    await btn(m.editorProblemWhy()).click();
    await shot("broken");
    await btn(m.editorFix()).click();
    await expect(page.getByText(m.editorAsked())).toBeVisible();
    await expect(btn(m.editorFix())).toBeDisabled();
    await go("");
    await page.locator('[data-editors-card="a-cards"]').click();

    // Cards
    // One is always open, and the arrows walk them in the game's order.
    const stage = (id: string) => page.locator(`[data-stage="${id}"]`);
    await expect(stage("a").locator("img")).toBeVisible();
    await expect(btn(m.editorPrevious())).toHaveAttribute("aria-disabled", "true");
    await btn(m.editorNext()).click();
    await btn(m.editorNext()).click();
    await expect(stage("c")).toHaveText(/Gamma/);
    await expect(btn(m.editorNext())).toHaveAttribute("aria-disabled", "true");
    await focusOn(btn(m.editorPrevious()));
    await page.keyboard.press("Enter");
    await expect(btn(/Beta/, false)).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-stage-picture]")).toHaveCount(1);
    await page.getByRole("searchbox").fill("gam");
    await expect(btn(/Alpha/, false)).toHaveCount(0);
    await expect(btn(/Gamma/, false)).toBeVisible();
    await page.getByRole("searchbox").fill("zzz");
    await expect(page.getByText(m.editorNothingFound())).toBeVisible();
    await page.getByRole("searchbox").fill("");
    const group = page.getByRole("combobox", { name: "Element" }).first();
    await group.selectOption("fire");
    await expect(btn(/Beta/, false)).toHaveCount(0);
    // The table shows what the search and the group leave, and goes back to cards.
    await page.getByRole("radio", { name: m.editorViewTable() }).check({ force: true });
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await group.selectOption({ label: m.editorAllOf({ name: "Element" }) });
    await expect(page.locator("tbody tr")).toHaveCount(3);
    await shot("cards-table");
    await page.getByRole("radio", { name: m.editorViewPicture() }).check({ force: true });
    await btn(/Beta/, false).click();
    await page.getByRole("combobox", { name: "Element" }).last().selectOption("wind");
    const damage = page.getByRole("spinbutton", { name: "Damage" });
    await btn(m.editorMore({ name: "Damage" })).click();
    await expect(damage).toHaveValue("3");
    // What is not saved yet shows: what it was, and a mark on the thing itself.
    await expect(page.locator("[data-was]")).toHaveText([
      m.editorWas({ value: "ice" }),
      m.editorWas({ value: "2" }),
    ]);
    await expect(btn(/Beta/, false).locator("[data-thing-changed]")).toBeVisible();
    await btn(m.editorLess({ name: "Damage" })).click();
    await expect(damage).toHaveValue("2");
    await expect(page.locator("[data-was]")).toHaveCount(1);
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
    await expect(page.locator("[data-was], [data-thing-changed]")).toHaveCount(0);
    await btn(m.editorRemove()).click();
    await btn(m.editorAdd()).click();
    await page.getByRole("textbox", { name: "Name" }).fill("Newbie");
    // One picked from a list is never left empty in the game.
    await expect(page.getByRole("combobox", { name: "Element" }).last()).toHaveValue("0");
    await save();
    expect(read("things").map((t: { name: string }) => t.name)).toEqual([
      "Alpha",
      "Beta",
      "Gamma",
      "Newbie",
    ]);
    // Properties: each kind
    await btn(m.editorPropertyAdd()).click();
    await inSheet(m.editorPropertyAdd()).click();
    await expect(sheet.getByText(m.editorPropertyNameNeeded())).toBeVisible();
    await sheet.getByRole("textbox", { name: m.editorPropertyName() }).fill("damage");
    await expect(sheet.getByText(m.editorPropertyTwice())).toBeVisible();
    await inSheet(m.editorBack()).click();
    await expect(sheet).toHaveCount(0);
    for (const [name, kind, extra] of [
      ["Area", m.editorKindNumber(), "tiles"],
      ["Pierces", m.editorKindYesNo(), ""],
      ["Rarity", m.editorKindChoice(), "common, rare"],
      ["Lore", m.editorKindText(), ""],
    ] as const) {
      await btn(m.editorPropertyAdd()).click();
      await page.getByRole("textbox", { name: m.editorPropertyName() }).fill(name);
      await sheet
        .getByRole("combobox", { name: m.editorPropertyKind() })
        .selectOption({ label: kind });
      if (kind === m.editorKindChoice()) {
        await page.getByRole("textbox", { name: m.editorPropertyOptions() }).fill(extra);
        await page.keyboard.press("Tab");
      }
      if (extra === "tiles")
        await page.getByRole("textbox", { name: m.editorPropertyUnit() }).fill(extra);
      // The one that is open can have it alone; the others then go without it.
      await sheet
        .getByLabel(
          name === "Rarity" ? m.editorPropertyForOne({ name: "Newbie" }) : m.editorPropertyForAll(),
          { exact: true },
        )
        .check();
      await shot(`prop-${name}`);
      await inSheet(m.editorPropertyAdd()).click();
      await expect(sheet).toHaveCount(0);
    }
    await shot("props");
    await btn(m.editorPropertiesEdit()).click();
    await sheet
      .getByRole("textbox", { name: m.editorPropertyNameOf({ name: "Pierces" }) })
      .fill("Goes through walls");
    await inSheet(m.editorPropertyRemoveOne({ name: "Lore" })).click();
    await sheet
      .locator('[data-property="area"]')
      .getByRole("switch", { name: m.editorPropertyOptional() })
      .click();
    await shot("props-edit");
    await inSheet(m.editorDone()).click();
    await expect(btn(m.editorPropertiesEdit())).toBeFocused();
    await save();
    expect(read("things")[0]).toMatchObject({ area: 0, pierces: true });
    expect(read("things")[0]).not.toHaveProperty("rarity");
    expect(read("things")[3]).toMatchObject({ rarity: "common" });
    expect(read("things")[0]).not.toHaveProperty("lore");
    const labels = () =>
      JSON.parse(
        readFileSync(join(folder, ".heygm/editors/a-cards.json"), "utf8"),
      ).components[0].fields.map((field: { label: string }) => field.label);
    expect(labels()).toContain("Goes through walls");
    // Undo one add is one step for every record
    await btn(m.editorUndo()).click();
    await btn(m.editorRedo()).click();
    await expect(page.getByText(m.editorSame())).toBeVisible();

    // Sheet
    await go("b-sheet");
    await shot("sheet");
    const first = page.locator("tbody tr").first();
    await page.getByRole("columnheader", { name: "Damage" }).getByRole("button").first().click();
    await shot("sheet-sorted");
    await expect(page.locator("tbody tr")).toHaveCount(4);
    await page.getByRole("spinbutton", { name: "Alpha, Damage" }).fill("77");
    await btn(m.editorPropertiesEdit()).click();
    await sheet
      .locator('[data-property="note"]')
      .getByRole("switch", { name: m.editorPropertyOptional() })
      .click();
    await inSheet(m.editorDone()).click();
    await btn(m.editorPropertyTurnOffFor({ name: "Beta, Note" })).click();
    await btn(m.editorPropertyTurnOffFor({ name: "Gamma, Note" })).click();
    await btn(m.editorPropertyTurnOnFor({ name: "Gamma, Note" })).click();
    await shot("sheet-off");
    await btn(m.editorAdd()).click();
    await save();
    expect(read("things")[0].power).toBe(77);
    expect(read("things")[1]).not.toHaveProperty("note");
    expect(read("things")[2].note).toBe("");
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
    // Discard is a step too, so a slip of the hand loses nothing.
    await expect(page.getByText(m.editorDiscarded())).toBeVisible();
    await btn(m.editorUndo()).click();
    await expect(page.getByRole("spinbutton", { name: "Alpha, Damage" })).toHaveValue("88");
    await btn(m.editorDiscard()).click();
    // A helper changes the same number
    await page.getByRole("spinbutton", { name: "Alpha, Damage" }).fill("88");
    const other = read("things");
    other[0].power = 5;
    other[1].power = 55;
    put("data/things.json", other);
    await saveButton.click();
    await expect(page.getByText(m.editorMoved())).toBeVisible();
    // It shows both numbers, and going back keeps mine waiting.
    await expect(sheet.locator("[data-editors-clash]")).toHaveText(/Alpha, Damage.*88.*5/s);
    await shot("conflict");
    await inSheet(m.editorBack()).click();
    await expect(page.getByRole("spinbutton", { name: "Alpha, Damage" })).toHaveValue("88");
    expect(read("things")[0].power).toBe(5);
    await saveButton.click();
    await btn(m.editorMovedMine()).click();
    await expect.poll(() => read("things")[0].power).toBe(88);
    expect(read("things")[1].power).toBe(55);
    await page.getByRole("spinbutton", { name: "Alpha, Damage" }).fill("99");
    other[0].power = 6;
    put("data/things.json", other);
    await saveButton.click();
    await btn(m.editorMovedTheirs()).click();
    await expect(page.getByRole("spinbutton", { name: "Alpha, Damage" })).toHaveValue("6");
    await expect(page.getByText(m.editorMoved())).toHaveCount(0);

    // Tree
    await go("c-tree");
    const pt = (id: string) => page.locator(`[data-point="${id}"]`);
    const c = async (l: ReturnType<typeof pt>) => {
      const b = await boxOf(l.locator("[data-face]"));
      return [b.x + b.width / 2, b.y + b.height / 2] as const;
    };
    // The view moves like the studio's board: its bar shows only once it has moved.
    const reset = btn(m.uiViewReset());
    const wide = async () => (await boxOf(pt("one").locator("[data-face]"))).width;
    const atRest = await wide();
    await expect(reset).toHaveCount(0);
    const [cx, cy] = await c(pt("one"));
    await page.mouse.move(cx, cy);
    await page.mouse.wheel(0, -400);
    await expect(reset).toBeVisible();
    await expect.poll(wide).toBeGreaterThan(atRest);
    const ground = await boxOf(page.locator("[data-point]").first().locator(".."));
    const corner = [ground.x + 14, ground.y + ground.height - 14] as const;
    const before = await c(pt("one"));
    await page.mouse.move(...corner);
    await page.mouse.down();
    await page.mouse.move(corner[0] + 30, corner[1] - 60, { steps: 4 });
    await page.mouse.up();
    expect((await c(pt("one")))[1]).toBeLessThan(before[1]);
    await shot("tree-zoom");
    await btn(m.uiViewZoomIn()).click();
    await btn(m.uiViewZoomOut()).click();
    await reset.click();
    await expect(reset).toHaveCount(0);
    expect(await wide()).toBeCloseTo(atRest, 0);
    await page.mouse.dblclick(...corner);
    await expect(reset).toBeVisible();
    await focusOn(pt("one"));
    await page.keyboard.press("0");
    await expect(reset).toHaveCount(0);
    await page.keyboard.press("+");
    await expect(reset).toBeVisible();
    await page.keyboard.press("-");
    await expect(reset).toHaveCount(0);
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
    // Join by a press on the other one, and take the line away again.
    await btn(m.editorTreeJoin()).click();
    await expect(page.getByText(m.editorTreeJoinPick())).toBeVisible();
    await btn(m.editorTreeJoinStop()).click();
    await btn(m.editorTreeJoin()).click();
    await pt("two").click();
    await expect(page.locator("[data-line]")).toHaveCount(2);
    await btn(m.editorTreePartFrom({ name: "Two" })).click();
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
    await btn("Add a step after Level 3").click();
    await btn("Remove Level 4").click();
    await btn("Add a step after Level 3").click();
    const bar = await boxOf(page.getByRole("slider", { name: "Level 1", exact: true }));
    await page.mouse.move(bar.x + bar.width / 2, bar.y + 3);
    await page.mouse.down();
    await page.mouse.move(bar.x + bar.width / 2, bar.y - 60, { steps: 5 });
    await page.mouse.up();
    const odds = page.locator("[data-odds]");
    await expect(odds).toContainText("75%");
    await btn(/Gem/, false).click();
    await expect(odds).toContainText("25%");
    await expect(odds.locator("[data-lit]")).toHaveCount(25);
    await page.getByRole("textbox", { name: m.editorName() }).fill("Ruby");
    await page.getByRole("slider", { name: m.editorChance() }).fill("15");
    await expect(page.getByRole("spinbutton", { name: m.editorWeight() })).toHaveValue("15");
    await expect(odds).toContainText("33.3%");
    await expect(page.locator("[data-was]")).toHaveText(m.editorWas({ value: "10" }));
    await page.getByRole("spinbutton", { name: m.editorWeight() }).fill("30");
    await expect(odds).toContainText("50%");
    await btn(m.editorAdd()).click();
    await btn(/Coin/, false).first().click();
    await btn("Remove Coin").click();
    // The one beside it opens.
    await expect(btn(/Ruby/, false).first()).toHaveAttribute("aria-pressed", "true");
    await btn(/Test 1,000/, false).click();
    await expect(page.locator("[data-thing]").first()).toHaveText(/\d+ dropped/);
    await shot("balance-2");
    await save();
    expect(read("b").xp).toHaveLength(4);
    expect(read("b").xp[0]).toBeGreaterThan(10);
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
    await sheet.getByRole("textbox").fill("Make it wider");
    await shot("ask");
    await inSheet(m.editorAskSend()).click();
    await expect(page.getByText(m.editorAsked())).toBeVisible();
    await expect(sheet).toHaveCount(0);
    await expect
      .poll(() => (launched.mockProvider?.requestBodies() ?? []).join())
      .toContain("Make it wider");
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
