import { TASK_TITLE_MAX } from "@shared/taskTitle";
import { describe, expect, it } from "vitest";
import { isPlainJob, plainJobBrief } from "../pi/smallJobPrompt";
import { smallChangeTask } from "./smallChange";

describe("smallChangeTask", () => {
  it("is a plain job that hears the person's words and nothing else", () => {
    const words = `Make the jump higher. ${"It feels heavy. ".repeat(10)}`.trim();
    const { title, intent, shape } = smallChangeTask(words);
    expect(title.length).toBeLessThanOrEqual(TASK_TITLE_MAX);
    const procedure = { delivery: "local-only", rigor: "standard" } as const;
    const task = { shape, intent } as Parameters<typeof isPlainJob>[0];
    expect(isPlainJob(task, procedure)).toBe(true);
    expect(plainJobBrief(intent, ["index.html"])).toBe(words);
    // The game's vision is one line more, so a small change never loses it.
    expect(plainJobBrief(intent, ["game/vision.md"])).toContain("game/vision.md");
  });
});
