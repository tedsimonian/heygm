import { expect, test } from "vitest";
import { commands } from "vitest/browser";

/**
 * The journeys' GM idle wait (`waitForGmIdle`,
 * tests/e2e/studio.ts) resolves only on an idle the character has drawn: its
 * canvas mounts reading idle before its first frame starts the opening
 * greet, so a journey that took that label for an idle would start before
 * the GM is ready. The startup order is driven explicitly on a
 * stand-in canvas, without depending on a loaded Mac, on a plain Chromium
 * page through `gmIdleReadings` (tests/helpers/journeyHelperPages.ts),
 * where the journey launched the whole app to replace its page.
 */
test("idle wait requires a drawn character after the opening greet", async () => {
  expect(await commands.gmIdleReadings()).toEqual([
    // The helper has read the undrawn idle, but must still be waiting.
    { read: "GM - idle", resolved: false },
    // A drawn greet is not idle either.
    { read: "GM - greet", resolved: false },
    // A drawn idle, on a hidden canvas, resolves it.
    { read: "GM - idle", resolved: true },
  ]);
});

// A character behind a card gives back its canvas's pixels while it cannot be
// seen (docs/renderer.md, "When the figures can be seen"): its 0 x 0 canvas
// has stepped, so its idle resolves the wait as a drawn one does.
test("idle wait takes an idle on a canvas the character gave back while unseen", async () => {
  expect(await commands.gmIdleReadings(true)).toEqual([
    { read: "GM - idle", resolved: false },
    { read: "GM - greet", resolved: false },
    { read: "GM - idle", resolved: true },
  ]);
});
