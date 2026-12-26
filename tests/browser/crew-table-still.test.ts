import { expect, test } from "vitest";
import { commands } from "vitest/browser";
import { picture } from "../../src/renderer/src/character/cartridge/art";
import { crewOnTable } from "./crew";
import { openCrewWindow, paint } from "./crewWindow";

test("under reduced motion a crewmate appears settled: one still frame", async () => {
  await commands.emulateReducedMotion("reduce");
  const crew = await openCrewWindow();
  await expect.poll(crewOnTable).toBe(0);
  crew.arrive();
  await expect.poll(crewOnTable).toBe(1);
  await expect.poll(() => paint().count).toBeGreaterThan(0);
  // A picture that arrives late is drawn once more; the frame is still after that.
  await picture("shells").image.decode();
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  // Counted in drawing frames, not time: across them nothing on the table moves.
  const first = paint().digest;
  for (let frames = 0; frames < 30; frames++)
    await new Promise((done) => requestAnimationFrame(done));
  expect(paint().digest).toBe(first);
});
