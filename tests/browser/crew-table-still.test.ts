import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import { crewOnTable } from "./crew";
import { openCrewWindow, paint } from "./crewWindow";

test("under reduced motion a crewmate appears settled: one still frame", async () => {
  await commands.emulateReducedMotion("reduce");
  const crew = await openCrewWindow();
  await expect.poll(crewOnTable).toBe(0);
  crew.arrive();
  await expect.poll(crewOnTable).toBe(1);
  await expect.poll(() => paint().count).toBeGreaterThan(0);
  // Counted in drawing frames, not time: across them nothing on the table moves.
  const first = paint().digest;
  for (let frames = 0; frames < 30; frames++)
    await new Promise((done) => requestAnimationFrame(done));
  expect(paint().digest).toBe(first);
});
