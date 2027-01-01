import { expect, type Page, test } from "@playwright/test";
import { emoteMark } from "../../src/core/orchestrator/emoteMarks";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { promptInput } from "./prompt";
import { nowFrame } from "./rails";
import { openSettingsPlace } from "./settingsPlaces";
import { STUDIO, seedStudio, studioAtWork } from "./studioHome";
import { pressKey, typeInto } from "./windowKeys";

/**
 * The studio's side place (docs/renderer.md, "The side place").
 *
 * - Promised result: the studio opens with no message box and no panel; the
 *   button opens the chat, ready to type; each tab, the second part, Escape
 *   and the card in front do what their words promise; the GM says in a few
 *   words what it does; and the setting brings the box and panels back.
 * - Data: `seedStudio`, a game part way through.
 * - Completion signal: the place and the tab lit in it.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
/** What the person asks here, and what the scripted GM answers. */
const ASK = "Make the moth faster";
const ANSWER = "The moth is faster now.";
const place = (page: Page) => page.locator("[data-side-place]");
const tab = (page: Page, id: string) => page.locator(`[data-side-tab="${id}"]`);
const talk = (page: Page) => page.locator("[data-talk-to-gm]");
const says = (page: Page) => page.locator("[data-gm-says]");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const lit = (page: Page) =>
  page
    .locator('[data-side-tab][aria-pressed="true"]')
    .evaluateAll((tabs) => tabs.map((each) => each.getAttribute("data-side-tab")));

async function open(seed: Parameters<typeof seedStudio>[1], scenario = studioAtWork) {
  const userDataDir = scratchDir("heygm-side-");
  seedStudio(userDataDir, seed);
  return launchApp({
    withMockProvider: true,
    scenarios: [scenario],
    lists: "new-profile",
    userDataDir,
  });
}

test("the chat and the panels open on the right, only when asked", async () => {
  test.setTimeout(150_000);
  const { page, close } = await open({ question: false, problem: false });
  try {
    await test.step("the studio opens quiet", async () => {
      await expect(talk(page)).toBeVisible();
      await expect(promptInput(page)).toHaveCount(0);
      await expect(place(page)).toHaveCount(0);
      await expect(page.locator("[data-side-panel]:visible")).toHaveCount(0);
    });

    await test.step("each start button begins a message that can be sent", async () => {
      await pressKey(talk(page), "Enter");
      await expect(promptInput(page)).toBeFocused();
      for (const [words, draft] of [
        [m.shellSideStartIdea(), m.shellSideStartIdeaDraft()],
        [m.shellSideStartChange(), m.shellSideStartChangeDraft()],
        [m.shellSideStartBroken(), m.shellSideStartBrokenDraft()],
        [m.shellSideStartAsk(), m.shellSideStartAskDraft()],
      ] as const) {
        await button(page, words).click();
        await expect(promptInput(page)).toHaveValue(`${draft} `);
        await expect(promptInput(page)).toBeFocused();
        await promptInput(page).fill("");
      }
    });

    await test.step("Escape closes it, keeps the words and gives the keyboard back", async () => {
      await typeInto(promptInput(page), ASK);
      await page.keyboard.press("Escape");
      await expect(place(page)).toHaveCount(0);
      await expect(talk(page)).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(promptInput(page)).toHaveValue(ASK);
      await page.keyboard.press("Enter");
      await expect(place(page).getByRole("log")).toContainText(ASK);
    });

    await test.step("each tab opens its panel, and Show two puts one under it", async () => {
      await tab(page, "now").click();
      await expect(nowFrame(page).getByText(STUDIO.working[0])).toBeVisible();
      expect(await lit(page)).toEqual(["now"]);
      await button(page, m.shellSideShowTwo()).click();
      expect(await lit(page)).toEqual(["activity", "now"]);
      await tab(page, "chat").click();
      expect(await lit(page)).toEqual(["chat", "now"]);
      await expect(nowFrame(page).getByText(STUDIO.working[0])).toBeVisible();
      await expect(promptInput(page)).toBeVisible();
      await button(page, m.shellSideShowOne()).click();
      expect(await lit(page)).toEqual(["chat"]);
    });

    await test.step("the top bar's word closes it and opens the last tab again", async () => {
      await tab(page, "activity").click();
      await button(page, m.shellSidePanels()).click();
      await expect(place(page)).toHaveCount(0);
      await button(page, m.shellSidePanels()).click();
      expect(await lit(page)).toEqual(["activity"]);
      await button(page, m.shellSideClose()).click();
      await expect(place(page)).toHaveCount(0);
    });

    await test.step("the setting brings the message box and the panels back to the studio", async () => {
      const keep = page.getByRole("switch", { name: m.settingsAppearanceStudioOpen() });
      const flip = async () => {
        await button(page, "Settings").click();
        await openSettingsPlace(page, "appearance", { item: "keep-studio-open" });
        await keep.click();
        await button(page, "Back").click();
      };
      await flip();
      await expect(promptInput(page)).toBeVisible();
      await expect(talk(page)).toHaveCount(0);
      await expect(page.locator("[data-side-panel]:visible").first()).toBeVisible();
      await flip();
      await expect(talk(page)).toBeVisible();
      await expect(promptInput(page)).toHaveCount(0);
    });
  } finally {
    await close();
  }
});

test("a card and the side place stand beside each other", async () => {
  test.setTimeout(120_000);
  const { app, page, close } = await open({ problem: false });
  try {
    const card = page.locator("[data-response-card]");
    await expect(card.getByText(STUDIO.question)).toBeVisible();
    await expect(promptInput(page)).toHaveCount(0);
    await button(page, m.shellSidePanels()).click();
    for (const [width, height] of [
      [1440, 900],
      [960, 640],
    ] as const) {
      await resizeWindow(app, page, { width, height });
      await expect
        .poll(async () => {
          const at = await card.boundingBox();
          const side = await place(page).boundingBox();
          return at && side ? at.x + at.width - side.x : null;
        })
        .toBeLessThanOrEqual(0);
    }

    await test.step("over a card that fills the smallest window, the place still opens and closes", async () => {
      await button(page, m.shellSidePanels()).click();
      await expect(place(page)).toHaveCount(0);
      await card.getByRole("button", { name: m.uiCardMaximize() }).click();
      await expect(card.getByRole("button", { name: m.uiCardRestore() })).toBeVisible();
      await button(page, m.shellSidePanels()).click();
      await expect(place(page)).toBeVisible();
      await expect(tab(page, "activity")).toBeVisible();
      await button(page, m.shellSidePanels()).click();
      await expect(place(page)).toHaveCount(0);
    });
  } finally {
    await close();
  }
});

test("the GM says in a few words what it does, and the words open the chat", async () => {
  test.setTimeout(120_000);
  const { page, close } = await open({ question: false, problem: false }, () => (request) => {
    if (!request.isFirstmate) return { held: true };
    // The mark counts as the answer, so the app does not ask the GM a second time.
    return { text: `${ANSWER}\n${emoteMark("salute")}`, afterMs: 4_000 };
  });
  try {
    await talk(page).click();
    await typeInto(promptInput(page), ASK);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(says(page)).toHaveText(m.shellSideGmReading());
    await expect(says(page)).toHaveText(m.shellSideGmAnswered(), { timeout: 30_000 });
    await expect(page.locator("[data-character-frame]")).not.toContainText(ANSWER);
    await pressKey(says(page), "Enter");
    await expect(place(page).getByRole("log")).toContainText(ANSWER);
    await page.keyboard.press("Escape");
    await expect(says(page)).toHaveCount(0);
  } finally {
    await close();
  }
});

test("Find and Settings are icons that say their name and open what they name", async () => {
  test.setTimeout(120_000);
  const { page, close } = await open({ question: false, problem: false });
  try {
    for (const name of [m.shellNavFind(), m.shellTopBarSettings()]) {
      const icon = page.locator("[data-topbar-actions]").getByRole("button", { name, exact: true });
      await expect(icon).toHaveText("");
      await icon.hover();
      await expect(page.locator("[data-icon-label]")).toContainText(name);
    }
    await pressKey(button(page, m.shellNavFind()), "Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await pressKey(button(page, m.shellTopBarSettings()), "Enter");
    await expect(button(page, m.shellTopBarSettings())).toHaveAttribute("aria-current", "page");
  } finally {
    await close();
  }
});
