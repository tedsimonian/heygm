import { expect, type Page, test } from "@playwright/test";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { hideRecord } from "./rails";
import { settingsTab } from "./settingsPlaces";
import { STUDIO, seedStudio, studioAtWork } from "./studioHome";
import { pressKey, runFromSearch } from "./windowKeys";

/**
 * The studio a new person sees (docs/renderer.md, "The three facts", "All work").
 *
 * - Promised result: nothing stands beside the studio; one line says what
 *   needs the person, what is finished and what is moving; each opens what
 *   its words promise; and All work holds the rest.
 * - Data: `seedStudio`, a game part way through.
 * - Completion signal: the facts line.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const facts = (page: Page) => page.locator("[data-studio-facts]");

async function openStudio(seed: Parameters<typeof seedStudio>[1] = {}) {
  const userDataDir = scratchDir("heygm-studio-");
  seedStudio(userDataDir, seed);
  return launchApp({
    withMockProvider: true,
    scenarios: [studioAtWork],
    lists: "new-profile",
    userDataDir,
  });
}

test("the studio shows one question, then the facts, and each opens what it says", async () => {
  test.setTimeout(150_000);
  const { app, page, close } = await openStudio();
  try {
    await test.step("only the question stands on the studio", async () => {
      await expect(page.getByText(STUDIO.question)).toBeVisible();
      await expect(page.locator("[data-side-panel]:visible")).toHaveCount(0);
      for (const news of STUDIO.news) await expect(page.getByText(news)).toHaveCount(0);
    });

    await test.step("put aside, everything becomes one line of facts", async () => {
      await button(page, "Put aside").click();
      if (await button(page, "Put aside").count()) await button(page, "Put aside").click();
      // The launch starts the helpers again one by one, and a helper that is starting still waits.
      await expect(facts(page).getByRole("button")).toHaveText(
        ["1 needs you", "1 problem", "2 finished", "2 working"],
        { timeout: 20_000 },
      );
    });

    await test.step("needs you brings the question back", async () => {
      await button(page, "1 needs you").click();
      await expect(page.getByText(STUDIO.question)).toBeVisible();
      await button(page, "Put aside").click();
      await expect(facts(page)).toBeVisible();
    });

    await test.step("a helper that needs you opens what it asks", async () => {
      await page.locator('[data-studio-place="code"]').click();
      await page.locator('[data-studio-closer-helper="studio-rain"]').click();
      await expect(page.locator("[data-response-card]").getByText(STUDIO.problem)).toBeVisible();
      await button(page, "Put aside").click();
      await expect(facts(page)).toBeVisible();
    });

    await test.step("finished lists the news; Escape closes it and gives the place back", async () => {
      const chip = button(page, "2 finished");
      await pressKey(chip, "Enter");
      const tray = page.getByRole("dialog", { name: "Finished" });
      for (const news of STUDIO.news) await expect(tray.getByText(news)).toBeVisible();
      const row = (at: number) => tray.locator("[data-open-row]").nth(at);
      await expect(row(0)).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await expect(row(1)).toBeFocused();
      // Tab stays inside: the two buttons under the rows, Close, then the rows again.
      for (let i = 0; i < 4; i += 1) await page.keyboard.press("Tab");
      await expect(row(0)).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(tray).toHaveCount(0);
      await expect(chip).toBeFocused();
    });

    await test.step("a piece of news opens as its card", async () => {
      await button(page, "2 finished").click();
      await page.getByRole("dialog", { name: "Finished" }).getByText(STUDIO.news[0]).click();
      await expect(page.locator("[data-response-card]").getByText(STUDIO.news[0])).toBeVisible();
      await button(page, "Put aside").click();
    });

    await test.step("clear all empties Finished", async () => {
      await button(page, /finished$/).click();
      await button(page, "Clear all").click();
      await expect(button(page, /finished$/)).toHaveCount(0);
    });

    await test.step("work that ended with no card is listed until it is opened", async () => {
      await page.evaluate(() =>
        localStorage.setItem("heygm.finishedSeen", JSON.stringify({ before: 0, opened: [] })),
      );
      await page.reload();
      const chip = button(page, /^\d+ finished$/);
      await expect(chip).toBeVisible({ timeout: 20_000 });
      const count = Number.parseInt(await chip.innerText(), 10);
      await chip.click();
      const rows = page.getByRole("dialog", { name: "Finished" }).locator("[data-open-row]");
      await expect(rows).toHaveCount(count);
      await expect(rows.first()).toContainText(STUDIO.done);
      await rows.first().click();
      await expect(page.locator('[data-record-card="studio-done"]')).toBeVisible();
      await hideRecord(page).click();
      if (count > 1) await expect(chip).toHaveText(`${count - 1} finished`);
      else await expect(chip).toHaveCount(0);
    });

    await test.step("working leads to all work", async () => {
      await button(page, "2 working").click();
      const tray = page.getByRole("dialog", { name: "Working" });
      for (const title of STUDIO.working) await expect(tray.getByText(title)).toBeVisible();
      for (const name of ["Art guy", "Story guy"]) await expect(tray.getByText(name)).toBeVisible();
      await button(page, "See all work").click();
      await expect(page.getByRole("heading", { name: "All work" })).toBeVisible();
    });

    await test.step("each section holds its work, and a row opens and closes", async () => {
      const section = (name: string) => page.locator(`[data-work-section="${name}"]`);
      for (const title of STUDIO.working) await expect(section("working")).toContainText(title);
      await expect(section("waiting")).toContainText(STUDIO.waiting);
      await expect(section("working")).toContainText("Art guy");
      await expect(section("waiting")).toContainText("Random guy");
      await expect(section("later")).toContainText(STUDIO.later);
      const row = section("later").getByRole("button").first();
      await row.click();
      await expect(row).toHaveAttribute("aria-expanded", "true");
      await expect(button(page, "Open this work")).toBeVisible();
      await row.click();
      await expect(button(page, "Open this work")).toHaveCount(0);
    });

    await test.step("an area with no work says so and leads back", async () => {
      await page.getByRole("combobox").selectOption("sound");
      await expect(page.locator("[data-work-section]")).toHaveCount(0);
      await button(page, "Show all areas").click();
      await expect(page.locator("[data-work-section]").first()).toBeVisible();
    });

    await test.step("open this work shows its own record", async () => {
      await page.locator('[data-work-section="later"]').getByRole("button").first().click();
      await button(page, "Open this work").click();
      await expect(
        page.locator("[data-response-card]").getByText(STUDIO.later, { exact: true }),
      ).toBeVisible();
    });

    await test.step("Escape leaves All work, and a search opens it", async () => {
      await runFromSearch(app, page, "work.open");
      await expect(page.getByRole("heading", { name: "All work" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("heading", { name: "All work" })).toHaveCount(0);
      // The work opened above still stands in front; put aside, the studio is back.
      await hideRecord(page).click();
      await expect(page.locator("[data-talk-to-gm]")).toBeVisible();
    });

    await test.step("the words in the top bar open their screens", async () => {
      await button(page, "Roadmap").click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.keyboard.press("Escape");
      await button(page, "Story").click();
      await expect(page.locator("[data-story-screen]")).toBeVisible();
      await button(page, "Studio").click();
      await expect(page.locator("[data-talk-to-gm]")).toBeVisible();
      await button(page, "Find").click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await page.keyboard.press("Escape");
      await button(page, "Settings").click();
      await expect(settingsTab(page, "basics")).toBeVisible();
      await button(page, "Back").click();
      await expect(page.locator("[data-talk-to-gm]")).toBeVisible();
    });
  } finally {
    await close();
  }
});

test("a new person's studio has no facts, no panels and no empty lists", async () => {
  const { app, page, close } = await launchApp({ withMockProvider: true, lists: "new-profile" });
  try {
    await expect(page.locator("[data-talk-to-gm]")).toBeVisible();
    await expect(facts(page)).toHaveCount(0);
    await expect(page.locator("[data-side-panel]:visible")).toHaveCount(0);
    await runFromSearch(app, page, "work.open");
    await expect(page.locator("[data-work-none]")).toContainText(/\S/);
  } finally {
    await close();
  }
});

test("two questions are both in sight and each opens, also after one was put aside", async () => {
  const { page, close } = await openStudio({ second: true, problem: false });
  try {
    const aside = button(page, "Put aside");
    await expect(aside).toBeVisible();
    await expect(async () => {
      if (await aside.count()) await aside.click();
      await expect(facts(page)).toBeVisible({ timeout: 1_000 });
    }).toPass();
    const chip = button(page, "2 need you");
    const tray = page.getByRole("dialog", { name: "Needs you" });
    for (const title of [STUDIO.question, STUDIO.second]) {
      await pressKey(chip, "Enter");
      for (const each of [STUDIO.question, STUDIO.second])
        await expect(tray.getByText(each)).toBeVisible();
      await tray.getByText(title).click();
      await expect(page.locator("[data-response-card]").getByText(title)).toBeVisible();
      await aside.click();
      await expect(facts(page)).toBeVisible();
    }
  } finally {
    await close();
  }
});
