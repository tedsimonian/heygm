import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { gameEditors } from "./scenarios/gameEditors";
import { focusOn, pressKey, pressWindowKey } from "./windowKeys";

/**
 * A game's own systems on their editors (docs/game-editors.md): the person opens
 * an editor, changes a power and a passive tree by mouse and keyboard, and the
 * game's own files hold the change; the crewmate at work hears it.
 */
const shots = process.env.HEYGM_GAME_EDITORS_SHOTS;
const picture = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: join(shots, `${name}.png`) });
};
const at = (path: string) => ({ "@path": path });
const number = (key: string, label: string) => ({ key, label, kind: "number" });

const FILES = {
  "data/powers.json": [
    { id: "fire", name: "Fire Ball", rarity: "rare", damage: 10, wait: 4 },
    { id: "ice", name: "Ice Wall", rarity: "common", damage: 0, wait: 8 },
  ],
  "data/tree.json": [
    { id: "begin", name: "Begin", start: true, cost: 0, life: 0, x: 0, y: 0, links: ["heart"] },
    { id: "heart", name: "Heart", cost: 1, life: 10, x: 100, y: 0, links: ["oak"] },
    { id: "oak", name: "Oak Skin", cost: 2, life: 25, x: 200, y: 60, links: [] },
  ],
  "data/rules.json": { hero: "Moth", hard: false, luck: 2, mood: "calm" },
  // Google's parts from its A2UI library, with one of ours among them.
  ".heygm/editors/rules.json": {
    version: 1,
    title: "Rules",
    data: { rules: "data/rules.json" },
    components: [
      {
        id: "root",
        component: "Tabs",
        tabs: ["Hero", "World"].map((title) => ({ title, child: title })),
      },
      { id: "Hero", component: "Card", child: "hero" },
      { id: "hero", component: "Column", children: ["head", "name", "line", "row"] },
      { id: "head", component: "Text", text: "### Who you play" },
      { id: "name", component: "TextField", label: "Hero", value: at("/rules/hero") },
      { id: "line", component: "Divider" },
      { id: "row", component: "Row", children: ["hard", "luck"] },
      { id: "hard", component: "CheckBox", label: "Hard mode", value: at("/rules/hard") },
      { id: "luck", component: "Stat", label: "Luck", value: at("/rules/luck"), min: 0, max: 10 },
      {
        id: "World",
        component: "ChoicePicker",
        label: "Mood",
        value: at("/rules/mood"),
        options: ["calm", "wild"].map((value) => ({ value, label: `Very ${value}` })),
      },
    ],
  },
  "data/cave.json": { rows: ["#.#", "###"] },
  ".heygm/editors/cave.json": {
    version: 1,
    title: "First cave",
    data: { cave: "data/cave.json" },
    components: [
      {
        id: "root",
        component: "MapGrid",
        rows: at("/cave/rows"),
        tiles: [
          { value: ".", label: "Floor" },
          { value: "#", label: "Wall" },
        ],
      },
    ],
  },
  ".heygm/editors/powers.json": {
    version: 1,
    title: "Powers",
    data: { powers: "data/powers.json" },
    components: [
      {
        id: "root",
        component: "Collection",
        items: at("/powers"),
        name: "name",
        group: "rarity",
        fields: [
          { key: "name", label: "Name" },
          number("damage", "Damage"),
          number("wait", "Cooldown"),
        ],
      },
    ],
  },
  ".heygm/editors/tree.json": {
    version: 1,
    title: "Passive tree",
    data: { tree: "data/tree.json" },
    components: [
      {
        id: "root",
        component: "SkillTree",
        nodes: at("/tree"),
        name: "name",
        fields: [{ key: "name", label: "Name" }, number("cost", "Cost"), number("life", "Life")],
        cost: "cost",
        start: "start",
        totals: [{ key: "life", label: "Life" }],
      },
    ],
  },
};

test("a change on an editor is a change in the game, and the crewmate at work hears it", async () => {
  test.setTimeout(150_000);
  const launched = await launchApp({ withMockProvider: true, scenarios: [gameEditors] });
  try {
    const { page } = launched;
    const folder = join(launched.userDataDir, "fleet", "moth-post");
    const git = (...args: string[]) => execFileSync("git", ["-C", folder, ...args]).toString();
    const read = (file: string) => JSON.parse(readFileSync(join(folder, file), "utf8"));
    const editorsButton = page
      .locator("[data-topbar]")
      .getByRole("button", { name: m.editorsTitle() });

    await test.step("with no editor, the screen says what one is", async () => {
      await editorsButton.click();
      await expect(page.getByRole("heading", { name: m.editorsEmptyTitle() })).toBeVisible();
      await picture(page, "1-empty");
      await page.keyboard.press("Escape");
    });

    await page.evaluate(async () => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "moth-post" });
      await window.heygm.game.start(repo.id, { name: "Moth Post", way: "idea" });
    });
    for (const [file, content] of Object.entries(FILES)) {
      mkdirSync(dirname(join(folder, file)), { recursive: true });
      // e2e-fixture: input -- the game a helper made, with its editors
      writeFileSync(join(folder, file), `${JSON.stringify(content, null, 2)}\n`);
    }
    git("add", ".");
    git("-c", "user.name=T", "-c", "user.email=t@example.invalid", "commit", "-qm", "game");

    await test.step("a crewmate starts to work on the game", async () => {
      await page.evaluate(async () => {
        const repo = (await window.heygm.repos.list()).find(({ name }) => name === "moth-post");
        await window.heygm.game.firstVersion(repo?.id ?? "");
      });
      await expect
        .poll(() =>
          (launched.mockProvider?.requestBodies() ?? []).some((b) => b.includes("Moth Post")),
        )
        .toBe(true);
      // Only one whose working copy touched the powers is told of a change to them.
      await expect
        .poll(
          () =>
            [...git("worktree", "list", "--porcelain").matchAll(/^worktree (.+)$/gm)].some(
              ([, copy]) =>
                readFileSync(join(copy ?? "", "data/powers.json"), "utf8").endsWith("\n\n"),
            ),
          { timeout: 20_000 },
        )
        .toBe(true);
    });

    const saveButton = page.locator("[data-editors-save]");
    const save = async (count?: number) => {
      if (count) await expect(saveButton).toHaveText(m.editorSaveCount({ count }));
      const saved = Number(/\d+/.exec(await saveButton.innerText())?.[0]);
      await saveButton.click();
      await expect(page.getByText(m.editorSaved({ count: saved }))).toBeVisible();
      await expect(saveButton).toBeDisabled();
    };

    await test.step("change a power's damage, which waits for Save", async () => {
      await editorsButton.click();
      // Every editor of the game, each with a small picture of itself.
      await expect(page.locator("[data-editors-card]")).toHaveCount(4);
      await picture(page, "1b-all");
      await page.locator('[data-editors-card="powers"]').click();
      await page.getByRole("button", { name: /Fire Ball/ }).click();
      await picture(page, "2-powers");
      await page.getByRole("spinbutton", { name: "Damage" }).fill("14");
      await expect(page.getByText(m.editorNotInGame({ count: 1 }))).toBeVisible();
      await expect(page.locator("[data-editors-unsaved]")).toHaveText(
        m.editorUnsaved({ count: 1 }),
      );
      expect(read("data/powers.json")[0].damage).toBe(10);
      await save(1);
      await expect(page.locator("[data-editors-unsaved]")).toBeHidden();
      await expect(page.getByText(m.editorSame())).toBeVisible();
      expect(read("data/powers.json")[0]).toEqual({
        id: "fire",
        name: "Fire Ball",
        rarity: "rare",
        damage: 14,
        wait: 4,
      });
    });

    await test.step("undo and redo it", async () => {
      await page.getByRole("button", { name: m.editorUndo(), exact: true }).click();
      await expect(page.getByRole("spinbutton", { name: "Damage" })).toHaveValue("10");
      await page.getByRole("button", { name: m.editorRedo(), exact: true }).click();
      await expect(page.getByRole("spinbutton", { name: "Damage" })).toHaveValue("14");
      await expect(page.getByText(m.editorSame())).toBeVisible();
    });

    await test.step("add a property to every power, and switch it off for one", async () => {
      await page.getByRole("button", { name: m.editorPropertyAdd(), exact: true }).click();
      const sheet = page.getByRole("dialog", { name: m.editorPropertyAdd() });
      await sheet.getByLabel(m.editorPropertyName()).fill("Area of effect");
      await sheet.getByLabel(m.editorPropertyUnit()).fill("m");
      await sheet.getByLabel(m.editorPropertyForAll()).check();
      await picture(page, "2b-property");
      await sheet.getByRole("button", { name: m.editorPropertyAdd(), exact: true }).click();
      await expect(sheet).toBeHidden();
      await page.getByRole("spinbutton", { name: "Area of effect (m)" }).fill("5");
      await page.getByRole("button", { name: /Ice Wall/ }).click();
      await page
        .getByRole("switch", { name: m.editorPropertyUses({ name: "Area of effect" }) })
        .click();
      await picture(page, "2c-property-off");
      await pressWindowKey(launched.app, "s", ["meta"]);
      await expect(page.getByText(m.editorSame())).toBeVisible();
      await expect.poll(() => read("data/powers.json")[0].areaOfEffect).toBe(5);
      expect(read("data/powers.json")[1]).not.toHaveProperty("areaOfEffect");
      expect(read(".heygm/editors/powers.json").components[0].fields.at(-1)).toEqual({
        key: "areaOfEffect",
        label: "Area of effect",
        kind: "number",
        unit: "m",
        optional: true,
      });
    });

    await test.step("Google's parts change the game too, and keep each value its kind", async () => {
      await page.locator('[data-editors-item="rules"]').click();
      await expect(page.getByRole("heading", { name: "Who you play" })).toBeVisible();
      await page.getByLabel("Hero", { exact: true }).last().fill("Luna");
      await page.getByLabel("Hard mode").check();
      await page.getByRole("slider", { name: "Luck" }).fill("7");
      await picture(page, "5-google");
      await page.getByRole("tab", { name: "World" }).click();
      await page.getByRole("button", { name: "Very wild" }).click();
      await picture(page, "6-google-choice");
      await save();
      expect(read("data/rules.json")).toEqual({ hero: "Luna", hard: true, luck: 7, mood: "wild" });
      // The part shows what an undo left, and its tab stays open.
      await page.getByRole("button", { name: m.editorUndo(), exact: true }).click();
      await expect(page.getByRole("button", { name: "Very calm" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await save();
      expect(read("data/rules.json").mood).toBe("calm");
    });

    await test.step("add and remove an exact column and row of the map", async () => {
      await page.locator('[data-editors-item="cave"]').click();
      const map = page.getByRole("application");
      const box = await map.boundingBox();
      if (!box) throw new Error("the map is not drawn");
      // Over the second of three columns and the first of two rows.
      const tile = [box.x + box.width / 2, box.y + box.height / 4] as const;
      await page.mouse.move(...tile);
      await picture(page, "7-map");
      await page.getByRole("button", { name: m.editorMapColumnLeft() }).click();
      await page.mouse.click(box.x + 10, box.y + box.height * 0.75, { button: "right" });
      await picture(page, "8-map-menu");
      await page.getByRole("menuitem", { name: m.editorMapRowRemove() }).click();
      await save();
      expect(read("data/cave.json")).toEqual({ rows: ["#..#"] });
    });

    await test.step("move and join points of the tree, by mouse and by keyboard", async () => {
      await page.locator('[data-editors-item="tree"]').click();
      const point = (id: string) => page.locator(`[data-point="${id}"]`);
      await expect(point("oak")).toBeVisible();
      await picture(page, "3-tree");
      const box = await point("oak").locator("[data-face]").boundingBox();
      if (!box) throw new Error("the point is not drawn");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 + 60, { steps: 4 });
      await page.mouse.up();
      // The game's own numbers follow the hand: to the left, and down.
      await expect
        .poll(async () => {
          const now = await point("oak").locator("[data-face]").boundingBox();
          return now !== null && now.x < box.x;
        })
        .toBe(true);
      // A dot on its edge, dragged to another point, joins the two.
      const dot = await point("oak").locator("[data-dot]").nth(1).boundingBox();
      const begin = await point("begin").locator("[data-face]").boundingBox();
      if (!dot || !begin) throw new Error("the dots are not drawn");
      await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
      await page.mouse.down();
      await page.mouse.move(begin.x + begin.width / 2, begin.y + begin.height / 2, { steps: 6 });
      await picture(page, "3b-join");
      await page.mouse.up();
      await focusOn(point("heart"));
      await pressKey(point("heart"), "Alt+ArrowUp");
      await save();
      const [, heart, oak] = read("data/tree.json");
      // The game's own numbers follow the hand: to the left, and down.
      expect(oak.x < 200 && oak.y > 60).toBe(true);
      expect(oak.links).toEqual(["begin"]);
      expect(heart.y < 0).toBe(true);
    });

    await test.step("join by keyboard, and remove a line by its ×", async () => {
      const point = (id: string) => page.locator(`[data-point="${id}"]`);
      await focusOn(point("heart"));
      await page.mouse.move(5, 5);
      const line = page.locator('[data-line="heart oak"]');
      await line.locator("[data-line-reach]").hover({ force: true });
      await picture(page, "3c-line");
      await line.locator("[data-line-remove]").click();
      await expect(line).toHaveCount(0);
      await save();
      expect(read("data/tree.json")[1].links).toEqual([]);
      await focusOn(point("heart"));
      await pressKey(point("heart"), "j");
      await focusOn(point("oak"));
      await pressKey(point("oak"), "Enter");
      await expect(line).toHaveCount(1);
      await save();
      expect(read("data/tree.json")[1].links).toEqual(["oak"]);
    });

    await test.step("try a build, which changes nothing", async () => {
      const kept = readFileSync(join(folder, "data/tree.json"), "utf8");
      await page.getByText(m.editorTreeTry(), { exact: true }).click();
      await page.locator('[data-point="oak"]').click();
      await expect(page.getByText(m.editorTreePoints({ count: "2" }))).toBeVisible();
      await picture(page, "4-build");
      expect(readFileSync(join(folder, "data/tree.json"), "utf8")).toBe(kept);
    });

    await test.step("the crewmate hears it, and the game's history keeps it", async () => {
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-editors-screen]")).toBeHidden();
      await expect
        .poll(() => git("log", "--format=%s", "-9"))
        .toContain("Passive tree on its editor");
      expect(git("log", "--format=%s", "-9")).toContain("change Powers on its editor");
      await expect
        .poll(
          () =>
            (launched.mockProvider?.requestBodies() ?? []).filter((body) =>
              /its editor \\+"Powers\\+".*Fire Ball.*14/s.test(body),
            ).length,
          { timeout: 40_000 },
        )
        .toBeGreaterThan(0);
    });
  } finally {
    await launched.close();
  }
});
