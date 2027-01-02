import { describe, expect, it } from "vitest";
import { gmStuck } from "./feedbackFromApp";

/**
 * Intent: the person's approved part feedback-when-stuck of an earlier task's
 * plan - the app starts a /feedback task itself only "when the GM's
 * latest turn failed, or its last answer is missing and the app shows 'Your
 * GM may have missed your message'"; "a healthy GM still
 * handles /feedback". The journey and `core.feedback.test.ts` own each
 * stuck case end to end; this owns the messages that say nothing.
 */
describe("whether the GM cannot answer", () => {
  it("says nothing while the newest message still waits for its one retry", () => {
    expect(gmStuck({ failureCardUp: false, newest: { delivery: "retrying" } })).toBe(undefined);
  });

  it("says nothing of a message the person took back", () => {
    expect(
      gmStuck({
        failureCardUp: false,
        newest: { delivery: "unresolved", takenBackAt: 1_765_400_000_000 },
      }),
    ).toBe(undefined);
  });

  it("reads a failed turn before any message", () => {
    expect(gmStuck({ failureCardUp: true, newest: { delivery: "covered" } })).toBe("turn-failed");
  });
});
