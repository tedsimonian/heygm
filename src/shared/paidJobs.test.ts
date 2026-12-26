import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAID_JOB_LIMIT,
  paidJobAsks,
  paidJobEstimate,
  paidJobLimitSchema,
} from "./paidJobs";

/**
 * Intent: Ted's approved asset plan (docs/game-assets.md, "Paid jobs") - the
 * person hears the cost, and is asked before every new 3D model, a batch over
 * their limit, and anything whose price nobody knows.
 */
describe("when a paid job asks first", () => {
  const limit = DEFAULT_PAID_JOB_LIMIT;

  it("asks above the limit and not at it", () => {
    expect(paidJobAsks(limit, { kinds: ["sound"], usd: 1, unaskedUsd: 0 })).toEqual({ ask: false });
    expect(paidJobAsks(limit, { kinds: ["sound"], usd: 1.01, unaskedUsd: 0 })).toEqual({
      ask: true,
      because: "over-limit",
    });
  });

  it("counts what was spent without asking, so a batch cut small still asks", () => {
    expect(paidJobAsks(limit, { kinds: ["image"], usd: 0.2, unaskedUsd: 0.9 })).toEqual({
      ask: true,
      because: "over-limit",
    });
  });

  it("asks before a cheap 3D model until the person turns that off", () => {
    const job = { kinds: ["rig", "model"] as const, usd: 0.3, unaskedUsd: 0 };
    expect(paidJobAsks(limit, job)).toEqual({ ask: true, because: "new-model" });
    expect(paidJobAsks({ ...limit, everyModel: false }, job)).toEqual({ ask: false });
  });

  it("always asks when the price is unknown or not a price, even with no limit", () => {
    const none = { usd: null, everyModel: false };
    expect(paidJobAsks(none, { kinds: ["music"], usd: 500, unaskedUsd: 0 })).toEqual({
      ask: false,
    });
    for (const usd of [null, Number.NaN, -1, Number.POSITIVE_INFINITY])
      expect(paidJobAsks(none, { kinds: ["music"], usd, unaskedUsd: 0 }), String(usd)).toEqual({
        ask: true,
        because: "unknown-price",
      });
  });

  it("adds up listed prices, and knows no price for a part it does not list", () => {
    const hero = [
      { service: "tripo", kind: "model", amount: 1 },
      { service: "tripo", kind: "rig", amount: 1 },
      { service: "tripo", kind: "animation", amount: 5 },
    ] as const;
    expect(paidJobEstimate(hero)).toBe(1.05);
    expect(paidJobEstimate([...hero, { service: "tripo", kind: "music", amount: 1 }])).toBeNull();
    expect(paidJobEstimate([{ service: "constructor", kind: "model", amount: 1 }])).toBeNull();
  });

  it("refuses a limit that would read as free", () => {
    for (const usd of [0, -1, 10_001])
      expect(paidJobLimitSchema.safeParse({ usd, everyModel: true }).success, String(usd)).toBe(
        false,
      );
  });
});
