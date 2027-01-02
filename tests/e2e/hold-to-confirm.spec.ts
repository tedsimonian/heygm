import { expect, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { seedGames } from "./gameProjects";
import { launchApp } from "./launch";
import { hold, holdButton } from "./safePress";
import { JUDGED_GAME } from "./scenarios/gameJudge";

/**
 * A button that is held, in the real window (docs/keyboard.md, "A button that
 * is held"): letting go early does nothing, a click asks with Go back first,
 * and a hold by mouse or by key does it. What is left out fades meanwhile.
 */
test("the Roadmap leaves out a step only when its button is held, or the question is answered", async () => {
  const { userDataDir } = seedGames({ lamp: JUDGED_GAME });
  const launched = await launchApp({ userDataDir, lists: "new-profile" });
  const { page } = launched;
  const step = () =>
    page.evaluate(() =>
      window.heygm.game.open("repo-lamp").then((game) => game?.journey.step ?? null),
    );
  try {
    await page.evaluate(async () => {
      await window.heygm.game.start("repo-lamp", { name: "Moth Lamp", way: "idea" });
      for (const id of ["idea", "prototype"] as const)
        await window.heygm.game.change("repo-lamp", { step: { id, to: "passed" } });
    });
    await page.locator("[data-open-game-path]").first().click();
    await page.locator('[data-game-step="plan"]').click();
    const skip = holdButton(page, "skip-step");
    const asks = page.locator('[data-hold-asks="skip-step"]');
    const cartridge = page.locator('[data-game-step="plan"] [data-map-cartridge]');
    const fade = () => cartridge.evaluate((at) => Number(getComputedStyle(at).opacity));
    await expect(skip).toHaveAccessibleName(m.gameSkipStepHold());

    await test.step("letting go early does nothing, and the cartridge comes back", async () => {
      await skip.hover();
      await page.mouse.down();
      await expect(skip).toHaveAccessibleName(m.uiHoldKeep());
      await expect.poll(fade).toBeLessThan(0.8);
      await page.mouse.up();
      await expect(skip).toHaveAccessibleName(m.gameSkipStepHold());
      await expect.poll(fade).toBe(1);
      await expect(asks).toHaveCount(0);
      expect(await step()).toBe("plan");
    });

    await test.step("a click asks, with Go back first; Escape and Go back change nothing", async () => {
      await skip.click();
      await expect(asks).toContainText(m.gameSkipStepAsk({ step: m.gameStepPlan() }));
      await expect(asks.locator("[data-hold-back]")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(skip).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(asks.locator("[data-hold-back]")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(skip).toBeFocused();
      expect(await step()).toBe("plan");
    });

    await test.step("holding Enter goes on, and a key still down presses nothing after it", async () => {
      await page.keyboard.down("Enter");
      await page.waitForTimeout(600);
      for (let repeat = 0; repeat < 12; repeat += 1) {
        await page.keyboard.down("Enter");
        await page.waitForTimeout(100);
      }
      await page.keyboard.up("Enter");
      await expect.poll(step).toBe("build");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(m.gameStepBuild());
      expect(await step()).toBe("build");
    });

    await test.step("the question's own button goes on too", async () => {
      await holdButton(page, "skip-step").click();
      await asks.locator("[data-hold-act]").click();
      // The round's numbers wait for an answer, or the next step is there.
      await expect.poll(step).toBe("demo");
    });
  } finally {
    await launched.close();
  }
});

test("a file of the game is held to take it out, and the mouse does it", async () => {
  const { userDataDir } = seedGames({ lamp: JUDGED_GAME });
  const launched = await launchApp({ userDataDir, lists: "new-profile" });
  const { page } = launched;
  try {
    await page.evaluate(async () => {
      await window.heygm.game.start("repo-lamp", { name: "Moth Lamp", way: "idea" });
    });
    await page.locator("[data-open-game-path]").first().click();
    await page.locator('[data-game-step="idea"]').click();
    const files = page.waitForEvent("filechooser");
    await page.locator("[data-game-attach]").click();
    await (await files).setFiles({
      name: "map.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("north"),
    });
    const chip = page.locator('[data-game-file="map.txt"]');
    await expect(chip).toBeVisible();
    const remove = holdButton(chip, "file-remove");
    await remove.click();
    await expect(chip).toContainText(m.gameRemoveAskName({ name: "map.txt" }));
    await page.keyboard.press("Enter");
    await expect(remove).toBeFocused();
    await hold(remove);
    await expect(chip).toHaveCount(0);
  } finally {
    await launched.close();
  }
});
