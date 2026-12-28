import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { focusOn, pressKey, pressWindowKey } from "./windowKeys";

/**
 * Editors that work together (docs/game-editors.md, "Links and rows"), in three
 * games that share nothing: one of loot and sets, one of cards, one of races.
 * What each can pick, and what its rows can be, comes from that game alone.
 */
const at = (path: string) => ({ "@path": path });
const num = (key: string, label: string, more = {}) => ({ key, label, kind: "number", ...more });
const pick = (key: string, label: string, from: string, more = {}) => ({
  key,
  label,
  kind: "pick",
  from: at(from),
  ...more,
});
const editor = (title: string, data: object, ...components: object[]) => ({
  version: 1,
  title,
  data,
  components,
});
const kind = (value: string, label: string, ...fields: object[]) => ({ value, label, fields });
const of = (component: string, items: string, fields: object[], more = {}) => ({
  id: "root",
  component,
  items: at(items),
  name: "name",
  fields,
  ...more,
});

type Files = Record<string, unknown>;
const LOOT: Files = {
  "data/items.json": [
    {
      id: "fang",
      name: "Cinder Fang",
      set: "ash",
      acts: [{ on: "kill", does: [{ do: "burn", power: 4 }] }],
    },
    { id: "helm", name: "Ash Helm", set: "ash", acts: [] },
    { id: "coin", name: "Old Coin", acts: [] },
  ],
  "data/sets.json": {
    ash: { name: "Ashwalker", armor: 5 },
    tide: { name: "Tidecaller", armor: 2 },
  },
  "data/foes.json": [
    {
      id: "knight",
      name: "Ash Knight",
      health: 40,
      loot: [
        { item: "fang", odds: 1 },
        { item: "coin", odds: 3 },
      ],
    },
  ],
  ".heygm/editors/foes.json": editor(
    "Enemies",
    { foes: "data/foes.json", items: "data/items.json" },
    of("Collection", "/foes", [
      num("health", "Health"),
      {
        key: "loot",
        label: "Loot",
        kind: "list",
        weight: "odds",
        fields: [pick("item", "Item", "/items"), num("odds", "Weight", { min: 0 })],
      },
    ]),
  ),
  ".heygm/editors/items.json": editor(
    "Items",
    { items: "data/items.json", sets: "data/sets.json" },
    of("Collection", "/items", [
      { key: "name", label: "Name" },
      pick("set", "Set", "/sets", { optional: true }),
      {
        key: "acts",
        label: "What it does",
        kind: "list",
        fields: [
          {
            key: "on",
            label: "When",
            kind: "choice",
            options: [
              { value: "kill", label: "You kill an enemy" },
              { value: "hurt", label: "You are hurt" },
            ],
          },
          {
            key: "does",
            label: "Then",
            kind: "list",
            by: "do",
            kinds: [
              kind("burn", "Burn", num("power", "Damage")),
              kind("grow", "Turn into", pick("into", "Item", "/items")),
            ],
          },
        ],
      },
    ]),
  ),
  ".heygm/editors/sets.json": editor(
    "Set items",
    { sets: "data/sets.json" },
    of("Table", "/sets", [{ key: "name", label: "Name" }, num("armor", "Armor")]),
  ),
};
// A deck is a list of plain ids, and one editor shows both lists on its tabs.
const CARDS: Files = {
  "cards.json": {
    cards: [
      { id: 1, name: "Strike", cost: 1 },
      { id: 2, name: "Guard", cost: 1 },
      { id: 3, name: "Meteor", cost: 3 },
    ],
    decks: [{ id: "start", name: "First deck", cards: [1, 1, 2] }],
  },
  ".heygm/editors/decks.json": editor(
    "Decks",
    { game: "cards.json" },
    {
      id: "root",
      component: "Tabs",
      tabs: [
        { title: "Decks", child: "decks" },
        { title: "Cards", child: "cards" },
      ],
    },
    {
      ...of("Collection", "/game/decks", [
        {
          key: "cards",
          label: "Cards",
          kind: "list",
          fields: [pick("/", "Card", "/game/cards")],
        },
      ]),
      id: "decks",
    },
    { ...of("Collection", "/game/cards", [num("cost", "Energy")]), id: "cards" },
  ),
};
// The one thing here is no list, its picks are plain words, and its rows are the race's own events.
const RACE: Files = {
  "race.json": {
    tires: ["soft", "hard", "rain"],
    cup: { laps: 3, tire: "soft", events: [{ type: "rain", lap: 2 }] },
  },
  ".heygm/editors/cup.json": editor(
    "Cup",
    { race: "race.json" },
    {
      id: "root",
      component: "Record",
      value: at("/race/cup"),
      fields: [
        num("laps", "Laps", { min: 1 }),
        pick("tire", "Tires", "/race/tires"),
        {
          key: "events",
          label: "Events",
          kind: "list",
          fields: [num("lap", "Lap", { min: 1 })],
          kinds: [
            kind("rain", "It rains"),
            kind("oil", "Oil on the track", num("slip", "Slip", { min: 5 })),
          ],
        },
      ],
    },
  ),
};

const shots = process.env.HEYGM_GAME_EDITORS_SHOTS;
const theme = process.env.HEYGM_GAME_EDITORS_THEME === "light" ? "light" : "dark";
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `link-${theme}-${name}.png`) });
};

test("editors follow each game's own lists, links and kinds", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  const errors: string[] = [];
  try {
    const { page } = launched;
    page.setDefaultTimeout(5000);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (one) => one.type() === "error" && errors.push(one.text()));
    await page.emulateMedia({ colorScheme: theme });
    const folders: Record<string, string> = {};
    for (const [name, files] of Object.entries({ loot: LOOT, cards: CARDS, race: RACE })) {
      folders[name] = await page.evaluate(async (called) => {
        await window.heygm.repos.setup({ kind: "init", name: called });
        return (await window.heygm.repos.list()).find((one) => one.name === called)?.path ?? "";
      }, name);
      for (const [file, value] of Object.entries(files)) {
        const to = join(folders[name] ?? "", file);
        mkdirSync(dirname(to), { recursive: true });
        // e2e-fixture: input -- a game a helper made, with its editors
        writeFileSync(to, `${JSON.stringify(value, null, 2)}\n`);
      }
    }
    await page.evaluate((look) => {
      document.documentElement.dataset.theme = look;
    }, theme);
    const read = (game: string, file: string) =>
      JSON.parse(readFileSync(join(folders[game] ?? "", file), "utf8"));
    const main = page.locator("[data-editors-main]");
    const btn = (name: string | RegExp) => main.getByRole("button", { name, exact: true });
    const row = (name: string) => main.getByRole("group", { name, exact: true });
    const link = (name: string) => btn(`${m.editorOpenLink()}: ${name}`);
    const title = (name: string) => main.getByRole("heading", { name, exact: true, level: 2 });
    const go = (id: string) => page.locator(`[data-editors-item="${id}"]`).click();
    const save = async () => {
      await page.locator("[data-editors-save]").click();
      // Save is also off while it writes, so the words say when the files are done.
      await expect(main.getByRole("status").first()).toHaveText(m.editorSame());
    };
    await shot(page, "start");
    await page
      .locator("[data-topbar]")
      .getByRole("button", { name: m.editorsTitle() })
      .press("Enter");

    // Loot: an enemy drops items, each with its real chance.
    await go("foes");
    await main.getByRole("button", { name: /Ash Knight/ }).click();
    await expect(row("Loot 1")).toContainText("25%");
    await expect(row("Loot 1").getByRole("combobox", { name: /Item/ })).toHaveText(/Cinder Fang/);
    await btn(m.editorRowAdd({ name: "Loot" })).click();
    await row("Loot 3").getByRole("combobox", { name: /Item/ }).selectOption("Ash Helm");
    await row("Loot 3").getByRole("spinbutton", { name: "Weight" }).fill("4");
    await expect(row("Loot 1")).toContainText("12.5%");
    await btn(m.editorRowUp({ name: "Loot 3" })).click();
    await btn(m.editorRowDown({ name: "Loot 1" })).click();
    await btn(m.editorRemoveOne({ name: "Loot 3" })).click();
    await shot(page, "loot");

    // Its name leads to the item, in the editor that shows items; what was changed here waits.
    await link("Cinder Fang").click();
    await expect(title("Items")).toBeVisible();
    await expect(main.getByRole("textbox", { name: "Name" })).toHaveValue("Cinder Fang");
    await expect(page.locator('[data-editors-item="foes"]')).toContainText(
      m.editorUnsaved({ count: 6 }),
    );
    // A row of a rule turns into another of this game's kinds.
    await btn(m.editorRowAdd({ name: "Then" })).click();
    const second = row("Then 2");
    await second.getByRole("combobox", { name: /Then 2/ }).selectOption("Turn into");
    await second.getByRole("combobox", { name: "Item" }).selectOption("Old Coin");
    await btn(m.editorRowAdd({ name: "What it does" })).click();
    await row("What it does 2")
      .getByRole("combobox", { name: /When/ })
      .selectOption("You are hurt");
    await shot(page, "rule");
    await save();
    expect(read("loot", "data/items.json")[0].acts).toEqual([
      {
        on: "kill",
        does: [
          { do: "burn", power: 4 },
          { do: "grow", into: "coin" },
        ],
      },
      { on: "hurt", does: [] },
    ]);
    // On to its set, by the keyboard, and back twice.
    await focusOn(link("Ashwalker"));
    await pressKey(link("Ashwalker"), "Enter");
    await expect(title("Set items")).toBeVisible();
    await expect(main.locator('tr[data-record="ash"] input').first()).toBeFocused();
    await shot(page, "set");
    // A set that goes leaves its items a link to mend, and the save goes through.
    await btn(m.editorRemoveOne({ name: "Ashwalker" })).click();
    // The app hears its own keys before the page does, as a person's keyboard sends them.
    await pressWindowKey(launched.app, "s", ["meta"]);
    await expect(main.getByRole("status").first()).toHaveText(m.editorSame());
    expect(read("loot", "data/sets.json")).not.toHaveProperty("ash");
    await btn(m.editorBackTo({ editor: "Items" })).click();
    await expect(main.getByRole("textbox", { name: "Name" })).toHaveValue("Cinder Fang");
    const set = main.getByRole("combobox", { name: "Set" });
    await expect(set).toContainText(m.editorPickGone({ name: "ash" }));
    await expect(set).toHaveAttribute("aria-invalid", "true");
    // Said by its name, though the game no longer holds it, and with no page to open.
    const lost = (name: string) =>
      main.getByText(m.editorLost({ name, gone: "Ashwalker" }), { exact: false });
    await expect(lost("Cinder Fang")).toBeVisible();
    await expect(link(m.editorPickGone({ name: "ash" }))).toHaveCount(0);
    await shot(page, "gone");
    await set.selectOption("Tidecaller");
    await expect(lost("Cinder Fang")).toHaveCount(0);
    await link("Ash Helm").click();
    await expect(main.getByRole("textbox", { name: "Name" })).toHaveValue("Ash Helm");
    await main.getByRole("switch", { name: m.editorPropertyUses({ name: "Set" }) }).click();
    await save();
    await expect(main.locator("[data-editors-lost]")).toHaveCount(0);
    expect(read("loot", "data/items.json")[0].set).toBe("tide");
    expect(read("loot", "data/items.json")[1]).not.toHaveProperty("set");
    // The table shows the same rows in a few words, and opens them over the page.
    await main.getByRole("radio", { name: m.editorViewTable() }).check({ force: true });
    await btn(/Cinder Fang, What it does: You kill an enemy, You are hurt/).click();
    const sheet = page.getByRole("dialog");
    await sheet
      .getByRole("button", { name: m.editorRemoveOne({ name: "Cinder Fang, What it does 2" }) })
      .click();
    await shot(page, "table");
    await sheet.getByRole("button", { name: m.editorDone(), exact: true }).click();
    await save();
    expect(read("loot", "data/items.json")[0].acts).toHaveLength(1);
    await go("foes");
    await save();
    expect(read("loot", "data/foes.json")[0].loot).toEqual([
      { item: "helm", odds: 4 },
      { item: "fang", odds: 1 },
    ]);

    // Cards: a deck is a list of ids, and a card opens on the other tab of the same editor.
    await go("decks");
    await main.getByRole("button", { name: /First deck/ }).click();
    await btn(m.editorRowAdd({ name: "Cards" })).click();
    await row("Cards 4").getByRole("combobox").selectOption("Meteor");
    await shot(page, "deck");
    await link("Meteor").click();
    await expect(main.getByRole("tab", { name: "Cards" })).toHaveAttribute("aria-selected", "true");
    await expect(main.getByRole("spinbutton", { name: "Energy" })).toHaveValue("3");
    // Away and back: the same tab, and the steps to undo.
    await go("foes");
    await go("decks");
    await expect(main.getByRole("tab", { name: "Cards" })).toHaveAttribute("aria-selected", "true");
    await btn(m.editorUndo()).click();
    await btn(m.editorRedo()).click();
    // A link inside one editor has a way back too.
    await main.getByRole("tab", { name: "Decks" }).click();
    await main.getByRole("button", { name: /First deck/ }).click();
    await link("Meteor").click();
    await btn(m.editorBackTo({ editor: "First deck" })).click();
    await expect(main.getByRole("tab", { name: "Decks" })).toHaveAttribute("aria-selected", "true");
    await save();
    expect(read("cards", "cards.json").decks[0].cards).toEqual([1, 1, 2, 3]);

    // Races: no list of things at all, words to pick from, and the race's own events.
    await go("cup");
    await expect(main.getByRole("button", { name: m.editorOpenLink() })).toHaveCount(0);
    await main.getByRole("combobox", { name: "Tires" }).selectOption("rain");
    await btn(m.editorRowAdd({ name: "Events" })).click();
    await row("Events 2").getByRole("combobox").selectOption("Oil on the track");
    await shot(page, "race");
    await save();
    expect(read("race", "race.json").cup).toEqual({
      laps: 3,
      tire: "rain",
      events: [
        { type: "rain", lap: 2 },
        { type: "oil", lap: 1, slip: 5 },
      ],
    });
    expect(errors).toEqual([]);
  } finally {
    await launched.close();
  }
});
