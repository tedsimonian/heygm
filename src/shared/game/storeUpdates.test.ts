import { describe, expect, it } from "vitest";
import { GUIDED_STORES } from "./storeGuides";
import { STORE_UPDATES, UPDATE_STEPS } from "./storeUpdates";

describe("an update in each store", () => {
  it.each(GUIDED_STORES)("%s is tried before it is sent, and ends with the way back", (store) => {
    const ids = STORE_UPDATES[store].map(({ id }) => id);
    expect(ids).toEqual(UPDATE_STEPS.filter((id) => ids.includes(id)));
    expect(ids.slice(0, 2)).toEqual(["try", "send"]);
    expect(ids.at(-1)).toBe("back");
  });

  it("opens only the stores' own pages", () => {
    const own =
      /^https:\/\/(?:itch\.io|partner\.steamgames\.com|dev\.epicgames\.com|support\.google\.com)\//;
    for (const step of Object.values(STORE_UPDATES).flat())
      if (step.page) expect(step.page).toMatch(own);
  });
});
