import { describe, expect, it } from "vitest";
import { piSessionEvents } from "./piEvents";

/** How Pi's calls are sized (docs/usage.md, "Tools and skills"). */
describe("a Pi tool call's size", () => {
  const start = { type: "tool_execution_start", toolCallId: "c", toolName: "read" };
  const end = {
    type: "tool_execution_end",
    toolCallId: "c",
    toolName: "read",
    isError: false,
    result: { content: [{ type: "text", text: "y".repeat(4_000) }] },
  };

  it("adds its arguments to its answer, and names the skill it opened", () => {
    const translate = piSessionEvents("t");
    translate({ ...start, args: { path: "/s/story/SKILL.md" } });
    const [event] = translate(end);
    expect(event).toMatchObject({ type: "tool_end", spend: { skill: "story" } });
    expect(event?.type === "tool_end" && event.spend?.tokens).toBeGreaterThan(1_000);
  });

  it("is not counted for a call another call made: its answer never reaches the conversation", () => {
    const translate = piSessionEvents("t");
    translate({ ...start, args: {}, parentToolCallId: "outer" });
    const [event] = translate({ ...end, parentToolCallId: "outer" });
    expect(event).not.toHaveProperty("spend");
  });
});
