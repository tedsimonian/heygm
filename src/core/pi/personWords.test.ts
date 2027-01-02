import { expect, it } from "vitest";
import { oldNameRefusal } from "./personWords";

it.each([
  ["and the person asked for it a little quieter.", '"you"'],
  ["<p>As <b>the person</b> wanted</p>", '"you"'],
  ["Waits for the person’s approval", '"you"'],
  ["The GM chose this", '"the GM"'],
  ["the helper has decided", "the art guy"],
])("sends back %s", (text, say) => {
  expect(oldNameRefusal(text)).toContain(say);
});

it.each([
  "You asked for it a little quieter.",
  "The person now walks around the ship.",
  "The person says hello when the boat docks.",
  "Helpers vote someone off the ship.",
  "Person Reef asked for a lantern.",
])("lets a game keep its own people: %s", (text) => {
  expect(oldNameRefusal(text)).toBeUndefined();
});

it("reads what a card says, never the data its picture was given", () => {
  const data = '<script type="application/json">{"why":"the person approves the merge"}</script>';
  expect(oldNameRefusal(`${data}<p>The map of your game.</p>`)).toBeUndefined();
  expect(oldNameRefusal(`${data}<p>the person asked for a map</p>`)).toContain('"you"');
});
