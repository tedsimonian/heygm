import { afterEach, expect, it } from "vitest";
import { keepTyped } from "../app/typedWords";
import { dropUnsaved, keepUnsaved, unsavedOf } from "./automationUnsaved";
import { blankForm } from "./automationWords";

// Intent: a job typed and not saved comes back whole, and a form an older
// version kept with other fields never opens a page it would break.

afterEach(() => dropUnsaved(undefined));

it("gives back the form as it was typed, until it is dropped", () => {
  const typed = { ...blankForm(), prompt: "Read the players' notes", days: [1, 3] };
  keepUnsaved(undefined, typed);
  expect(unsavedOf()).toEqual(typed);
  dropUnsaved(undefined);
  expect(unsavedOf()).toBeUndefined();
});

it.each([
  ["no form", "[]"],
  ["nothing readable", "{"],
  ["a field missing", JSON.stringify({ ...blankForm(), days: undefined })],
  ["a field of another kind", JSON.stringify({ ...blankForm(), alsoTimes: {} })],
])("starts anew from %s", (_, kept) => {
  keepTyped("job:new", kept);
  expect(unsavedOf()).toBeUndefined();
});
