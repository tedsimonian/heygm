import type { InvokeResponse } from "@shared/ipc";
import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import { freshHome } from "./freshHome";
import { studioOnTable } from "./studio";
import { openStudioWindow, paint } from "./studioWindow";

/**
 * The table and its cartridges are pictures, the same in every theme
 * (docs/themes.md): the window round them changes and they do not. Reduced
 * motion holds the table still, so nothing else could change it either.
 */

test("the table keeps its own colors when the theme changes round it", async () => {
  await commands.emulateReducedMotion("reduce");
  const studio = await openStudioWindow();
  studio.arrive();
  await expect.poll(studioOnTable).toBe(1);
  let still = "";
  await expect
    .poll(() => {
      const before = still;
      const now = paint();
      still = now.digest;
      return now.count > 10_000 && still === before;
    })
    .toBe(true);
  const preferences = freshHome()["gm:shell:preferences"] as InvokeResponse<"gm:shell:preferences">;
  for (const theme of ["light", "dark"] as const) {
    studio.bridge.push("gm:shell:preferences", {
      ...preferences,
      appearance: { ...preferences.appearance, theme },
    });
    await expect.poll(() => document.body.dataset.theme).toBe(theme);
    await expect.poll(() => paint().digest).toBe(still);
  }
});
