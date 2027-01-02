import { describe, expect, it } from "vitest";
import { buildHelperSystemPrompt } from "./piResources";

// The studio is told to rebase onto the working branch when one is set, and
// onto the default branch when it is not.
describe("buildHelperSystemPrompt working branch", () => {
  it("names staging when set and the default branch when unset", () => {
    const unset = buildHelperSystemPrompt();
    expect(unset).toContain("git rebase onto the default branch");
    expect(unset).not.toContain("working branch");
    const set = buildHelperSystemPrompt(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      "staging",
    );
    expect(set).toContain("git rebase onto `staging`, this project's working branch");
    expect(set).toContain("push to `staging`, this project's working branch");
    expect(set).not.toContain("git rebase onto the default branch");
  });
});
