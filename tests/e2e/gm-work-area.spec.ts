import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { launchApp } from "./launch";
import { promptInput } from "./prompt";
import {
  COIN_TITLE,
  COIN_WORDS,
  forgottenArea,
  forgottenAreaCalls,
} from "./scenarios/forgottenArea";
import { pressKey, typeInto } from "./windowKeys";

/**
 * Work the person asks an area for stands in that area (docs/crew-stage.md,
 * "Who stands where"), also when the GM first forgets to name one.
 *
 * - Promised result: "Ask your GM for Art" ends in a helper at Art called
 *   "Art guy", and nothing stands at Code.
 * - Data: a new game made in the running app; the scripted GM leaves the area
 *   out of its first call.
 * - Completion signal: the row in Art's list.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const place = (page: Page, key: string) => page.locator(`[data-crew-place="${key}"]`);
const list = (page: Page) => page.locator("[data-crew-closer]");

test("a picture asked from Art stands at Art, though the GM forgot to say so", async () => {
  test.setTimeout(120_000);
  const { page, close } = await launchApp({
    withMockProvider: true,
    scenarios: [forgottenArea],
    lists: "new-profile",
  });
  try {
    forgottenAreaCalls.repoId = await page.evaluate(async () => {
      const { repo } = await window.heygm.repos.setup({ kind: "init", name: "frog-hops" });
      await window.heygm.game.start(repo.id, {
        name: "Frog Hops Over The Long Winding River And Home",
        way: "idea",
      });
      return repo.id;
    });
    // The window reads its games as it opens.
    await page.reload();
    // The row under the board stays one line, which the board keeps clear of, whatever the name.
    const row = page.locator("[data-game-go-on]").getByRole("button");
    await expect(row.last()).toHaveText(m.shellSideTalk());
    const [first, last] = [await row.first().boundingBox(), await row.last().boundingBox()];
    expect(first?.y).toBe(last?.y);

    const art = m.crewPlaceArt();
    await pressKey(place(page, "art"), "Enter");
    await list(page)
      .getByRole("button", { name: m.crewAreaAsk({ place: art }) })
      .press("Enter");
    await typeInto(promptInput(page), COIN_WORDS);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");

    await expect
      .poll(() => forgottenAreaCalls.areas, { timeout: 30_000 })
      .toEqual([undefined, "art"]);
    await pressKey(place(page, "art"), "Enter");
    const coin = list(page).locator("[data-crew-closer-mate]").filter({ hasText: COIN_TITLE });
    await expect(coin).toBeVisible({ timeout: 30_000 });
    await expect(coin).toContainText("Art guy");
    await page.keyboard.press("Escape");

    await pressKey(place(page, "code"), "Enter");
    await expect(list(page)).toHaveAttribute("data-crew-closer", "code");
    await expect(list(page).locator("[data-crew-closer-mate]")).toHaveCount(0);
  } finally {
    await close();
  }
});
