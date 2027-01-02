import { describe, expect, it } from "vitest";
import { costsMore } from "./modelPrice";

const PRICES: Record<string, { input: number; output: number }> = {
  "openai-codex/gpt-6.1-sol": { input: 2, output: 10 },
  "openai-codex/gpt-6-luna": { input: 0.1, output: 0.5 },
  "anthropic/claude-opus-5-5": { input: 4, output: 20 },
  "anthropic/claude-sonnet-5-5": { input: 2, output: 10 },
  "github-copilot/dear": { input: 50, output: 50 },
  "my-server/free": { input: 0, output: 0 },
};
const lookup = (provider: string, id: string) => {
  const cost = PRICES[`${provider}/${id}`];
  return cost && { cost };
};
const sol = { provider: "openai-codex", id: "gpt-6.1-sol" };
const more = (to: { provider: string; id: string }, from = sol) => costsMore(from, to, lookup);

describe("costsMore", () => {
  it("reads a subscription's Claude model at Claude's own price", () => {
    expect(more({ provider: "anthropic-claude", id: "claude-opus-5-5" })).toBe(true);
    expect(more({ provider: "anthropic-claude", id: "claude-sonnet-5-5" })).toBe(false);
  });

  it("lets a cheaper model pass", () => {
    expect(more({ provider: "openai-codex", id: "gpt-6-luna" })).toBe(false);
  });

  it("says nothing of a model with no known price, a free one, or Copilot's", () => {
    expect(more({ provider: "anthropic-claude", id: "claude-new" })).toBe(false);
    expect(more(sol, { provider: "my-server", id: "free" })).toBe(false);
    expect(more({ provider: "github-copilot", id: "dear" })).toBe(false);
  });
});
