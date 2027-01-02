import { readFileSync } from "node:fs";
import type { GameGenre } from "@shared/game/answers";
import { TASK_TITLE_MAX } from "@shared/taskTitle";
import { describe, expect, it } from "vitest";
import { lintCardShape } from "../pi/cardLint";
import { pictureQuestionsBody } from "../pi/pictureQuestions";
import type { TaskRecord } from "../storage/taskRecords";
import { FIRST_VERSION_PAGE, firstVersionTask, isFirstVersion } from "./firstVersion";
import { smallChangeTask } from "./smallChange";

const game = { name: "Signal Box", folder: "/games/signal-box/game" };

describe("firstVersionTask", () => {
  it("gives the helper the answers' folder and the raced page", () => {
    const { title, intent, shape } = firstVersionTask(game);
    expect(title).toBe("First version of Signal Box");
    const [page] = intent.constraints ?? [];
    expect(page?.text).toContain(FIRST_VERSION_PAGE);
    expect(page?.text).toContain(game.folder);
    expect(shape.skipped_plan_because).toBeTruthy();
    expect(shape.area).toBe("code");
  });

  it("adds what makers of that kind learned only where a card won its race", () => {
    const textOf = (genre?: GameGenre) =>
      firstVersionTask({ ...game, genre }).intent.constraints?.[0]?.text ?? "";
    expect(textOf("racing")).toContain("One car, one looping track");
    expect(textOf("roguelike_survival2d")).toContain("Every run tells a new story");
    expect(textOf("story")).toContain("my words mattered");
    for (const held of ["horror", "farming", "action2d", "puzzle_strategy2d"] as const)
      expect(textOf(held)).toBe(textOf());
  });

  it("is told from the game's later jobs by its page", () => {
    const task = (made: { intent: unknown }) => made as Pick<TaskRecord, "intent">;
    expect(isFirstVersion(task(firstVersionTask(game)))).toBe(true);
    expect(isFirstVersion(task(smallChangeTask("Make the jump higher")))).toBe(false);
  });

  it("asks before it builds", () => {
    expect(FIRST_VERSION_PAGE.indexOf("8 short questions")).toBeLessThan(
      FIRST_VERSION_PAGE.indexOf("Build what they say"),
    );
  });

  it("shows a picture question the card check accepts", () => {
    const [, example = ""] = FIRST_VERSION_PAGE.match(/`(\{"things".*\})`/) ?? [];
    const question = pictureQuestionsBody(example.replace(/<the number of[^>]*>/, "1"));
    const card = {
      title: "Eight questions about your game",
      body: question,
      actions: [
        { id: "build", label: "Build it", default: true },
        { id: "suggestions", label: "Use your suggestions" },
      ],
    };
    expect(question).toContain("<textarea");
    expect(lintCardShape(card as Parameters<typeof lintCardShape>[0])).toBeUndefined();
  });

  it("keeps the answers where later helpers read them", () => {
    const studio = readFileSync("resources/runbooks/game-craft/studio.md", "utf8");
    expect(FIRST_VERSION_PAGE).toContain("Commit game/vision.md");
    expect(FIRST_VERSION_PAGE).toContain("the picture they picked");
    expect(studio).toContain("`game/vision.md`");
  });

  it("shortens a long name so the title fits", () => {
    const { title } = firstVersionTask({ ...game, name: "x".repeat(80) });
    expect(title.length).toBeLessThanOrEqual(TASK_TITLE_MAX);
    expect(title.endsWith("…")).toBe(true);
  });
});
