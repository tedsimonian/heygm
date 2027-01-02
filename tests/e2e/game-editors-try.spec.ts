import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { TRY_WRONG } from "../../src/shared/editors/editor";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { focusOn, pressKey } from "./windowKeys";

/**
 * Trying a change before it is saved (docs/game-editors.md, "Trying a
 * change"), in three games that share nothing: what drops, what a card does,
 * and how long a lap takes. Each test runs that game's own rule.
 */
const at = (path: string) => ({ "@path": path });
const num = (key: string, label: string) => ({ key, label, kind: "number", min: 0 });
const beside = (first: object, tried: object, component = "Row") => [
  { id: "root", component, children: ["numbers", "test"] },
  { ...first, id: "numbers" },
  { ...tried, id: "test", component: "Try" },
];
const editor = (title: string, data: object, components: object[]) =>
  JSON.stringify({ version: 1, title, data, components }, null, 2);

/** What this file's own rules say. */
const SAID = {
  strike: "5 damage in all.",
  ember: "12 damage in all.",
  lap: "45.6 seconds.",
  alone: "Reached: nothing",
  wheels: "this car has no wheels",
};

const GAMES: Record<string, Record<string, string>> = {
  loot: {
    "data/loot.json": JSON.stringify(
      [
        { id: "fang", name: "Cinder Fang", weight: 5 },
        { id: "bow", name: "Gale Bow", weight: 15 },
        { id: "none", name: "Nothing", weight: 80 },
      ],
      null,
      2,
    ),
    "src/loot.ts": `export type Drop = { id: string; name: string; weight: number };
export function rollLoot(table: Drop[]): Drop {
  let at = Math.random() * table.reduce((sum, one) => sum + one.weight, 0);
  return table.find((one) => (at -= one.weight) < 0) ?? table[0]!;
}`,
    ".heygm/editors/loot.json": editor("Loot", { loot: "data/loot.json" }, [
      ...beside(
        { component: "Table", items: at("/loot"), name: "name", fields: [num("weight", "Weight")] },
        {
          run: "loot.js",
          button: "Defeat Ash Knight",
          label: "Cinder Fang, from 100 knights",
          unit: "times",
          max: 100,
        },
      ),
    ]),
    ".heygm/editors/loot.js": `import { rollLoot } from "../../src/loot.js";
export const once = ({ loot }) => ({ says: rollLoot(loot).name + " dropped!", more: "Good luck." });
export const many = ({ loot }) => {
  let hits = 0;
  for (let n = 0; n < 10000; n++) if (rollLoot(loot).id === "fang") hits++;
  return hits / 100;
};`,
  },
  cards: {
    "cards.json": JSON.stringify(
      {
        cards: [
          { id: "ember", name: "Ember", damage: 6, burn: 3 },
          { id: "strike", name: "Strike", damage: 5, burn: 0 },
        ],
      },
      null,
      2,
    ),
    "rules.js": `import game from "./cards.json";
export const total = (id) => {
  const { damage, burn } = game.cards.find((one) => one.id === id);
  return damage + (burn * (burn + 1)) / 2;
};`,
    ".heygm/editors/cards.json": editor("Cards", { game: "cards.json" }, [
      ...beside(
        {
          component: "Collection",
          items: at("/game/cards"),
          name: "name",
          fields: [{ key: "name", label: "Name" }, num("damage", "Damage"), num("burn", "Burn")],
        },
        {
          run: "cards.js",
          button: "Play the card",
          label: "Cards to beat Stone Guard, 40 health",
          pick: at("/game/cards"),
        },
      ),
    ]),
    ".heygm/editors/sheet.json": editor("All cards", { game: "cards.json" }, [
      ...beside(
        {
          component: "Table",
          items: at("/game/cards"),
          name: "name",
          fields: [num("damage", "Damage")],
        },
        { run: "cards.js", button: "Play the card", label: "Cards", pick: at("/game/cards") },
      ),
    ]),
    // The rule reads the game's data by itself, and gets the numbers on the screen.
    ".heygm/editors/cards.js": `import { total } from "../../rules.js";
export const once = (_, card) => total(card) + " damage in all.";
export const many = (_, card) => Math.ceil(40 / total(card));`,
  },
  race: {
    "car.json": JSON.stringify({ speed: 80, grip: 60 }, null, 2),
    ".heygm/editors/car.json": editor("Car", { car: "car.json" }, [
      ...beside(
        {
          component: "Record",
          value: at("/car"),
          fields: [num("speed", "Top speed"), num("grip", "Grip")],
        },
        { run: "car.js", button: "Drive one lap", label: "Time for one lap", unit: "s" },
        // Under the numbers, with the whole width to itself.
        "Column",
      ),
    ]),
    // Copied from car.gd. At 13 it never ends, at 666 it throws, and it may reach nothing.
    ".heygm/editors/car.js": `const lap = ({ speed, grip }) => {
  while (speed === 13);
  if (speed === 666) throw new Error("${SAID.wheels}");
  return 60 - speed * 0.12 - grip * 0.08 + Math.max(0, speed - grip * 1.4) * 0.3;
};
export const once = ({ car }) => {
  let reached = [];
  try { parent.document; reached.push("the app"); } catch {}
  try { localStorage.length; reached.push("storage"); } catch {}
  fetch("https://example.com").then(() => parent.postMessage({ reached: true }, "*"), () => {});
  return { says: lap(car).toFixed(1) + " seconds.", more: "Reached: " + (reached.join() || "nothing") };
};
export const many = ({ car }) => lap(car);`,
  },
};

/** A game that opens by a double-click: a page may load a script from the disk, but read no JSON. */
const FROG = `// How fast each row of logs moves.
globalThis.LOGS = [
  { "id": "near", "name": "Near row", "speed": 60 },
  { "id": "far", "name": "Far row", "speed": 0 }
];
`;
GAMES.frog = {
  "logs.data.js": FROG,
  "rules.js": `const crossing = () => LOGS.reduce((sum, one) => sum + 480 / one.speed, 0);
globalThis.crossing = crossing;`,
  ".heygm/editors/logs.json": editor("Logs", { logs: "logs.data.js" }, [
    ...beside(
      { component: "Table", items: at("/logs"), name: "name", fields: [num("speed", "Speed")] },
      { run: "logs.js", button: "Ride the logs", label: "Time for one ride", unit: "s" },
    ),
  ]),
  ".heygm/editors/logs.js": `import "../../rules.js";
export const once = () => globalThis.crossing() + " seconds.";
export const many = () => globalThis.crossing();`,
};

const shots = process.env.HEYGM_GAME_EDITORS_SHOTS;
const theme = process.env.HEYGM_GAME_EDITORS_THEME === "light" ? "light" : "dark";
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `try-${theme}-${name}.png`) });
};

test("a change is tried with the game's own rule before it is saved", async () => {
  test.setTimeout(120_000);
  const launched = await launchApp({ withMockProvider: true });
  const errors: string[] = [];
  try {
    const { page } = launched;
    page.setDefaultTimeout(5000);
    page.on("pageerror", (error) => errors.push(error.message));
    await page.emulateMedia({ colorScheme: theme });
    const folders: Record<string, string> = {};
    for (const [name, files] of Object.entries(GAMES)) {
      folders[name] = await page.evaluate(async (called) => {
        await window.heygm.repos.setup({ kind: "init", name: called });
        return (await window.heygm.repos.list()).find((one) => one.name === called)?.path ?? "";
      }, name);
      for (const [file, text] of Object.entries(files)) {
        const to = join(folders[name] ?? "", file);
        mkdirSync(dirname(to), { recursive: true });
        // e2e-fixture: input -- a game a helper made, with its editors
        writeFileSync(to, text);
      }
    }
    await page.evaluate((look) => {
      document.documentElement.dataset.theme = look;
      addEventListener("message", ({ data }) => {
        if (data?.reached) document.documentElement.dataset.reached = "";
      });
    }, theme);
    const main = page.locator("[data-editors-main]");
    const box = main.getByRole("region", { name: m.editorTry(), exact: true });
    const said = box.getByRole("status");
    const btn = (name: string) => main.getByRole("button", { name, exact: true });
    const before = box.locator('[data-try-bar="before"]');
    const now = box.locator('[data-try-bar="now"]');
    const field = (name: string | RegExp) => main.getByRole("spinbutton", { name });
    const go = (id: string) => page.locator(`[data-editors-item="${id}"]`).click();
    await page
      .locator("[data-topbar]")
      .getByRole("button", { name: m.editorsTitle() })
      .press("Enter");

    // Loot: one bar while nothing is changed, two once it is, and the button by the keyboard.
    await go("loot");
    await expect(before).toContainText(m.editorTryGame());
    await expect(before.locator("b")).toHaveText(/^(4|5)(\.\d)? times$/);
    await expect(now).toHaveCount(0);
    await focusOn(btn("Defeat Ash Knight"));
    await pressKey(btn("Defeat Ash Knight"), "Enter");
    await expect(said).toContainText("dropped!");
    await expect(said).toContainText("Good luck.");
    await shot(page, "loot");
    await field(/Cinder Fang/).fill("405");
    await expect(now.locator("b")).toHaveText(/^8\d(\.\d)? times$/);
    await expect(before.locator("b")).toHaveText(/^(4|5)(\.\d)? times$/);
    // What the old numbers gave is gone with them.
    await expect(said).toHaveText(m.editorTryHint());
    await btn("Defeat Ash Knight").click();
    await expect(said).toContainText("dropped!");
    await shot(page, "loot-changed");
    // Trying wrote nothing.
    const kept = readFileSync(join(folders.loot ?? "", "data/loot.json"), "utf8");
    expect(kept).toBe(GAMES.loot?.["data/loot.json"]);
    await page.locator("[data-editors-save]").click();
    await expect(now).toHaveCount(0);
    await expect(before.locator("b")).toHaveText(/^8\d(\.\d)? times$/);

    // Cards: the test stands under the fields of the card that is open, and tries that one.
    await go("cards");
    await expect(box).toHaveCount(1);
    await expect(before.locator("b")).toHaveText("4");
    await main.getByRole("button", { name: /Strike/ }).click();
    await expect(before.locator("b")).toHaveText("8");
    await btn("Play the card").click();
    await expect(said).toHaveText(SAID.strike);
    await field("Damage").fill("20");
    await expect(before.locator("b")).toHaveText("8");
    await expect(now.locator("b")).toHaveText("2");
    await shot(page, "cards");
    // Beside a long page the test stays in sight.
    await btn(m.editorPropertyAdd()).last().scrollIntoViewIfNeeded();
    await main.evaluate((page) => page.scrollTo(0, page.scrollHeight));
    await expect(btn("Play the card")).toBeInViewport();
    await shot(page, "cards-down");
    await main.getByRole("button", { name: /Ember/ }).click();
    await expect(now.locator("b")).toHaveText("4");
    await btn("Play the card").click();
    await expect(said).toHaveText(SAID.ember);
    // A new card is not in the game yet, so there is nothing to compare it with.
    await btn(m.editorAdd()).click();
    await field("Damage").fill("10");
    await field("Burn").fill("0");
    await expect(now.locator("b")).toHaveText("4");
    await expect(before).toHaveCount(0);
    await field("Damage").fill("0");
    await expect(now.locator("b")).toHaveText(m.editorTryNever());

    // A test beside a sheet asks which one.
    await go("sheet");
    const which = box.getByRole("combobox", { name: m.editorTryWhich() });
    await expect(which).toHaveValue("0");
    await btn("Play the card").click();
    await expect(said).toHaveText(SAID.ember);
    await which.selectOption("Strike");
    await btn("Play the card").click();
    await expect(said).toHaveText(SAID.strike);

    // Racing: a rule copied by hand says so, and a test reaches nothing outside its box.
    await go("car");
    await expect(box).toContainText(m.editorTryCopy());
    await btn("Drive one lap").click();
    await expect(said).toContainText(SAID.lap);
    await expect(said).toContainText(SAID.alone);
    await shot(page, "race");
    // One that throws or never ends says so here, and the next number works again.
    await field("Top speed").fill("666");
    await expect(box).toContainText(m.editorTryWrong());
    await box.getByRole("button", { name: m.editorProblemWhy() }).click();
    await expect(box).toContainText(SAID.wheels);
    await shot(page, "race-wrong");
    await field("Top speed").fill("13");
    await expect(box).toContainText(TRY_WRONG.slow, { timeout: 15_000 });
    await expect(page.locator("[data-editors-trouble]")).toHaveCount(0);
    await field("Top speed").fill("100");
    await expect(now.locator("b")).toHaveText("48 s", { timeout: 15_000 });
    await expect(box).not.toContainText(m.editorTryWrong());
    await page.setViewportSize({ width: 900, height: 620 }).catch(() => {});
    await shot(page, "race-small");
    expect(await page.evaluate(() => "reached" in document.documentElement.dataset)).toBe(false);

    // A game opened from the disk: its numbers are in a script, and stay one.
    await go("logs");
    await expect(before.locator("b")).toHaveText(m.editorTryNever());
    await field(/Far row/).fill("90");
    // Long enough for a step of its own, and still the one change.
    await page.waitForTimeout(1100);
    await field(/Far row/).fill("120");
    await expect(page.locator("[data-editors-save]")).toHaveText(m.editorSaveCount({ count: 1 }));
    await expect(now.locator("b")).toHaveText("12 s");
    await shot(page, "frog");
    await page.locator("[data-editors-save]").click();
    await expect(before.locator("b")).toHaveText("12 s");
    const script = readFileSync(join(folders.frog ?? "", "logs.data.js"), "utf8");
    expect(script).toBe(FROG.replace('"speed": 0', '"speed": 120'));

    // A test whose file is broken for the game's own numbers is the helper's to mend.
    // e2e-fixture: input -- the helper's own mistake
    writeFileSync(join(folders.loot ?? "", ".heygm/editors/loot.js"), `import "lodash";`);
    await go("loot");
    const trouble = page.locator("[data-editors-trouble]");
    await expect(trouble).toContainText(m.editorProblem());
    await trouble.getByRole("button", { name: m.editorProblemWhy() }).click();
    await expect(trouble).toContainText("imports lodash");
    await expect(btn("Defeat Ash Knight")).toBeDisabled();
    await shot(page, "broken");
    expect(errors).toEqual([]);
  } finally {
    await launched.close();
  }
});
