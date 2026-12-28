import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { crewLooks } from "./crew";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import type { Scenario } from "./mockProvider";
import { STUDIO, seedStudio, studioAtWork } from "./studioHome";
import { pressKey } from "./windowKeys";

/**
 * Finished work goes into the case beside the GM (docs/crew-stage.md, "The
 * cartridge table").
 *
 * - Promised result: a job the GM settles as done shows its tick, leaves its
 *   place for the case, and only then the case counts it; a press or Enter on
 *   the case opens it beside the list that names the job.
 * - Data: `seedStudio`, a game part way through; the rain's helper reports, and the
 *   stand-in GM settles that job when asked. Two pieces of news tell of jobs that go on.
 * - Completion signal: the painted table's own `data-case`.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const ASK = "put the rain fix away";
const RAIN = "Rain is too slow on old laptops";

const rainEnds: Scenario =
  () =>
  ({ body, isFirstmate, wantsStream, latestUserTail, hasToolResults }) => {
    // Its helper reports, so nothing holds the job open; the other helpers go on.
    if (!isFirstmate)
      return body.includes("studio-rain/evidence")
        ? { text: "The rain runs smoothly." }
        : undefined;
    if (!wantsStream || !wantsStream || !latestUserTail.includes(ASK)) return undefined;
    if (hasToolResults) return { text: "The rain fix is done." };
    return {
      calls: [
        {
          name: "settle_task",
          args: {
            task_id: "studio-rain",
            mode: "done",
            why: "finished",
            evidence: "its helper reported and the rain runs smoothly",
            closing_sentence: "The rain is fast on old laptops now.",
          },
        },
      ],
    };
  };

const held = (page: Page) => page.locator("canvas[data-case]").getAttribute("data-case");
const box = (page: Page) => page.locator('[data-crew-place="case"]');

test("a finished job goes from its place into the case, which opens beside its list", async () => {
  test.setTimeout(150_000);
  const userDataDir = scratchDir("heygm-case-");
  seedStudio(userDataDir, { question: false, problem: false });
  const { app, page, close } = await launchApp({
    withMockProvider: true,
    scenarios: [rainEnds, studioAtWork],
    lists: "new-profile",
    userDataDir,
  });
  try {
    await resizeWindow(app, page, { width: 1440, height: 900 });
    await expect
      .poll(async () => (await crewLooks(page))["studio-rain"], { timeout: 20_000 })
      .toBe("resting");
    const count = STUDIO.news.length;
    await expect.poll(() => held(page)).toBe(`${count}:shut`);

    await test.step("the job shows its tick, and the case counts it once it lies inside", async () => {
      // Every state the table paints, so a step too quick for a poll is not missed.
      await page.evaluate(() => {
        const canvas = document.querySelector<HTMLElement>("canvas[data-case]");
        if (!canvas) throw new Error("The table is not painted");
        const seen: string[] = [];
        const note = () =>
          seen.push(
            `${canvas.dataset.case} ${/studio-rain:\w+:(\w+)/.exec(canvas.dataset.cartridges ?? "")?.[1] ?? "gone"}`,
          );
        new MutationObserver(note).observe(canvas, {
          attributes: true,
          attributeFilter: ["data-case", "data-cartridges"],
        });
        Object.assign(window, { caseSeen: seen });
      });
      await page.getByRole("button", { name: m.shellSideTalk(), exact: true }).click();
      const prompt = page.getByLabel("Task prompt");
      await prompt.fill(ASK);
      await prompt.press("Enter");
      // Its card covers the board; the cartridge waits for it to close.
      const card = page.getByRole("button", { name: "Got it" });
      await expect(card).toBeVisible({ timeout: 30_000 });
      expect(await held(page)).toBe(`${count}:shut`);
      await card.click();
      await expect.poll(() => held(page), { timeout: 30_000 }).toBe(`${count + 1}:shut`);
      const seen = await page.evaluate(
        () => (window as unknown as { caseSeen: string[] }).caseSeen,
      );
      expect(seen).toContain(`${count}:open finished`);
      expect(
        seen.filter((one) => one.startsWith(`${count + 1}:`) && !one.endsWith("gone")),
      ).toEqual([]);
    });

    const chat = page.locator("[data-side-chat]");
    const panels = page.getByRole("button", { name: m.shellSidePanels(), exact: true });
    await panels.click();
    await expect(chat).toBeHidden();
    const list = page.getByRole("dialog", { name: "Finished" });
    await test.step("Enter opens it beside its list, and Escape gives the place back", async () => {
      await pressKey(box(page), "Enter");
      await expect(list.getByText(RAIN)).toBeVisible();
      await expect.poll(() => held(page)).toBe(`${count + 1}:open`);
      await expect(box(page)).toHaveAttribute("aria-expanded", "true");
      const [caseAt, listAt] = [await box(page).boundingBox(), await list.boundingBox()];
      if (!caseAt || !listAt) throw new Error("The case or its list is not on the screen");
      expect(listAt.x + listAt.width).toBeLessThanOrEqual(caseAt.x);
      await page.keyboard.press("Escape");
      await expect(list).toHaveCount(0);
      await expect(box(page)).toBeFocused();
      await expect.poll(() => held(page)).toBe(`${count + 1}:shut`);
    });

    await test.step("a press opens it in the smallest window too, clear of the case", async () => {
      await resizeWindow(app, page, { width: 960, height: 640 });
      await box(page).click();
      await expect(list.getByText(RAIN)).toBeVisible();
      const [caseAt, listAt] = [await box(page).boundingBox(), await list.boundingBox()];
      if (!caseAt || !listAt) throw new Error("The case or its list is not on the screen");
      expect(listAt.x + listAt.width).toBeLessThanOrEqual(caseAt.x);
      expect(listAt.x).toBeGreaterThanOrEqual(0);
    });

    await test.step("with the chat open, the list takes the case's other side", async () => {
      await page.keyboard.press("Escape");
      await panels.click();
      await expect(chat).toBeVisible();
      await box(page).click();
      await expect(list.getByText(RAIN)).toBeVisible();
      await expect
        .poll(async () => {
          const [caseAt, listAt] = [await box(page).boundingBox(), await list.boundingBox()];
          return caseAt && listAt ? listAt.x - (caseAt.x + caseAt.width) : -1;
        })
        .toBeGreaterThan(0);
    });

    await test.step("Clear all empties the list and the case", async () => {
      await list.getByRole("button", { name: "Clear all" }).click();
      await expect.poll(() => held(page)).toBe("0:shut");
      await pressKey(box(page), "Enter");
      await expect(list).toBeVisible();
      for (const news of STUDIO.news) await expect(list.getByText(news)).toHaveCount(0);
    });
  } finally {
    await close();
  }
});
