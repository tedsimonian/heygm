import { NOTE_GOT_IT_LABEL } from "@shared/cardLeave";
import { MERGE_HOLD_REFUSAL, mergeHoldSaid } from "@shared/plainProblem";
import { expect, test } from "vitest";
import { withoutGmHint } from "../overflow";
import { isCardClosedSteer } from "./personWakes";

/**
 * The agents' texts say user, GM and helper. Sessions and cards saved before
 * that say person, GM and helper, and are read the same way.
 */
test("a refused merge saved with the old words gives the same line", () => {
  for (const now of [
    MERGE_HOLD_REFUSAL.helperWorking,
    MERGE_HOLD_REFUSAL.helperWorkingWait,
    MERGE_HOLD_REFUSAL.parked,
    MERGE_HOLD_REFUSAL.personWait("pick a color"),
  ]) {
    const before = now.replace("helper", "helper").replace("the user", "the person");
    expect(before).not.toBe(now);
    expect(mergeHoldSaid(`Cannot merge yet: ${before}`)).toEqual(
      mergeHoldSaid(`Cannot merge yet: ${now}`),
    );
  }
});

test("a saved steer about a closed card is still known", () => {
  expect(isCardClosedSteer('The person closed your card "Pick a color".')).toBe(true);
  expect(isCardClosedSteer(`The person pressed ${NOTE_GOT_IT_LABEL} on your note "Done".`)).toBe(
    true,
  );
  expect(isCardClosedSteer("The person replied on your card.")).toBe(false);
});

test("a hint saved for the GM stays out of a helper's copy", () => {
  const saved =
    "notes.txt\n[GM: you cannot open attached files. If the ask needs this file, start or steer a helper from this message; it gets the copy. Do not ask for the file again.]\nthe end";
  expect(withoutGmHint(saved)).toBe("notes.txt\nthe end");
});
