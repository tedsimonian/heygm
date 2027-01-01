import { describe, expect, it } from "vitest";
import { answeredSpend, callSpend, contentTokens, PICTURE_TOKENS } from "./toolSpend";

/** What a tool call puts in its conversation (docs/usage.md, "Tools and skills"). */
describe("a tool call's size", () => {
  it("adds what the model wrote to what it read back", () => {
    const started = callSpend("Read", { file_path: "a.ts" });
    const ended = answeredSpend(started, [{ type: "text", text: "x".repeat(4_000) }]);
    expect(ended.tokens - started.tokens).toBe(1_000);
    expect(started.tokens).toBeGreaterThan(0);
  });

  it("counts a picture by its rough size, never by the length of its data", () => {
    expect(contentTokens([{ type: "image", data: "x".repeat(400_000) }])).toBe(PICTURE_TOKENS);
  });

  it("counts nothing for a call with no answer", () => {
    expect(contentTokens(undefined)).toBe(0);
    expect(contentTokens(null)).toBe(0);
  });
});

describe("the skill a call opened", () => {
  it.each([
    ["Skill", { skill: "craft:level-design" }, "level-design"],
    ["Skill", { skill: "level-design" }, "level-design"],
    ["read", { path: "/data/skills/game-map/SKILL.md" }, "game-map"],
    ["Read", { file_path: "C:\\Users\\a\\.claude\\skills\\story\\notes.md" }, "story"],
    ["bash", { command: 'cat "/w/.agents/skills/story/SKILL.md"' }, "story"],
  ])("%s %j is %s", (tool, input, skill) => {
    expect(callSpend(tool, input).skill).toBe(skill);
  });

  it("is never a game's own skills folder", () => {
    expect(callSpend("read", { path: "/game/src/skills/fireball/cast.ts" }).skill).toBeUndefined();
  });
});
