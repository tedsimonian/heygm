import { expect, it } from "vitest";
import { oldNameRefusal } from "./personWords";

it.each([
  ["and the captain asked for it a little quieter.", '"you"'],
  ["<p>As <b>the captain</b> wanted</p>", '"you"'],
  ["Waits for the captain’s approval", '"you"'],
  ["The first mate chose this", '"the GM"'],
  ["the crewmate has decided", "the art guy"],
])("sends back %s", (text, say) => {
  expect(oldNameRefusal(text)).toContain(say);
});

it.each([
  "You asked for it a little quieter.",
  "The captain now walks around the ship.",
  "The captain says hello when the boat docks.",
  "Crewmates vote someone off the ship.",
  "Captain Reef asked for a lantern.",
])("lets a game keep its own people: %s", (text) => {
  expect(oldNameRefusal(text)).toBeUndefined();
});
