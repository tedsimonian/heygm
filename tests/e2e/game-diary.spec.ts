import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { expectClearOf, within } from "./layout";
import { heldHelper } from "./scenarios/heldHelper";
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
const shots = process.env.HEYGM_GAME_DIARY_SHOTS;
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
  const back = tray.getByRole("button", { name: m.gameDiaryBack() });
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

    // Nothing runs yet: one line, and behind it what will come.
    await expect(fact).toHaveText(m.gameDiaryBuilding());
    await picture(page, "1-building");
    await pressKey(fact, "Enter");
    await expect(tray).toContainText(m.gameDiaryWait());
    await expect(play).toHaveCount(0);
    await picture(page, "2-waiting");
    await page.keyboard.press("Escape");
    await expect(tray).toHaveCount(0);
    await expect(fact).toBeFocused();

    // The helper waits on its model from here on, so any new request would be the pictures'.
    await expect.poll(() => launched.mockProvider?.heldRequests()).toBe(1);
    const asked = launched.mockProvider?.requests();

    // The first version that runs.
    cpSync(first, join(copy, "game"), { recursive: true });
    await expect(fact).toHaveText(m.gameDiaryRuns(), { timeout: 40_000 });
    await expect(fact.locator("img")).toBeVisible();
    await picture(page, "3-runs");
    await fact.click();
    await expect(screen.locator("img")).toBeVisible();
    // The line under the picture is read without scrolling.
    await expectClearOf(page, tray.getByRole("status"), play);
    await picture(page, "4-first-picture");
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
    const pictures = tray.getByRole("listitem").getByRole("button");
    await expect(pictures).toHaveCount(2);
    await expect(pictures.first()).toHaveAttribute("aria-pressed", "true");
    await picture(page, "5-two-pictures");
    await pressKey(pictures.last(), "Enter");
    await expect(screen).toHaveAttribute("data-game-shot", before ?? "");
    await expect(tray).toContainText(m.gameDiaryOlder());
    await picture(page, "6-older");
    await pressKey(play, "Enter");
    await expect.poll(opened).toEqual([newest, newest]);
    // Two pictures, and no model was asked: they cost no tokens.
    expect(launched.mockProvider?.requests()).toBe(asked);
    await back.click();
    await expect(tray).toHaveCount(0);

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
        await fact.click();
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
