import { expect, type Locator, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { bindingLabel, type KeyBinding } from "../../src/shared/keyboard";
import { THIS_DESKTOP } from "./desktop";
import { DICTATION_KEY, dictationCap, voiceSettled } from "./dictation";
import { launchApp } from "./launch";
import { promptInput } from "./prompt";
import {
  endRecording,
  focusOn,
  keyboardSettings,
  pressWindowKey,
  runFromSearch,
  startRecording,
  typeInto,
} from "./windowKeys";

/**
 * Keys drawn as keys (docs/keyboard.md, "Drawn keys"): the message box's hint
 * draws the keys it names, and follows a key changed in Keyboard settings, for
 * the talk key and for the key that goes to the message box, on a preset with single letters. Completion is the
 * screen and what each new key does. No sign-in, personal data or real
 * microphone: with no voice model on disk, a talk key that starts talking
 * offers the download instead. On the Standard keys, the words typed after a
 * press on Studio reach the box, as its hint says, and a key taken from
 * another command can be given back.
 */

const TO_MESSAGE = "focus.main-message";
const SEARCH = "commands.search";
const NEW_KEY: KeyBinding = { key: "F9" };
const NEW_KEY_DRAWN = bindingLabel(NEW_KEY, THIS_DESKTOP.keys);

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
      await expect(keyboard.keys(TO_MESSAGE).locator("kbd")).toHaveText([NEW_KEY_DRAWN]);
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
      await expect.poll(() => drawnKeys(drawnHint(page))).toEqual([NEW_KEY_DRAWN]);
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

test("on the Standard keys, typing after a press on Studio writes the message, and a taken key can go back", async () => {
  const launched = await launchApp({ withMockProvider: true, keys: "legacy" });
  const { app, page } = launched;
  const keyboard = keyboardSettings(page);
  const prompt = promptInput(page);
  const studio = page.getByRole("button", { name: m.shellNavStudio(), exact: true });
  const without = page.locator(`[data-keyboard-without="${SEARCH}"]`);
  try {
    await test.step("the letters typed on Studio are the message, after the words already there", async () => {
      await studio.click();
      await expect(prompt).not.toBeFocused();
      await typeInto(studio, "Hello there");
      await expect(prompt).toHaveValue("Hello there");
      await studio.click();
      await typeInto(studio, "!");
      await expect(prompt).toHaveValue("Hello there!");
      await prompt.fill("");
    });

    await test.step("Space and a key held with Ctrl or Alt start no message", async () => {
      await studio.click();
      await page.keyboard.press("Space");
      await page.keyboard.press("Alt+q");
      await expect(studio).toBeFocused();
      await expect(prompt).toHaveValue("");
    });

    await test.step("in Settings, a letter on a button stays there", async () => {
      await runFromSearch(app, page, "settings.keyboard");
      await expect(keyboard.section).toBeVisible();
      await focusOn(keyboard.record(TO_MESSAGE));
      await typeInto(keyboard.record(TO_MESSAGE), "x");
      await expect(keyboard.record(TO_MESSAGE)).toBeFocused();
    });

    await test.step("a taken key is drawn in the sentence that says who has it", async () => {
      await startRecording(page, TO_MESSAGE);
      await pressWindowKey(app, "k", ["meta"]);
      await expect(keyboard.verdict(TO_MESSAGE)).toHaveAttribute("data-keyboard-verdict", "moves");
      await expect(keyboard.verdict(TO_MESSAGE).locator("kbd")).toHaveCount(1);
      await endRecording(app, page, "Enter");
    });

    await test.step("after Reset, the command left with no key is named, and gets it back", async () => {
      await keyboard.row(TO_MESSAGE).getByRole("button", { name: /^More/ }).click();
      await page.getByRole("menuitem", { name: m.settingsKeyboardReset(), exact: true }).click();
      await expect(without).toBeVisible();
      await without.getByRole("button", { name: m.settingsKeyboardGiveBack() }).click();
      await expect(without).toHaveCount(0);
      await expect(keyboard.keys(SEARCH).locator("kbd")).not.toHaveCount(0);
    });

    await test.step("two characters of one key are drawn once", async () => {
      await expect(keyboard.keys("cards.next").locator("[data-keyboard-key]")).toHaveCount(1);
    });
  } finally {
    await launched.close();
  }
});
