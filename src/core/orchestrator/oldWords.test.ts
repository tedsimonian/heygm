import { NOTE_GOT_IT_LABEL } from "@shared/cardLeave";
import { MERGE_HOLD_REFUSAL, mergeHoldSaid } from "@shared/plainProblem";
import { expect, test } from "vitest";
import { withoutFirstmateHint } from "../overflow";
import { isCardClosedSteer } from "./captainWakes";

/**
 * The agents' texts say user, GM and helper. Sessions and cards saved before
 * that say captain, first mate and crewmate, and are read the same way.
 */
test("a refused merge saved with the old words gives the same line", () => {
  for (const now of [
    MERGE_HOLD_REFUSAL.crewmateWorking,
    MERGE_HOLD_REFUSAL.crewmateWorkingWait,
    MERGE_HOLD_REFUSAL.parked,
    MERGE_HOLD_REFUSAL.captainWait("pick a color"),
  ]) {
    const before = now.replace("helper", "crewmate").replace("the user", "the captain");
    expect(before).not.toBe(now);
    expect(mergeHoldSaid(`Cannot merge yet: ${before}`)).toEqual(
      mergeHoldSaid(`Cannot merge yet: ${now}`),
    );
  }
});

test("a saved steer about a closed card is still known", () => {
  expect(isCardClosedSteer('The captain closed your card "Pick a color".')).toBe(true);
  expect(isCardClosedSteer(`The captain pressed ${NOTE_GOT_IT_LABEL} on your note "Done".`)).toBe(
    true,
  );
  expect(isCardClosedSteer("The captain replied on your card.")).toBe(false);
});

test("a hint saved for the first mate stays out of a helper's copy", () => {
  const saved =
    "notes.txt\n[First mate: you cannot open attached files. If the ask needs this file, start or steer a crewmate from this message; it gets the copy. Do not ask for the file again.]\nthe end";
  expect(withoutFirstmateHint(saved)).toBe("notes.txt\nthe end");
});
