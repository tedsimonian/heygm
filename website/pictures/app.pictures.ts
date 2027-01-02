import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { type LaunchedApp, launchApp } from "../../tests/e2e/launch";
import { resizeWindow } from "../../tests/e2e/layout";
import { stageAtRest } from "../../tests/e2e/stack";
import { FILES, IDEA, SCENES, tellStory } from "./moonHop";

/** The size every picture of the whole window has on the website: 1120 by 700, at two dots for each. */
const SIZE = { width: 1120, height: 700 };
const PICTURES = join(import.meta.dirname, "../src/look/app");
const sharp = createRequire(join(import.meta.dirname, "../package.json"))("sharp");

for (const theme of ["dark", "light"] as const) {
  const take = async (page: Page, name: string) => {
    await page.mouse.move(1, 699);
    await page.evaluate(async () => {
      await document.fonts.ready;
      // A build from source always says that a version waits, which no reader needs to see.
      document.querySelector<HTMLElement>("[data-update-chip]")?.style.setProperty("display", "none");
    });
    await page.waitForTimeout(600);
    const taken = await page.screenshot({ scale: "device" });
    mkdirSync(PICTURES, { recursive: true });
    await sharp(taken).webp({ quality: 82 }).toFile(join(PICTURES, `${name}-${theme}.webp`));
  };
  const open = async (options: Parameters<typeof launchApp>[0] = {}): Promise<LaunchedApp> => {
    const launched = await launchApp({
      withMockProvider: true,
      deviceScaleFactor: 2,
      // A cloud machine runs this as root, where Electron starts only without its sandbox.
      args: process.getuid?.() === 0 ? ["--no-sandbox"] : [],
      ...options,
    });
    await resizeWindow(launched.app, launched.page, SIZE);
    await launched.page.emulateMedia({ colorScheme: theme, reducedMotion: "reduce" });
    await launched.page.evaluate((look) => {
      document.documentElement.dataset.theme = look;
    }, theme);
    return launched;
  };

  test(`a game begins, ${theme}`, async () => {
    const { page, close } = await open();
    try {
      await page.locator("[data-game-go-on]").getByRole("button", { name: m.gameStartOne() }).click();
      const pitch = page.locator('[data-game-text="pitch"]');
      await pitch.fill(IDEA);
      await take(page, "start");
      await pitch.press("Enter");
      await expect(page.locator('[data-game-sure="yes"]')).toBeFocused();
      await take(page, "cost");
    } finally {
      await close();
    }
  });

  test(`Moon Hop in the studio, ${theme}`, async () => {
    const first = await open();
    const project = await first.page.evaluate(async () => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "moon-hop" });
      await window.heygm.game.start(repo.id, { name: "Moon Hop", way: "idea" });
      await window.heygm.game.change(repo.id, { step: { id: "idea", to: "passed" } });
      return repo;
    });
    for (const [file, text] of Object.entries(FILES)) {
      mkdirSync(dirname(join(project.path, file)), { recursive: true });
      writeFileSync(join(project.path, file), text);
    }
    mkdirSync(join(project.path, "art"), { recursive: true });
    for (const [file, drawing] of Object.entries(SCENES))
      await sharp(Buffer.from(drawing)).png().toFile(join(project.path, file));
    await first.close();
    tellStory(first.userDataDir, project.id);
    const { page, close } = await open({ userDataDir: first.userDataDir });
    try {
      await page.locator("[data-topbar]").getByRole("button", { name: "Story", exact: true }).click();
      await expect(page.locator('[data-story-stop="beginning"]')).toHaveAttribute("data-held");
      await take(page, "story");

      await page.locator("[data-topbar]").getByRole("button", { name: m.editorsTitle() }).click();
      await page.locator('[data-editors-item="jumps"]').click();
      const main = page.locator("[data-editors-main]");
      await expect(page.locator("[data-game-run]")).toHaveAttribute("data-game-run", "drew");
      await main.getByRole("button", { name: /Old bridge/ }).first().click();
      await main.getByRole("slider", { name: "Width" }).fill("5");
      await main.getByRole("button", { name: m.editorRunChanged() }).click();
      await main.getByRole("button", { name: "Jump", exact: true }).click();
      await expect(main.locator('[data-try-bar="now"]')).toBeVisible();
      await take(page, "editor");
      await main.getByRole("button", { name: m.editorDiscard() }).click();

      await page.locator("[data-topbar]").getByRole("button", { name: "Studio", exact: true }).click();
      await stageAtRest(page);
      await page.locator("[data-open-game-path]").click();
      await page.locator('[data-game-step="idea"]').click();
      await page.getByRole("button", { name: m.gameDecisionsShow() }).click({ timeout: 8000 });
      await take(page, "decisions");
    } finally {
      await close();
    }
  });
}
