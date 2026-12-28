import { expect, type Locator, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { bindingLabel, type KeyBinding } from "../../src/shared/keyboard";
import { THIS_DESKTOP } from "./desktop";
import { DICTATION_KEY, dictationCap, voiceSettled } from "./dictation";
import { launchApp } from "./launch";
import { promptInput } from "./prompt";
import {
  endRecording,
  keyboardSettings,
  pressWindowKey,
  runFromSearch,
  startRecording,
} from "./windowKeys";

/**
 * Keys drawn as keys (docs/keyboard.md, "Drawn keys"): the message box's hint
 * draws the keys it names, and follows a key changed in Keyboard settings, for
 * the talk key and for the key that goes to the message box, on a preset with single letters. Completion is the
 * screen and what each new key does. No sign-in, personal data or real
 * microphone: with no voice model on disk, a talk key that starts talking
 * offers the download instead.
 */

const TO_MESSAGE = "focus.main-message";
const NEW_KEY: KeyBinding = { key: "F9" };

/** The hint drawn over the empty message box, with its keys. */
const drawnHint = (page: Page) => page.locator("[data-composer-hint]").first();

/** The keys a hint draws, each as its label writes it. */
async function drawnKeys(hint: Locator): Promise<string[]> {
  return hint
    .locator("kbd")
    .evaluateAll((keys) => keys.map((key) => (key.textContent ?? "").trim()));
}

test("the message box draws its keys, and they follow a changed talk key and a changed shortcut", async () => {
  const launched = await launchApp({
    withMockProvider: true,
    voiceModelReady: false,
    keys: "vim",
  });
  const { app, page } = launched;
  const keyboard = keyboardSettings(page);
  const prompt = promptInput(page);
  const offer = page.locator('[data-voice-notice="consent"]');
  const talkKey = page
    .locator('[data-setting="dictation"]')
    .getByRole("button", { name: m.settingsGeneralDictationKey() });
  try {
    await test.step("the hint draws the talk key as a key", async () => {
      await voiceSettled(page);
      await expect.poll(() => drawnKeys(drawnHint(page))).toContain(dictationCap(DICTATION_KEY));
    });

    await test.step("away from the message box, the hint draws the letter that goes to it", async () => {
      await pressWindowKey(app, "Escape");
      await expect(prompt).not.toBeFocused();
      await expect.poll(() => drawnKeys(drawnHint(page))).toEqual(["I"]);
    });

    await test.step("right Shift, picked in Keyboard settings, becomes the talk key", async () => {
      await runFromSearch(app, page, "settings.keyboard");
      await expect(keyboard.section).toBeVisible();
      await talkKey.click();
      await page.keyboard.press("ShiftRight");
      await expect(talkKey).toContainText(dictationCap("ShiftRight"));
      await expect
        .poll(() => page.evaluate(() => window.heygm.settings.getDictation()))
        .toEqual({ enabled: true, key: "ShiftRight" });
    });

    await test.step("a shortcut's new key is saved and shown on its row", async () => {
      await startRecording(page, TO_MESSAGE);
      await pressWindowKey(app, NEW_KEY.key);
      await endRecording(app, page, "Enter");
      await expect(keyboard.keys(TO_MESSAGE).locator("kbd")).toHaveText([
        bindingLabel(NEW_KEY, THIS_DESKTOP.keys),
      ]);
    });

    await test.step("the new key goes to the message box, whose hint draws right Shift", async () => {
      await pressWindowKey(app, NEW_KEY.key);
      await expect(prompt).toBeFocused();
      await expect.poll(() => drawnKeys(drawnHint(page))).toContain(dictationCap("ShiftRight"));
      await expect
        .poll(() => drawnKeys(drawnHint(page)))
        .not.toContain(dictationCap(DICTATION_KEY));
    });

    await test.step("a capital letter typed with right Shift is only a letter", async () => {
      await page.keyboard.down("ShiftRight");
      await page.keyboard.press("A");
      await page.keyboard.up("ShiftRight");
      await expect(prompt).toHaveValue("A");
      await expect(offer).toHaveCount(0);
      await prompt.fill("");
    });

    await test.step("away from the message box, its hint draws the new shortcut", async () => {
      await pressWindowKey(app, "Escape");
      await expect(prompt).not.toBeFocused();
      await expect
        .poll(() => drawnKeys(drawnHint(page)))
        .toEqual([bindingLabel(NEW_KEY, THIS_DESKTOP.keys)]);
      await pressWindowKey(app, NEW_KEY.key);
      await expect(prompt).toBeFocused();
    });

    await test.step("the old talk key does nothing, and right Shift starts talking", async () => {
      await page.keyboard.press(DICTATION_KEY);
      await expect(offer).toHaveCount(0);
      await page.keyboard.press("ShiftRight");
      await expect(offer).toBeVisible();
    });
  } finally {
    await launched.close();
  }
});
