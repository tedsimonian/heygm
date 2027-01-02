import { describe, expect, it } from "vitest";
import { agreed } from "./agree";

describe("the words typed before something goes for good", () => {
  it("takes the words however they are typed, and nothing else", () => {
    for (const typed of ["I agree", "i agree", "  I   AGREE "]) expect(agreed(typed)).toBe(true);
    for (const typed of ["", " ", "agree", "I agree.", "no"]) expect(agreed(typed)).toBe(false);
  });
});
