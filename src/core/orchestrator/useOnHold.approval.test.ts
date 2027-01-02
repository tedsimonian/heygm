import { FULL_ACCESS, type StudioApproval } from "@shared/approvalMode";
import { describe, expect, it } from "vitest";
import type { StudioCore } from "./studioCore";
import { approvalLeftOut } from "./useOnHold";

/**
 * Review an earlier task, under docs/managed-policy.md's "A change is applied
 * at once, whichever way it goes": a conversation the studio's approval no
 * longer fits lets go before its next turn, so its reopen starts under the
 * approval as it is now.
 */
describe("a helper's conversation after the studio's approval changes", () => {
  function core(now: () => StudioApproval) {
    return {
      options: { studioApproval: now },
      facts: { machineOf: () => "local" },
    } as unknown as Pick<StudioCore, "options" | "facts">;
  }
  const RULES = { environment: [], allow: [], soft_deny: ["Never push to main"], hard_deny: [] };
  const AUTO: StudioApproval = { mode: "auto", autoReview: RULES };
  const opened = (backend: "claude" | "pi", approval: StudioApproval) => ({
    id: "task-1",
    backend,
    openedApproval: JSON.stringify(approval),
  });

  it("lets a Claude conversation go when its mode or rules changed, either way", () => {
    expect(
      approvalLeftOut(
        core(() => AUTO),
        opened("claude", FULL_ACCESS),
      ),
    ).toBe(true);
    expect(
      approvalLeftOut(
        core(() => FULL_ACCESS),
        opened("claude", { mode: "ask" }),
      ),
    ).toBe(true);
    expect(
      approvalLeftOut(
        core(() => ({
          mode: "auto",
          autoReview: { ...RULES, hard_deny: ["Never delete a branch"] },
        })),
        opened("claude", AUTO),
      ),
    ).toBe(true);
  });

  it("keeps a Claude conversation whose approval is unchanged", () => {
    expect(
      approvalLeftOut(
        core(() => AUTO),
        opened("claude", AUTO),
      ),
    ).toBe(false);
  });

  // Every model's helper works under every mode, and its
  // instructions name the mode it opened under, so any backend lets go alike.
  it("lets a Pi conversation go when its mode changed, and keeps it when unchanged", () => {
    expect(
      approvalLeftOut(
        core(() => AUTO),
        opened("pi", FULL_ACCESS),
      ),
    ).toBe(true);
    expect(
      approvalLeftOut(
        core(() => AUTO),
        opened("pi", AUTO),
      ),
    ).toBe(false);
  });
});
