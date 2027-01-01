import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import { crewOnTable } from "./crew";
import { openCrewWindow, paint } from "./crewWindow";

test("a cancelled crewmate's cartridge leaves the table", async () => {
  await commands.emulateReducedMotion("no-preference");
  const crew = await openCrewWindow();
  await expect.poll(crewOnTable).toBe(0);
  // The empty table, once its pictures have arrived and stand still.
  let empty = 0;
  await expect
    .poll(() => {
      const before = empty;
      empty = paint().count;
      return empty > 10_000 && empty === before;
    })
    .toBe(true);

  crew.arrive();
  await expect.poll(crewOnTable).toBe(1);
  await expect.poll(() => paint().count).not.toBe(empty);

  crew.cancel();
  await expect.poll(crewOnTable).toBe(0);
  await expect.poll(() => paint().count).toBe(empty);
});
