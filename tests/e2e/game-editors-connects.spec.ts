import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { focusOn, pressKey } from "./windowKeys";

/**
 * How a game connects (docs/game-editors.md, "How it connects"), in games that
 * share nothing: one of loot, one of races, one with hundreds of things, and
 * one whose only editor stands alone. No game says anything about the picture.
 */
const at = (path: string) => ({ "@path": path });
const num = (key: string, label: string) => ({ key, label, kind: "number" });
const name = { key: "name", label: "Name" };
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
const editor = (title: string, data: object, ...components: object[]) => ({
  version: 1,
  title,
  data,
  components,
});
const all = (items: string, fields: object[], more = {}) => ({
  id: "root",
  component: "Collection",
  items: at(items),
  name: "name",
  fields,
  ...more,
});

/** What this game says of an item nothing leads to. */
const NEVER_FOUND = "Players can never find it.";

type Files = Record<string, unknown>;
const LOOT: Files = {
  "data/foes.json": [
    { id: "knight", name: "Ash Knight", health: 40, loot: [{ item: "fang" }, { item: "hood" }] },
    { id: "rat", name: "Cave Rat", health: 8, loot: [{ item: "knife" }, { item: "band" }] },
    {
      id: "king",
      name: "Cinder King",
      health: 200,
      loot: [{ item: "fang" }, { item: "coat" }, { item: "frost" }],
    },
  ],
  "data/items.json": [
    {
      id: "fang",
      name: "Cinder Fang",
      icon: "art/fang.png",
      stat: "damage",
      acts: ["bite", "fed"],
    },
    { id: "knife", name: "Rusty Knife", icon: "", stat: "damage", acts: [] },
    { id: "hood", name: "Ashwalker Hood", icon: "", stat: "hp", set: "ash", acts: [] },
    { id: "coat", name: "Ashwalker Coat", icon: "", stat: "hp", set: "ash", acts: [] },
    { id: "frost", name: "Frost Ring", icon: "", stat: "hp", acts: ["cold"] },
    { id: "band", name: "Tin Ring", icon: "", stat: "hp", acts: [] },
    { id: "crown", name: "Storm Crown", icon: "", stat: "luck", acts: [] },
  ],
  "data/sets.json": { ash: { name: "Ashwalker", bonus: "walk" } },
  "data/acts.json": [
    { id: "bite", name: "Ember Bite", power: 3 },
    { id: "fed", name: "Fed by Fire", power: 1 },
    { id: "cold", name: "Cold Answer", power: 2 },
    { id: "walk", name: "Walk in Ash", power: 5 },
  ],
  "data/stats.json": {
    damage: { name: "Damage", base: 4 },
    hp: { name: "HP", base: 100 },
    luck: { name: "Luck", base: 0 },
  },
  ".heygm/editors/acts.json": editor(
    "Effects",
    { acts: "data/acts.json" },
    all("/acts", [name, num("power", "Power")]),
  ),
  ".heygm/editors/foes.json": editor(
    "Enemies",
    { foes: "data/foes.json", items: "data/items.json" },
    all("/foes", [
      name,
      num("health", "Health"),
      list("loot", "Loot", pick("item", "Item", "/items")),
    ]),
  ),
  ".heygm/editors/items.json": editor(
    "Items",
    {
      items: "data/items.json",
      sets: "data/sets.json",
      acts: "data/acts.json",
      stats: "data/stats.json",
    },
    all(
      "/items",
      [
        name,
        pick("stat", "Stat", "/stats"),
        pick("set", "Set", "/sets", { optional: true }),
        list("acts", "Effects", pick("/", "Effect", "/acts")),
      ],
      { picture: "icon", unreached: NEVER_FOUND },
    ),
  ),
  ".heygm/editors/world.json": editor(
    "Sets and stats",
    { sets: "data/sets.json", stats: "data/stats.json", acts: "data/acts.json" },
    {
      id: "root",
      component: "Tabs",
      tabs: [
        { title: "Item sets", child: "sets" },
        { title: "Stats", child: "stats" },
      ],
    },
    { ...all("/sets", [name, pick("bonus", "Full set", "/acts")]), id: "sets" },
    { ...all("/stats", [name, num("base", "At the start")]), id: "stats", component: "Table" },
  ),
};
// A race has one cup, plain words to pick from, and cars and studio that lead to each other.
const RACE: Files = {
  "race.json": {
    laps: 3,
    cup: { track: "Harbor", tire: "rain" },
    tracks: [{ name: "Harbor" }, { name: "Dunes" }],
    tires: ["soft", "hard", "rain"],
    cars: [
      { id: 1, name: "Comet", driver: "ada", tire: "soft" },
      { id: 2, name: "Bolt", driver: "bo", tire: "hard" },
    ],
    studio: [
      { id: "ada", name: "Ada", rival: "bo" },
      { id: "bo", name: "Bo", rival: "ada", dream: 1 },
    ],
  },
  ".heygm/editors/season.json": editor(
    "Season",
    { race: "race.json" },
    {
      id: "root",
      component: "Tabs",
      tabs: [
        { title: "Laps", child: "laps" },
        { title: "The cup", child: "cup" },
        { title: "Garage", child: "garage" },
      ],
    },
    { id: "laps", component: "Stat", label: "Laps", value: at("/race/laps"), min: 1, max: 9 },
    {
      id: "cup",
      component: "Record",
      value: at("/race/cup"),
      fields: [pick("track", "Track", "/race/tracks"), pick("tire", "Tires", "/race/tires")],
    },
    { id: "garage", component: "Column", children: ["cars", "studio"] },
    {
      ...all("/race/cars", [
        name,
        pick("driver", "Driver", "/race/studio"),
        pick("tire", "Tires", "/race/tires"),
      ]),
      id: "cars",
    },
    {
      ...all("/race/studio", [
        name,
        pick("rival", "Rival", "/race/studio"),
        pick("dream", "Dream car", "/race/cars", { optional: true }),
      ]),
      id: "studio",
      component: "Table",
    },
  ),
};
const many = <One>(count: number, one: (n: number) => One) =>
  Array.from({ length: count }, (_, n) => one(n));
const FARM: Files = {
  "farm.json": {
    crops: many(160, (n) => ({ id: `c${n}`, name: `Crop ${n + 1}`, price: n })),
    dishes: many(70, (n) => ({
      id: `d${n}`,
      name: `Dish ${n + 1}`,
      needs: [`c${n}`, `c${(n * 7) % 160}`, "c0"],
    })),
    guests: many(40, (n) => ({ id: `g${n}`, name: `Guest ${n + 1}`, likes: `d${(n * 3) % 70}` })),
  },
  ".heygm/editors/crops.json": editor(
    "Crops",
    { farm: "farm.json" },
    all("/farm/crops", [name, num("price", "Price")]),
  ),
  ".heygm/editors/dishes.json": editor(
    "Dishes",
    { farm: "farm.json" },
    all("/farm/dishes", [name, list("needs", "Needs", pick("/", "Crop", "/farm/crops"))]),
  ),
  ".heygm/editors/guests.json": editor(
    "Guests",
    { farm: "farm.json" },
    all("/farm/guests", [name, pick("likes", "Likes", "/farm/dishes")]),
  ),
};
const ALONE: Files = {
  "waves.json": { waves: [3, 5, 9] },
  ".heygm/editors/waves.json": editor(
    "Waves",
    { game: "waves.json" },
    { id: "root", component: "Curve", points: at("/game/waves"), label: "Enemies" },
  ),
};
const PICTURE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGO4Y6SCFTEMLQkAeyhNQfaN5wQAAAAASUVORK5CYII=",
  "base64",
);

const shots = process.env.HEYGM_GAME_EDITORS_SHOTS;
const theme = process.env.HEYGM_GAME_EDITORS_THEME === "light" ? "light" : "dark";
const shot = async (page: Page, called: string) => {
  if (shots) await page.screenshot({ path: join(shots, `connects-${theme}-${called}.png`) });
};

test("a game's own editors draw how it connects", async () => {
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
    for (const [game, files] of Object.entries({
      Ember: LOOT,
      Race: RACE,
      Farm: FARM,
      Alone: ALONE,
    })) {
      const folder = await page.evaluate(async (called) => {
        await window.heygm.repos.setup({ kind: "init", name: called });
        return (await window.heygm.repos.list()).find((one) => one.name === called)?.path ?? "";
      }, game);
      folders[game] = folder;
      for (const [file, value] of Object.entries(files)) {
        const to = join(folder, file);
        mkdirSync(dirname(to), { recursive: true });
        // e2e-fixture: input -- a game a helper made, with its editors
        writeFileSync(to, `${JSON.stringify(value, null, 2)}\n`);
      }
    }
    mkdirSync(join(folders.Ember ?? "", "art"));
    // e2e-fixture: input -- the game's own picture of one item
    writeFileSync(join(folders.Ember ?? "", "art/fang.png"), PICTURE);
    await page.evaluate((look) => {
      document.documentElement.dataset.theme = look;
    }, theme);
    const main = page.locator("[data-editors-main]");
    const thing = (called: string) =>
      main.locator("button[data-thing]").filter({ has: page.getByText(called, { exact: true }) });
    const btn = (called: string) => main.getByRole("button", { name: called, exact: true });
    const title = (called: string) =>
      main.getByRole("heading", { name: called, exact: true, level: 2 });
    const says = (words: string) => expect(main.getByRole("status").first()).toHaveText(words);
    const near = () => main.locator("button[data-near] > span > span").allTextContents();
    const lit = main.locator("[data-connects-web] path[data-on]");
    const field = (called: string) => main.getByRole("combobox", { name: called });
    const connects = page.locator("[data-editors-connects]");
    const open = (game: string) =>
      page
        .locator("[data-editors-list] section")
        .filter({ has: page.getByRole("heading", { name: game, exact: true }) })
        .locator("[data-editors-connects]")
        .click();
    await page
      .locator("[data-topbar]")
      .getByRole("button", { name: m.editorsTitle() })
      .press("Enter");
    // The game with one editor alone has no picture; the others each have one.
    await expect(connects).toHaveCount(3);
    await expect(connects.filter({ hasText: m.connectsLook({ count: 1 }) })).toHaveCount(1);

    // Loot: nothing in its files says how it connects; its editors' own fields do.
    await open("Ember");
    await expect(title(m.connectsTitle())).toBeVisible();
    await says(m.connectsHint());
    await expect(main.locator("[data-connects-column]")).toHaveCount(4);
    for (const called of ["Enemies", "Items", "Item sets", "Stats", "Effects"])
      await expect(main.getByRole("heading", { name: called, exact: true })).toBeVisible();
    await expect(main.locator("[data-connects-web] path")).toHaveCount(20);
    await expect(main.locator("[data-connects-look]")).toContainText(NEVER_FOUND);
    await shot(page, "loot");
    await thing("Cinder Fang").click();
    await says(m.connectsTouches({ name: "Cinder Fang", count: 5 }));
    expect(await near()).toEqual([
      "Ash Knight",
      "Cinder King",
      "Damage",
      "Ember Bite",
      "Fed by Fire",
    ]);
    await expect(thing("Ash Knight")).toContainText("Loot");
    // A field's words stand beside a name only where the heading does not say them already.
    await expect(thing("Damage")).not.toContainText("Stat");
    await expect(lit).toHaveCount(5);
    await shot(page, "loot-pressed");
    // Pressed again, everything stands as before.
    await thing("Cinder Fang").click();
    await says(m.connectsHint());
    await expect(lit).toHaveCount(0);

    // What is broken opens where it is mended, and the picture knows before it is saved.
    await btn(`${m.editorOpenLink()}: Storm Crown`).click();
    await expect(title("Items")).toBeVisible();
    await expect(main.getByRole("textbox", { name: "Name" })).toHaveValue("Storm Crown");
    await btn(m.editorBackTo({ editor: m.connectsTitle() })).click();
    await says(m.connectsTouches({ name: "Storm Crown", count: 1 }));
    await thing("Cave Rat").click();
    await btn(m.connectsOpen({ name: "Cave Rat" })).click();
    await expect(title("Enemies")).toBeVisible();
    await btn(m.editorRowAdd({ name: "Loot" })).click();
    await main
      .getByRole("group", { name: "Loot 3", exact: true })
      .getByRole("combobox", { name: /Item/ })
      .selectOption("Storm Crown");
    await btn(m.editorBackTo({ editor: m.connectsTitle() })).click();
    await says(m.connectsTouches({ name: "Cave Rat", count: 3 }));
    await expect(main.locator("[data-connects-look]")).toHaveCount(0);
    await expect(main.getByText(m.connectsFine())).toBeVisible();
    await shot(page, "loot-mended");
    // Looking changed nothing in the game.
    expect(JSON.parse(readFileSync(join(folders.Ember ?? "", "data/foes.json"), "utf8"))).toEqual(
      LOOT["data/foes.json"],
    );
    // A set that goes leaves two items with a link to nothing, each named here.
    await thing("Ashwalker").click();
    await btn(m.connectsOpen({ name: "Ashwalker" })).click();
    await expect(title("Sets and stats")).toBeVisible();
    await btn(m.editorRemove()).click();
    await btn(m.editorBackTo({ editor: m.connectsTitle() })).click();
    await expect(
      main.getByText(m.editorLost({ name: "Ashwalker Hood", gone: "Ashwalker" })),
    ).toBeVisible();
    await expect(connects.first()).toContainText(m.connectsLook({ count: 2 }));
    await says(m.connectsHint());
    await shot(page, "loot-lost");
    // A thing in a table on another tab opens there too, and what was open is what the picture starts on.
    await thing("Luck").click();
    await btn(m.connectsOpen({ name: "Luck" })).click();
    await expect(main.getByRole("tab", { name: "Stats" })).toHaveAttribute("aria-selected", "true");
    await page.locator('[data-editors-item="acts"]').click();
    await main.getByRole("button", { name: /Cold Answer/ }).click();
    await open("Ember");
    await says(m.connectsTouches({ name: "Cold Answer", count: 1 }));

    // A race: one cup, words that no editor opens, and two lists that lead to each other. By the keyboard.
    await focusOn(connects.nth(1));
    await pressKey(connects.nth(1), "Enter");
    await expect(main.getByRole("heading", { name: "Tires", exact: true })).toBeVisible();
    await focusOn(thing("The cup"));
    await pressKey(thing("The cup"), "Enter");
    await says(m.connectsTouches({ name: "The cup", count: 2 }));
    expect((await near()).sort()).toEqual(["Harbor", "rain"]);
    await shot(page, "race");
    await focusOn(thing("rain"));
    await pressKey(thing("rain"), "Enter");
    await says(m.connectsTouches({ name: "rain", count: 1 }));
    await expect(btn(m.connectsOpen({ name: "rain" }))).toHaveCount(0);
    await pressKey(thing("rain"), "ArrowUp");
    await expect(thing("hard")).toBeFocused();
    await pressKey(thing("hard"), "Home");
    await pressKey(page.locator(":focus"), "ArrowLeft");
    await expect(thing("rain")).not.toBeFocused();
    // One stop for Tab, wherever the arrows went.
    await expect(main.locator('[data-connects-web] [tabindex="0"]')).toHaveCount(1);
    await thing("The cup").click();
    await btn(m.connectsOpen({ name: "The cup" })).click();
    await expect(main.getByRole("tab", { name: "The cup" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(field("Tires")).toContainText("rain");
    await btn(m.editorBackTo({ editor: m.connectsTitle() })).click();
    await thing("Ada").click();
    expect((await near()).sort()).toEqual(["Bo", "Comet"]);
    await shot(page, "race-circle");

    // Hundreds of things: eight of a list show, the ones that matter among them, and one is found by name.
    await open("Farm");
    await expect(main.locator("button[data-thing]:not([data-connects-more])")).toHaveCount(24);
    await shot(page, "farm");
    await main.getByRole("searchbox").fill("crop 100");
    await thing("Crop 100").click();
    await main.getByRole("searchbox").fill("");
    await expect(thing("Crop 100")).toHaveAttribute("aria-pressed", "true");
    await thing("Crop 1").click();
    await says(m.connectsTouches({ name: "Crop 1", count: 70 }));
    await expect(main.locator("button[data-near]")).toHaveCount(8);
    await shot(page, "farm-pressed");
    await btn(m.connectsMore({ count: "62" })).click();
    await expect(main.locator("button[data-near]")).toHaveCount(70);
    await btn(m.connectsFewer()).click();
    await expect(main.locator("button[data-near]")).toHaveCount(8);
    // The smallest window: the picture scrolls sideways inside its own frame, never the page.
    await page.setViewportSize({ width: 820, height: 640 });
    await open("Ember");
    await thing("Cinder Fang").click();
    await shot(page, "small");
    expect(await main.evaluate((one) => one.scrollWidth - one.clientWidth)).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
  } finally {
    await launched.close();
  }
});
