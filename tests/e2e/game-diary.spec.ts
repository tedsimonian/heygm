import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Locator, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { expectClearOf, within } from "./layout";
import { heldHelper } from "./scenarios/heldHelper";
import { settingRow } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { setThemeViaSettings } from "./theme";
import { pressKey } from "./windowKeys";

/**
 * The picture diary of a game being built (docs/game-path.md, "The picture
 * diary").
 *
 * - Promised result: while a helper builds the first version, the studio says
 *   a picture will come, shows one as soon as the game runs, keeps the earlier
 *   ones, and opens the helper's own copy to play before the job ends. No
 *   model is asked for any of it.
 * - Data: one game; the journey saves the helper's files.
 * - Completion signal: the picture in the facts line.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const web = resolve(import.meta.dirname, "../fixtures/playtest/web");
const godotGame = resolve(import.meta.dirname, "../fixtures/playtest/godot");
const anyGame = resolve(import.meta.dirname, "../fixtures/playtest/x11-game.mjs");
const shots = process.env.HEYGM_GAME_DIARY_SHOTS;
/** The square of the small program, drawn taller. */
const ANY_GAME_GROWS = ["x - 20, 250, 40, 20", "x - 20, 100, 40, 170"] as const;
/** Other games to show, for pictures a person looks at: folders, by commas. */
const [first = web, second = web] = process.env.HEYGM_GAME_DIARY_GAMES?.split(",") ?? [];

const picture = async (page: Page, name: string) => {
  if (!shots) return;
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((one) => one.effect?.getComputedTiming().endTime !== Number.POSITIVE_INFINITY)
        .map((one) => one.finished.catch(() => {})),
    ),
  );
  await page.screenshot({ path: join(shots, `${name}.png`) });
};

test("the studio shows a game while it is built, and it can be played early", async () => {
  test.setTimeout(240_000);
  const launched = await launchApp({
    withMockProvider: true,
    scenarios: [heldHelper],
    lists: "new-profile",
  });
  const { app, page, userDataDir } = launched;
  const fact = page.locator('[data-fact="game"]');
  const tray = page.locator('[data-studio-tray="game"]');
  const screen = tray.locator("[data-game-shot]");
  const corner = page.locator("[data-game-corner]");
  const shot = corner.locator("[data-game-shot]");
  const back = tray.getByRole("button", { name: m.gameShotsSmall() });
  const pictures = (where: Locator) => where.getByRole("switch", { name: m.gameShotsSwitch() });
  const play = tray.getByRole("button", { name: m.gameDiaryNow() });
  try {
    await app.evaluate(({ shell }) => {
      const at = globalThis as unknown as { opened: string[] };
      at.opened = [];
      shell.openExternal = async (url) => void at.opened.push(url);
    });
    const opened = () => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened);

    const taskId = await page.evaluate(async () => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "moth-post" });
      await window.heygm.game.start(repo.id, { name: "Moth Post", way: "idea" });
      await window.heygm.game.change(repo.id, { step: { id: "idea", to: "passed" } });
      return (await window.heygm.game.firstVersion(repo.id)).taskId;
    });
    const copy = join(userDataDir, "worktrees", taskId);
    await expect.poll(() => existsSync(copy), { timeout: 30_000 }).toBe(true);

    // The question comes first, and nothing else of the studio is covered by it.
    await expect(fact).toHaveText(m.gameDiaryBuilding());
    await expect(corner).toContainText(m.gameShotsAsk());
    await expect(corner).toContainText(m.gameShotsShots());
    await expectClearOf(page, fact, corner);
    await picture(page, "1-question");
    // Hidden, it waits behind the fact, which brings it back with the keyboard too.
    await corner.getByRole("button", { name: m.gameShotsHide() }).click();
    await expect(corner).toHaveCount(0);
    await expect(fact).toBeFocused();
    await pressKey(fact, "Enter");
    await expect(corner).toContainText(m.gameShotsAsk());

    // The helper waits on its model from here on, so any new request would be the pictures'.
    await expect.poll(() => launched.mockProvider?.heldRequests()).toBe(1);
    const asked = launched.mockProvider?.requests();

    // The first version that runs, and a no: nothing is taken of it.
    cpSync(first, join(copy, "game"), { recursive: true });
    await corner.getByRole("button", { name: m.gameShotsNo() }).click();
    await expect(corner).toHaveCount(0);
    await expect(fact).toHaveText(m.gameShotsOffChip());
    await page.waitForTimeout(12_000);
    expect(await page.evaluate(() => window.heygm.game.diaries())).toMatchObject([{ shots: [] }]);
    await fact.click();
    await expect(tray).toContainText(m.gameShotsTurnOn());
    await expect(play).toHaveCount(0);
    await picture(page, "2-off");

    // A change of mind, from the same place.
    await pictures(tray).click();
    await expect(screen.locator("img")).toBeVisible({ timeout: 40_000 });
    await expect(fact).toHaveText(m.gameDiaryRuns());
    await expectClearOf(page, tray.getByRole("status"), play);
    await picture(page, "4-first-picture");
    await back.click();
    await expect(shot.locator("img")).toBeVisible();
    await expectClearOf(page, fact, corner);
    await picture(page, "3-corner");
    await corner.getByRole("button", { name: m.gameShotsHide() }).click();
    await expect(corner).toHaveCount(0);
    await picture(page, "3-hidden");
    await fact.click();
    // The same key hides it again.
    await expect(corner.getByRole("button", { name: m.gameShotsHide() })).toBeFocused();
    await pressKey(shot, "Enter");
    await expect(tray).toBeVisible();
    await play.click();
    const newest = pathToFileURL(join(copy, "game", "index.html")).href;
    await expect.poll(opened).toEqual([newest]);

    // A better version, while the person looks on.
    const before = await screen.getAttribute("data-game-shot");
    cpSync(second, join(copy, "game"), { recursive: true });
    const html = join(copy, "game", "index.html");
    const banner =
      '<b style="position:fixed;inset:0 0 auto;height:80px;background:#fff">Level 2</b>';
    if (second === first) writeFileSync(html, `${readFileSync(html, "utf8")}${banner}`);
    await expect(screen).not.toHaveAttribute("data-game-shot", before ?? "", { timeout: 70_000 });
    await expect(tray.getByRole("heading")).toHaveText("Moth Post");
    const earlier = tray.getByRole("listitem").getByRole("button");
    await expect(earlier).toHaveCount(2);
    await expect(earlier.first()).toHaveAttribute("aria-pressed", "true");
    await picture(page, "5-two-pictures");
    await pressKey(earlier.last(), "Enter");
    await expect(screen).toHaveAttribute("data-game-shot", before ?? "");
    await expect(tray).toContainText(m.gameDiaryOlder());
    await picture(page, "6-older");
    await pressKey(play, "Enter");
    await expect.poll(opened).toEqual([newest, newest]);
    // Two pictures, and no model was asked: they cost no tokens.
    expect(launched.mockProvider?.requests()).toBe(asked);
    await back.click();
    await expect(tray).toHaveCount(0);

    // Off in the corner, seen and turned on again in Settings.
    await pictures(corner).click();
    await expect(corner).toHaveCount(0);
    await expect(fact).toHaveText(m.gameShotsOffChip());
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await openSettingsPlace(page, "general", { item: "game-pictures" });
    const setting = settingRow(page, "game-pictures").getByRole("switch");
    await expect(setting).not.toBeChecked();
    await setting.click();
    await expect(setting).toBeChecked();
    await picture(page, "6-settings");
    await page.keyboard.press("Escape");
    await expect(shot).toBeVisible();

    for (const theme of ["light", "dark"] as const) {
      await setThemeViaSettings(page, theme);
      for (const [width, height] of [
        [1360, 900],
        [960, 640],
      ] as const) {
        await app.evaluate(
          ({ BrowserWindow }, size) => {
            for (const win of BrowserWindow.getAllWindows())
              if (win.isVisible()) win.setContentSize(...size);
          },
          [width, height] as [number, number],
        );
        await expect.poll(() => page.evaluate(() => innerWidth)).toBe(width);
        await expect(shot.locator("img")).toBeVisible();
        await picture(page, `7-corner-${theme}-${width}`);
        const room = { x: 0, y: 0, width, height };
        const place = await corner.boundingBox();
        expect(place && within(place, room)).toEqual([]);
        await expectClearOf(page, fact, corner);
        await shot.click();
        await expect(screen.locator("img")).toBeVisible();
        const window = { x: 0, y: 0, width, height };
        for (const part of [tray, screen, play, back]) {
          const box = await part.boundingBox();
          expect(box && within(box, window)).toEqual([]);
        }
        // The sheet and the line that opened it never cover each other.
        await expectClearOf(page, fact, tray);
        await expectClearOf(page, tray.getByRole("status"), play);
        await picture(page, `7-${theme}-${width}`);
        // A press beside the sheet closes it too.
        await page.mouse.click(8, height / 2);
        await expect(tray).toHaveCount(0);
      }
    }
  } finally {
    await launched.close();
  }
});

/**
 * - Promised result: a game in an engine HeyGM does not know gets its pictures
 *   from its own window, opened by the game's own start command, and the
 *   helper's files stay as they are.
 * - Data: a small program that draws one window; its game map names how it starts.
 *   HEYGM_TRY_GODOT names a real Godot's folder to play a Godot game instead.
 */
test("a game in any engine gets pictures of its own window", async () => {
  test.skip(
    process.platform !== "linux",
    "Its small program draws on a Linux screen; src/main/host/gameWindow.integration.test.ts covers the others.",
  );
  test.setTimeout(150_000);
  const godot = process.env.HEYGM_TRY_GODOT;
  const launched = await launchApp({
    withMockProvider: true,
    scenarios: [heldHelper],
    lists: "new-profile",
  });
  const { page, userDataDir } = launched;
  const corner = page.locator("[data-game-corner]");
  const shot = corner.locator("[data-game-shot]");
  try {
    const taskId = await page.evaluate(async (folder) => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "moth-lantern" });
      if (folder) await window.heygm.playtest.place("godot", folder);
      await window.heygm.game.start(repo.id, { name: "Moth Lantern", way: "idea" });
      const engine = folder
        ? ({ kind: "listed", id: "godot" } as const)
        : ({ kind: "other", name: "Lantern Engine" } as const);
      await window.heygm.game.change(repo.id, { set: { engine } });
      await window.heygm.game.change(repo.id, { step: { id: "idea", to: "passed" } });
      return (await window.heygm.game.firstVersion(repo.id)).taskId;
    }, godot);
    const copy = join(userDataDir, "worktrees", taskId);
    await expect.poll(() => existsSync(copy), { timeout: 30_000 }).toBe(true);
    await corner.getByRole("button", { name: m.gameShotsYes() }).click();
    await expect.poll(() => launched.mockProvider?.heldRequests()).toBe(1);
    const asked = launched.mockProvider?.requests();

    const code = join(copy, godot ? "main.gd" : "window.mjs");
    if (godot) cpSync(godotGame, copy, { recursive: true });
    else {
      cpSync(anyGame, code);
      mkdirSync(join(copy, ".heygm"), { recursive: true });
      const checks = [{ id: "opens", kind: "play", what: "It opens.", run: "true" }];
      const map = { version: 1, checks, actions: [], start: "node window.mjs" };
      writeFileSync(join(copy, ".heygm/game-map.json"), JSON.stringify(map));
    }
    const files = readdirSync(copy).sort();
    // The person reads why a window may open, each time.
    await expect(corner.getByRole("status")).toContainText(m.gameShotsTaking(), {
      timeout: 30_000,
    });
    await picture(page, "8-taking");
    await expect(shot.locator("img")).toBeVisible({ timeout: 60_000 });
    await picture(page, "9-any-engine");
    const before = await shot.getAttribute("data-game-shot");
    const [was = "", is = ""] = godot ? ["LANTERNS := 3", "LANTERNS := 4"] : ANY_GAME_GROWS;
    const text = readFileSync(code, "utf8");
    expect(text).toContain(was);
    writeFileSync(code, text.replace(was, is));
    await expect(shot).not.toHaveAttribute("data-game-shot", before ?? "", { timeout: 90_000 });

    expect(readdirSync(copy).sort()).toEqual(files);
    expect(launched.mockProvider?.requests()).toBe(asked);
  } finally {
    await launched.close();
  }
});
