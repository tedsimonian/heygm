import { expect, it } from "vitest";
import { billSpread } from "./bills";

it("gives the cheapest and dearest of the five newest bills, and nothing without one", () => {
  expect(billSpread([])).toBeNull();
  expect(billSpread([15.91])).toEqual({ count: 1, low: 15.91, high: 15.91 });
  expect(billSpread([4, 2, 9, 3, 5, 50])).toEqual({ count: 5, low: 2, high: 9 });
});
