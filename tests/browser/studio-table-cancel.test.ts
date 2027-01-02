import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import { studioOnTable } from "./studio";
import { openStudioWindow, paint } from "./studioWindow";

test("a cancelled helper's cartridge leaves the table", async () => {
  await commands.emulateReducedMotion("no-preference");
  const studio = await openStudioWindow();
  await expect.poll(studioOnTable).toBe(0);
  // The empty table, once its pictures have arrived and stand still.
  let empty = 0;
  await expect
    .poll(() => {
      const before = empty;
      empty = paint().count;
      return empty > 10_000 && empty === before;
    })
    .toBe(true);

  studio.arrive();
  await expect.poll(studioOnTable).toBe(1);
  await expect.poll(() => paint().count).not.toBe(empty);

  studio.cancel();
  await expect.poll(studioOnTable).toBe(0);
  await expect.poll(() => paint().count).toBe(empty);
});
