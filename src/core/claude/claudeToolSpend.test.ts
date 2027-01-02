import { describe, expect, it } from "vitest";
import { createNormalizerState, gmEventsFromClaudeMessage } from "./claudeEvents";

/**
 * How Claude's calls are sized (docs/usage.md, "Tools and skills"). The
 * client answers its Skill tool with one short line and sends the skill's
 * text in a message of its own right after, as captured from the real client.
 */
const use = (id: string, name: string, input: unknown) => ({
  type: "assistant",
  message: { content: [{ type: "tool_use", id, name, input }] },
});
const answer = (id: string, content: string) => ({
  type: "user",
  message: { content: [{ type: "tool_result", tool_use_id: id, content }] },
});
const skillText = (text: string) => ({
  type: "user",
  isSynthetic: true,
  message: { content: [{ type: "text", text }] },
});

function ends(messages: unknown[]) {
  const state = createNormalizerState();
  return messages.map((message) =>
    gmEventsFromClaudeMessage(message, "t", state).events.flatMap((event) =>
      event.type === "tool_end" ? [event] : [],
    ),
  );
}

describe("a Claude tool call's size", () => {
  it("is on the call's end", () => {
    const [, end] = ends([use("a", "Read", { file_path: "x" }), answer("a", "y".repeat(400))]);
    expect(end?.[0]?.spend?.tokens).toBeGreaterThanOrEqual(100);
  });

  it("counts an opened skill's text, which comes after the call's answer", () => {
    const [, held, end] = ends([
      use("a", "Skill", { skill: "story" }),
      answer("a", "Launching skill: story"),
      skillText("z".repeat(4_000)),
    ]);
    expect(held).toEqual([]);
    expect(end?.[0]).toMatchObject({ toolName: "Skill", spend: { skill: "story" } });
    expect(end?.[0]?.spend?.tokens).toBeGreaterThan(1_000);
  });

  it("still ends a skill call whose text never comes", () => {
    const [, , end] = ends([
      use("a", "Skill", { skill: "story" }),
      answer("a", "Launching skill: story"),
      { type: "result", subtype: "success" },
    ]);
    expect(end?.map((event) => event.toolName)).toEqual(["Skill"]);
  });
});
