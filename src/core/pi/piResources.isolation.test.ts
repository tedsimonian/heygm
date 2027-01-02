import { createHash } from "node:crypto";
import { expect, it, vi } from "vitest";

// This is an import boundary, not a fake prompt: all prompt builders below are
// real. A reader on Claude or a recorded session must not initialize Pi's SDK.
vi.mock("@earendil-works/pi-coding-agent", () => {
  throw new Error("A prompt-only read initialized Pi's runtime");
});

it("builds and fingerprints the served prompts without loading the Pi runtime", async () => {
  const prompts = await import("./piResources");
  expect(prompts.buildHelperSystemPrompt("claude")).toContain(prompts.helperBackendNote("claude"));
  expect(prompts.buildHelperSystemPrompt("pi")).toContain(prompts.helperBackendNote("pi"));
  expect(prompts.gmPromptSha()).toBe(
    createHash("sha256").update(prompts.buildGmSystemPrompt()).digest("hex"),
  );
  expect(prompts.kindClassifierInstructionSha()).toBe(
    createHash("sha256").update(prompts.buildKindClassifierInstruction()).digest("hex"),
  );
});
