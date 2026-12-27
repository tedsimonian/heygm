import type { InvokeResponse } from "@shared/ipc";
import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import { crewOnTable } from "./crew";
import { openCrewWindow, paint } from "./crewWindow";
import { freshHome } from "./freshHome";

/**
 * The table and its cartridges are pictures, the same in every theme
 * (docs/themes.md): the window round them changes and they do not. Reduced
 * motion holds the table still, so nothing else could change it either.
 */

test("the table keeps its own colors when the theme changes round it", async () => {
  await commands.emulateReducedMotion("reduce");
  const crew = await openCrewWindow();
  crew.arrive();
  await expect.poll(crewOnTable).toBe(1);
  let still = "";
  await expect
    .poll(() => {
      const before = still;
      const now = paint();
      still = now.digest;
      return now.count > 10_000 && still === before;
    })
    .toBe(true);
  const preferences = freshHome()[
    "inf:shell:preferences"
  ] as InvokeResponse<"inf:shell:preferences">;
  for (const theme of ["light", "dark"] as const) {
    crew.bridge.push("inf:shell:preferences", {
      ...preferences,
      appearance: { ...preferences.appearance, theme },
    });
    await expect.poll(() => document.body.dataset.theme).toBe(theme);
    await expect.poll(() => paint().digest).toBe(still);
  }
});
