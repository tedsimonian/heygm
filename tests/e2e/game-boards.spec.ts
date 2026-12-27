import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { gameBoards } from "./scenarios/gameBoards";
import { focusOn, pressKey } from "./windowKeys";

/**
 * A game's own systems on their boards (docs/game-boards.md): the person opens
 * a board, changes a power and a passive tree by mouse and keyboard, and the
 * game's own files hold the change; the crewmate at work hears it.
 */
const shots = process.env.HEYGM_GAME_BOARDS_SHOTS;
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
  ".heygm/boards/rules.json": {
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
  ".heygm/boards/powers.json": {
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
          number("wait", "Wait"),
        ],
      },
    ],
  },
  ".heygm/boards/tree.json": {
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

test("a change on a board is a change in the game, and the crewmate at work hears it", async () => {
  test.setTimeout(150_000);
  const launched = await launchApp({ withMockProvider: true, scenarios: [gameBoards] });
  try {
    const { page } = launched;
    const folder = join(launched.userDataDir, "fleet", "moth-post");
    const git = (...args: string[]) => execFileSync("git", ["-C", folder, ...args]).toString();
    const read = (file: string) => JSON.parse(readFileSync(join(folder, file), "utf8"));
    const boardsButton = page
      .locator("[data-topbar]")
      .getByRole("button", { name: m.boardsTitle() });

    await test.step("with no board, the screen says what one is", async () => {
      await boardsButton.click();
      await expect(page.getByRole("heading", { name: m.boardsEmptyTitle() })).toBeVisible();
      await picture(page, "1-empty");
      await page.keyboard.press("Escape");
    });

    await page.evaluate(async () => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "moth-post" });
      await window.heygm.game.start(repo.id, { name: "Moth Post", way: "idea" });
    });
    for (const [file, content] of Object.entries(FILES)) {
      mkdirSync(dirname(join(folder, file)), { recursive: true });
      // e2e-fixture: input -- the game a helper made, with its boards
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
    });

    await test.step("change a power's damage", async () => {
      await boardsButton.click();
      await page.locator('[data-boards-item="powers"]').click();
      await page.getByRole("button", { name: /Fire Ball/ }).click();
      await picture(page, "2-powers");
      await page.getByLabel("Damage").fill("14");
      await expect(page.getByText(m.boardSaved())).toBeVisible();
      expect(read("data/powers.json")[0]).toEqual({
        id: "fire",
        name: "Fire Ball",
        rarity: "rare",
        damage: 14,
        wait: 4,
      });
    });

    await test.step("undo and redo it", async () => {
      await page.getByRole("button", { name: m.boardUndo(), exact: true }).click();
      await expect.poll(() => read("data/powers.json")[0].damage).toBe(10);
      await page.getByRole("button", { name: m.boardRedo(), exact: true }).click();
      await expect.poll(() => read("data/powers.json")[0].damage).toBe(14);
    });

    await test.step("Google's parts change the game too, and keep each value its kind", async () => {
      await page.locator('[data-boards-item="rules"]').click();
      await expect(page.getByRole("heading", { name: "Who you play" })).toBeVisible();
      await page.getByLabel("Hero", { exact: true }).last().fill("Luna");
      await page.getByLabel("Hard mode").check();
      await page.getByRole("slider", { name: "Luck" }).fill("7");
      await picture(page, "5-google");
      await page.getByRole("tab", { name: "World" }).click();
      await page.getByRole("button", { name: "Very wild" }).click();
      await picture(page, "6-google-choice");
      await expect
        .poll(() => read("data/rules.json"))
        .toEqual({ hero: "Luna", hard: true, luck: 7, mood: "wild" });
      // What the game holds after an undo is what the part shows, and its tab stays open.
      await page.getByRole("button", { name: m.boardUndo(), exact: true }).click();
      await expect.poll(() => read("data/rules.json").mood).toBe("calm");
      await expect(page.getByRole("button", { name: "Very calm" })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    });

    await test.step("move and join points of the tree, by mouse and by keyboard", async () => {
      await page.locator('[data-boards-item="tree"]').click();
      const point = (id: string) => page.locator(`[data-point="${id}"]`);
      await expect(point("oak")).toBeVisible();
      await picture(page, "3-tree");
      const box = await point("oak").locator("circle").boundingBox();
      if (!box) throw new Error("the point is not drawn");
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2 + 60, { steps: 4 });
      await page.mouse.up();
      // The game's own numbers follow the hand: to the left, and down.
      await expect
        .poll(() => {
          const [, , { x, y }] = read("data/tree.json");
          return x < 200 && y > 60;
        })
        .toBe(true);
      await page.getByRole("button", { name: m.boardTreeJoin() }).click();
      await point("begin").click();
      await expect.poll(() => read("data/tree.json")[2].links).toEqual(["begin"]);
      await focusOn(point("heart"));
      const before = read("data/tree.json")[1].y;
      await pressKey(point("heart"), "Alt+ArrowUp");
      await expect.poll(() => read("data/tree.json")[1].y).toBeLessThan(before);
    });

    await test.step("try a build, which changes nothing", async () => {
      const kept = readFileSync(join(folder, "data/tree.json"), "utf8");
      await page.getByText(m.boardTreeTry(), { exact: true }).click();
      await page.locator('[data-point="oak"]').click();
      await expect(page.getByText(m.boardTreePoints({ count: "2" }))).toBeVisible();
      await picture(page, "4-build");
      expect(readFileSync(join(folder, "data/tree.json"), "utf8")).toBe(kept);
    });

    await test.step("the crewmate hears it, and the game's history keeps it", async () => {
      await page.keyboard.press("Escape");
      await expect(page.locator("[data-boards-screen]")).toBeHidden();
      await expect
        .poll(() => git("log", "--format=%s", "-3"))
        .toContain("Passive tree on its board");
      expect(git("log", "--format=%s", "-3")).toContain("change Powers on its board");
      await expect
        .poll(
          () =>
            (launched.mockProvider?.requestBodies() ?? []).filter((body) =>
              /its board \\+"Powers\\+".*Fire Ball.*14/s.test(body),
            ).length,
          { timeout: 40_000 },
        )
        .toBeGreaterThan(0);
    });
  } finally {
    await launched.close();
  }
});
