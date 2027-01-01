import { expect, it } from "vitest";
import { shortPaths } from "./shortPaths";

it.each([
  ["Read C:\\Users\\me\\data\\crewmates\\b2\\temp\\q7.png", "Read q7.png"],
  ["Read /home/me/game/art/coin.png, then src/boat.js", "Read coin.png, then src/boat.js"],
  ["Open ~/games/frog/index.html", "Open index.html"],
  ["See https://example.com/a/b/c and 1/2/3", "See https://example.com/a/b/c and 1/2/3"],
  ["Drawing the coin", "Drawing the coin"],
])("%s", (said, short) => {
  expect(shortPaths(said)).toBe(short);
});
