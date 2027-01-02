import { workShapeSchema } from "@shared/routingPolicy";
import { TASK_TITLE_MAX } from "@shared/taskTitle";
import { describe, expect, it } from "vitest";
import { isPlainJob, plainJobBrief } from "../pi/smallJobPrompt";
import { tierFor } from "../routing/policy";
import { playerNoteTask, smallChangeTask } from "./smallChange";

describe("smallChangeTask", () => {
  it("is a plain job that hears the person's words, and that a vague wish is the GM's", () => {
    const words = `Make the jump higher. ${"It feels heavy. ".repeat(10)}`.trim();
    const { title, intent, shape } = smallChangeTask(words);
    expect(title.length).toBeLessThanOrEqual(TASK_TITLE_MAX);
    const procedure = { delivery: "local-only", rigor: "standard" } as const;
    const task = { shape, intent } as Parameters<typeof isPlainJob>[0];
    expect(isPlainJob(task, procedure)).toBe(true);
    const brief = plainJobBrief(intent, ["index.html"]);
    expect(brief.startsWith(`${words}\n\n`)).toBe(true);
    expect(brief).toContain("change nothing and do not guess");
    expect(brief.length).toBeLessThan(words.length + 300);
    // The game's vision is one line more, so a small change never loses it.
    expect(plainJobBrief(intent, ["game/vision.md"])).toContain("game/vision.md");
  });

  it("starts on the middle AI, and a fix whose cause must be found keeps its level", () => {
    const level = (shape: unknown) => tierFor(workShapeSchema.parse(shape)).bucket;
    expect(level(smallChangeTask("Make the cactus blue.").shape)).toBe("medium");
    expect(level(playerNoteTask("It froze when I jumped.").shape)).toBe("high");
  });
});
