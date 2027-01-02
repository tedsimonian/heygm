import { test } from "vitest";
import { quietMessagesStory } from "./quietMessages";

/** Earlier tasks in the light look (./quietMessages.ts). */
test("quiet messages brighten to read without changing the cyan mark or layout in light", async () => {
  await quietMessagesStory("light");
});
