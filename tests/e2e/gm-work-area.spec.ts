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
import { heldHelper } from "./scenarios/heldHelper";
import { pressKey, typeInto } from "./windowKeys";

/**
 * Work the person asks an area for stands in that area (docs/studio-stage.md,
 * "Who stands where"), also when the GM first forgets to name one.
 *
 * - Promised result: "Ask your GM for Art" ends in a helper at Art called
 *   "Art guy", and nothing stands at Code.
 * - Data: a new game made in the running app; the scripted GM leaves the area
 *   out of its first call, and the helper goes on working, since one that is
 *   done rests in the tray.
 * - Completion signal: the row in Art's list.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const place = (page: Page, key: string) => page.locator(`[data-studio-place="${key}"]`);
const list = (page: Page) => page.locator("[data-studio-closer]");

test("a picture asked from Art stands at Art, though the GM forgot to say so", async () => {
  test.setTimeout(120_000);
  const { page, close } = await launchApp({
    withMockProvider: true,
    scenarios: [forgottenArea, heldHelper],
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
    await expect(row).toHaveText([
      new RegExp(`${m.gameResume({ name: "Frog Hops" })}.*${m.gameStepIdea()}$`),
      // The pen that changes the name has a picture and no word.
      "",
      m.shellSideTalk(),
      m.gameNew(),
    ]);
    await expect(row.first().locator("[data-game-step-badge]")).toBeInViewport({ ratio: 1 });
    const [first, pen, talk, last] = await Promise.all(
      [0, 1, 2, 3].map((at) => row.nth(at).boundingBox()),
    );
    if (!first || !pen || !talk || !last) throw new Error("The row under the board is not whole");
    expect(first.y).toBe(last.y);
    // A new game stands apart from this game's own buttons.
    expect(last.x - (talk.x + talk.width)).toBeGreaterThan(talk.x - (pen.x + pen.width));

    const art = m.studioPlaceArt();
    await pressKey(place(page, "art"), "Enter");
    await list(page)
      .getByRole("button", { name: m.studioAreaAsk({ place: art }) })
      .press("Enter");
    await typeInto(promptInput(page), COIN_WORDS);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");

    await expect
      .poll(() => forgottenAreaCalls.areas, { timeout: 30_000 })
      .toEqual([undefined, "art"]);
    await pressKey(place(page, "art"), "Enter");
    const coin = list(page).locator("[data-studio-closer-gm]").filter({ hasText: COIN_TITLE });
    await expect(coin).toBeVisible({ timeout: 30_000 });
    await expect(coin).toContainText("Art guy");
    await page.keyboard.press("Escape");

    await pressKey(place(page, "code"), "Enter");
    await expect(list(page)).toHaveAttribute("data-studio-closer", "code");
    await expect(list(page).locator("[data-studio-closer-gm]")).toHaveCount(0);
  } finally {
    await close();
  }
});
