import { SMALLEST_WINDOW } from "@shared/smallestWindow";
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { freshHome, subscribed } from "./freshHome";
import { openWindow } from "./window";

/** What stands beside the bar's words is never equally wide, and the words keep to the window's middle. */
test("the bar's words stand in the middle of the window", async () => {
  await openWindow(fakeBridge(subscribed(freshHome())));
  for (const { width, height } of [
    { width: 1440, height: 900 },
    { width: 1200, height: 760 },
    SMALLEST_WINDOW,
  ]) {
    await page.viewport(width, height);
    await expect
      .poll(() => {
        const words = document.querySelector("[data-topbar-nav]")?.getBoundingClientRect();
        return words ? Math.abs(words.left + words.width / 2 - innerWidth / 2) : null;
      })
      .toBeLessThanOrEqual(1);
  }
});
