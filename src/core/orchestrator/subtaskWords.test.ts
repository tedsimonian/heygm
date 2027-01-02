/**
 * A sub-task's brief carries only the person's words for it (an earlier task
 * friction 5, the person's checked improvement "A sub-task's brief carries
 * only your words for it; an inherited override shows as a labeled fact").
 * The audit found a bedtime instruction about merging one task opening the
 * briefs of two unrelated checks as "the user's words, verbatim". Each case
 * drives the GM's door - spawn_helper's intent at the tool
 * boundary, then intake - and reads what the helper was served.
 */

import { inheritedOverrideWords } from "@shared/holds";
import { describe, expect, it, vi } from "vitest";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
} from "../../../tests/helpers/studioHarness";
import { alreadyAllowed } from "../tasks/alreadyAllowed";
import { NO_WORDS_FOR_THIS_TASK, parseSpawnIntent } from "./intentBrief";

fakeStudioTimersEachTest();

const BEDTIME =
  "i'm going to bed. i want the sign-in fix autonomously merged without asking for me. if it runs into some problem, you need to drive it forward.";
const CHECK_GOAL =
  "Run the sign-in journey on untouched main and report whether its failure also happens there.";

describe("a sub-task's brief", () => {
  it("opens a step the GM started with no words of the person's as such, its goal standing in", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    await h.supervisor.intake.commission({
      title: "Check the sign-in journey on main",
      intent: parseSpawnIntent({ goal: CHECK_GOAL }),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    const brief = helper.promptCalls[0] ?? "";
    expect(brief.startsWith(`${NO_WORDS_FOR_THIS_TASK}\n\nGoal: ${CHECK_GOAL}\n`)).toBe(true);
    expect(brief).not.toContain("The user's words, verbatim");
  });

  it("shows an override standing on the task it is part of as a labeled inherited fact that passes no hold here", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const parent = h.supervisor.intake.plan({
      title: "Fix the sign-in check",
      intent: intentOf("fix the sign-in check"),
    });
    expect(
      h.supervisor.overrides.declareOverride(parent.id, {
        words: BEDTIME,
        holds: ["asks-first"],
        until: "task",
      }).ok,
    ).toBe(true);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Check the sign-in journey on main",
      intent: parseSpawnIntent({ goal: CHECK_GOAL }),
      parent: parent.key,
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    const brief = helper.promptCalls[0] ?? "";
    const override = h.tasks.get(parent.id)?.delivery?.override;
    if (!override) throw new Error("the parent's override was not recorded");
    expect(brief).toContain(
      inheritedOverrideWords(override, { key: parent.key, title: "Fix the sign-in check" }),
    );
    expect(brief.startsWith(NO_WORDS_FOR_THIS_TASK)).toBe(true);
    expect(brief).not.toContain("The user's words, verbatim");
    const child = h.tasks.get(taskId);
    if (!child) throw new Error("the sub-task was not recorded");
    expect(alreadyAllowed(h.tasks, child).override).toBeUndefined();
  });

  it("still opens with the person's own words when they asked for the task", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    await h.supervisor.intake.commission({
      title: "Check the sign-in journey on main",
      intent: parseSpawnIntent({ goal: CHECK_GOAL, user_words: "check whether main fails too" }),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    expect(helper.promptCalls[0]).toMatch(
      /^The user's words, verbatim - [^\n]*\ncheck whether main fails too\n\nGoal: /,
    );
  });
});
