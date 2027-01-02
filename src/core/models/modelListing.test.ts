import {
  catalogDigest,
  familyHeads,
  listedIds,
  newestStarters,
  vanishedFamilies,
} from "@shared/modelListing";
import { describe, expect, it } from "vitest";
import { checkCatalog } from "./catalogChecks";

/**
 * The lean-list rule against the catalogs HeyGM actually meets
 * (docs/model-lists.md): Claude's Sonnet 5.5 catalog, and each
 * Pi provider's catalog shape.
 */

const CLAUDE_CURRENT = [
  "claude-opus-5-5",
  "claude-fable-5-1",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
  "claude-haiku-4-5",
  "claude-sonnet-5",
  "claude-opus-5",
  "claude-fable-5",
  "claude-opus-4-8",
  "claude-opus-4-7",
  "claude-opus-4-6",
  "claude-sonnet-4-6",
];

describe("the rows a catalog gets", () => {
  it("lists Claude's current four and leaves the eight older generations by name", () => {
    expect([...listedIds("anthropic-claude", CLAUDE_CURRENT)].sort()).toEqual([
      "claude-fable-5-1",
      "claude-haiku-5-5",
      "claude-opus-5-5",
      "claude-sonnet-5-5",
    ]);
  });

  it("keeps a model the user kept, whatever generation it is", () => {
    const kept = new Set(["claude-opus-4-8"]);
    expect(listedIds("anthropic-claude", CLAUDE_CURRENT, kept)).toContain("claude-opus-4-8");
    expect(listedIds("anthropic-claude", CLAUDE_CURRENT)).not.toContain("claude-opus-4-8");
  });

  it("lists a starter row even when it is not its family's head", () => {
    const listed = listedIds("xai", ["grok-4.7", "grok-4.8"]);
    expect([...listed].sort()).toEqual(["grok-4.7", "grok-4.8"]);
  });

  it("gives every family of an every-family provider its newest generation", () => {
    const heads = familyHeads("openai-codex", [
      "gpt-5.3-codex-spark",
      "gpt-5.5",
      "gpt-5.6-luna",
      "gpt-5.6-sol",
      "gpt-5.6-terra",
      "gpt-6-astra",
      "gpt-6-luna",
      "gpt-6-sol",
    ]).map((head) => head.id);
    expect(heads.sort()).toEqual([
      "gpt-5.3-codex-spark",
      "gpt-5.5",
      "gpt-5.6-terra",
      "gpt-6-astra",
      "gpt-6-luna",
      "gpt-6-sol",
    ]);
  });

  it("lists OpenRouter's own latest aliases, not its 388 ids", () => {
    const listed = listedIds("openrouter", [
      "anthropic/claude-3-haiku",
      "anthropic/claude-opus-5.5",
      "~anthropic/claude-opus-latest",
      "~x-ai/grok-latest",
      "x-ai/grok-4.20",
    ]);
    expect([...listed].sort()).toEqual(["~anthropic/claude-opus-latest", "~x-ai/grok-latest"]);
  });

  it("lists everything of a provider the table does not name - the user's models.json", () => {
    expect([...listedIds("local-lab", ["a-1", "a-2"])].sort()).toEqual(["a-1", "a-2"]);
  });
});

describe("what a live check fails on", () => {
  it("starts a family on its newest generation, and never fails on one - the Grok 4.7 case", () => {
    const starts = (served: string[]) => Object.fromEntries(newestStarters("xai", served));
    expect(starts(["grok-4.6", "grok-4.7"])).toEqual({ "grok-4.7": ["medium"] });
    const newer = ["grok-4.6", "grok-4.7", "grok-4.8"];
    expect(starts(newer)).toEqual({ "grok-4.8": ["medium"] });
    expect(checkCatalog({ providerId: "xai", served: newer }).failures).toEqual([]);
    // The starter itself may leave once a newer generation is served.
    expect(checkCatalog({ providerId: "xai", served: ["grok-4.8"] }).failures).toEqual([]);
  });

  it("never reads an older generation, a dated id or another variant as the newest", () => {
    const served = ["grok-4.6", "grok-4.7", "grok-4-0709", "grok-4.8-fast", "grok-20270101"];
    expect(Object.fromEntries(newestStarters("xai", served))).toEqual({ "grok-4.7": ["medium"] });
    expect(newestStarters("xai", ["grok-4.6"]).size).toBe(0);
  });

  it("fails a Codex Sol or Terra starter no longer served", () => {
    const served = ["gpt-6-astra", "gpt-6-luna", "gpt-6-sol", "gpt-6.1-sol", "gpt-6.1-terra"];
    expect(checkCatalog({ providerId: "openai-codex", served }).failures).toEqual([]);
    for (const starter of ["gpt-6.1-sol", "gpt-6.1-terra"]) {
      const without = served.filter((id) => id !== starter);
      expect(checkCatalog({ providerId: "openai-codex", served: without }).failures).toContain(
        `Dead default in STARTER_SLOTS["openai-codex"] (no longer served): ${starter}`,
      );
    }
  });

  // GPT-6.2 Sol and Astra (OpenAI, 2026-11-17): the person chose to let
  // pi.dev's overlay bring them. The served ids
  // are pi.dev's Codex list read that day plus the two GPT-6.2 ids a Pro
  // account's own Codex list named, which is what the overlay serves once
  // it describes them.
  it("lists GPT-6.2 Sol and Astra from the overlay and starts Sol and Astra on them", () => {
    const served = [
      "gpt-5.6-luna",
      "gpt-5.6-sol",
      "gpt-5.6-terra",
      "gpt-6-astra",
      "gpt-6-luna",
      "gpt-6-sol",
      "gpt-6.1-sol",
      "gpt-6.1-terra",
      "gpt-6.2-astra",
      "gpt-6.2-sol",
    ];
    expect(Object.fromEntries(newestStarters("openai-codex", served))).toEqual({
      "gpt-6.2-astra": ["premium"],
      "gpt-6.2-sol": ["high"],
      "gpt-6.1-terra": ["medium"],
      "gpt-6-luna": ["low"],
    });
    expect(checkCatalog({ providerId: "openai-codex", served }).failures).toEqual([]);
    // Each newer generation gets its own row beside the one before it.
    const listed = listedIds("openai-codex", served);
    for (const id of ["gpt-6.2-sol", "gpt-6.2-astra", "gpt-6.1-sol", "gpt-6-astra"]) {
      expect(listed).toContain(id);
    }
  });

  // pi.dev's overlay began serving claude-fable-5.2 for Copilot
  // and the live probe failed a merge batch on the 5.1 starter. These are
  // Copilot's ids as that overlay served them.
  it("starts Copilot's Fable on the overlay's Fable 5.2", () => {
    const served = [
      "claude-fable-5",
      "claude-fable-5.1",
      "claude-fable-5.2",
      "claude-haiku-4.5",
      "claude-haiku-5.5",
      "claude-opus-4.8",
      "claude-opus-5",
      "claude-opus-5.5",
      "claude-sonnet-4.6",
      "claude-sonnet-5",
      "claude-sonnet-5.5",
      "gemini-3.8-flash",
      "gemini-4-argon",
      "gemini-4-carbon",
      "gpt-5.3-codex",
      "gpt-5.4-nano",
      "gpt-5.6-luna",
      "gpt-5.6-sol",
      "gpt-5.6-terra",
      "gpt-6-astra",
      "gpt-6-luna",
      "gpt-6-sol",
      "gpt-6.1-sol",
      "gpt-6.1-terra",
      "grok-4.5",
      "grok-4.6",
      "grok-4.7",
      "kimi-k3",
      "mai-code-1.1-flash",
    ];
    expect(Object.fromEntries(newestStarters("github-copilot", served))).toEqual({
      "claude-fable-5.2": ["premium"],
      "claude-opus-5.5": ["high"],
      "claude-sonnet-5.5": ["medium"],
    });
    expect(checkCatalog({ providerId: "github-copilot", served }).failures).toEqual([]);
  });

  // Merge batch #2436: pi.dev's overlay began serving claude-opus-5.6 and claude-sonnet-5.6 for Copilot, and the
  // live probe failed the batch on the Opus 5.5 and Sonnet 5.5 starters. These are Copilot's ids as that overlay
  // served them.
  it("starts Copilot's Opus and Sonnet on the overlay's 5.6 generation", () => {
    const served = [
      "claude-fable-5.1",
      "claude-fable-5.2",
      "claude-haiku-4.5",
      "claude-haiku-5.5",
      "claude-opus-4.8",
      "claude-opus-5.5",
      "claude-opus-5.6",
      "claude-sonnet-4.6",
      "claude-sonnet-5",
      "claude-sonnet-5.5",
      "claude-sonnet-5.6",
      "gemini-4-carbon",
      "gemini-4-hydrogen",
      "gemini-4-neon",
      "gemini-helium",
      "gpt-5.3-codex",
      "gpt-5.4-nano",
      "gpt-5.6-luna",
      "gpt-5.6-sol",
      "gpt-6-astra",
      "gpt-6-luna",
      "gpt-6-sol",
      "gpt-6.1-sol",
      "gpt-6.1-terra",
      "gpt-6.2-astra",
      "gpt-6.2-sol",
      "gpt-6.3-astra",
      "grok-4.5",
      "grok-4.7",
      "kimi-k3.1-pro",
      "mai-code-2",
      "mai-code-2-flash",
    ];
    expect(Object.fromEntries(newestStarters("github-copilot", served))).toEqual({
      "claude-fable-5.2": ["premium"],
      "claude-opus-5.6": ["high"],
      "claude-sonnet-5.6": ["medium"],
    });
    expect(checkCatalog({ providerId: "github-copilot", served }).failures).toEqual([]);
    // Each newer generation gets its own row beside the one before it.
    const listed = listedIds("github-copilot", served);
    for (const id of [
      "claude-opus-5.6",
      "claude-sonnet-5.6",
      "claude-opus-5.5",
      "claude-sonnet-5.5",
    ]) {
      expect(listed).toContain(id);
    }
  });

  // The models HeyGM serves from a Google AI plan's Antigravity offer
  // (with Orchestrators hidden per an earlier task); the three Gemini 4
  // starters follow the person's words on an earlier task, and the Claude models
  // list in no level (person, #982: "default assignments from antigravity
  // should be just the gemini models").
  it("passes Antigravity's offer with its Gemini 4 starters and lists its Claude rows", () => {
    const served = [
      "gemini-4-neon",
      "gemini-4-carbon",
      "gemini-4-hydrogen",
      "claude-opus-5-5",
      "claude-sonnet-5-5",
    ];
    expect(checkCatalog({ providerId: "google-antigravity", served }).failures).toEqual([]);
    expect([...listedIds("google-antigravity", served)].sort()).toEqual([...served].sort());
  });

  it("names a tracked id the catalog no longer serves", () => {
    const served = ["~anthropic/claude-opus-latest", "~x-ai/grok-latest"];
    expect(vanishedFamilies("openrouter", served)).toContain("~openai/gpt-sol-latest");
    expect(vanishedFamilies("openrouter", served)).not.toContain("~x-ai/grok-latest");
    expect(vanishedFamilies("anthropic-claude", CLAUDE_CURRENT)).toEqual([]);
  });

  it("digests the rest: how much is by name only", () => {
    const digest = catalogDigest("anthropic-claude", CLAUDE_CURRENT);
    expect(digest.heads).toHaveLength(4);
    expect(digest.unlisted).toBe(8);
  });
});
