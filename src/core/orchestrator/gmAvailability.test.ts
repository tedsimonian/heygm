import { describe, expect, it, vi } from "vitest";
import { gmCanServe } from "./gmAvailability";
import type { SeatPause } from "./seat";

const model = { provider: "openrouter", id: "model" };
function fixture() {
  return {
    local: false,
    model,
    available: [model],
    custom: [] as (typeof model)[],
    accounts: [{ accountId: "chosen", models: [model] }],
    flagship: {
      servesGm: () => true,
      resolveAccountId: () => "chosen" as string | undefined,
      pause: () => undefined as SeatPause | undefined,
    },
  };
}

describe("selected GM serving preflight", () => {
  it("qualifies the chosen account's actual model without an inference request", () => {
    expect(gmCanServe(fixture())).toBe(true);
  });
  it.each(["signed_out", "no_headroom", "refused", "client", "unavailable"] as const)(
    "does not welcome a %s account",
    (reason) => {
      const f = fixture();
      f.flagship.pause = () => ({ class: reason });
      expect(gmCanServe(f)).toBe(false);
    },
  );
  it("rejects an empty catalog, unrelated serving account, disabled/role-ineligible provider and missing pinned model", () => {
    const f = fixture();
    expect(gmCanServe({ ...f, available: [] })).toBe(false);
    expect(gmCanServe({ ...f, accounts: [{ accountId: "unrelated", models: [model] }] })).toBe(
      false,
    );
    expect(gmCanServe({ ...f, flagship: { ...f.flagship, servesGm: () => false } })).toBe(false);
    expect(gmCanServe({ ...f, model: { ...model, id: "missing-pin" } })).toBe(false);
    expect(gmCanServe({ ...f, accounts: [{ accountId: "chosen", models: [] }] })).toBe(false);
  });
  it("qualifies an actual custom provider without accounts, but not an unrelated credential", () => {
    const f = fixture();
    f.flagship.resolveAccountId = () => undefined;
    expect(gmCanServe(f)).toBe(false);
    expect(gmCanServe({ ...f, custom: [model] })).toBe(true);
  });
  it("accepts the supported local seat and does not probe a provider", () => {
    const f = fixture();
    const resolve = vi.fn(f.flagship.resolveAccountId);
    expect(
      gmCanServe({
        ...f,
        local: true,
        flagship: { ...f.flagship, resolveAccountId: resolve },
      }),
    ).toBe(true);
    expect(resolve).not.toHaveBeenCalled();
  });
});
