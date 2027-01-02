import { describe, expect, it, vi } from "vitest";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import type { EditorChangedFacts } from "../game/editorWakes";

fakeStudioTimersEachTest();

const saved = (line: string, files = ["data/powers.json"]): { facts: EditorChangedFacts } => ({
  facts: { kind: "editor-changed", editor: "Powers", files, lines: [line], commit: null },
});

// docs/game-notebook.md, "Who hears of a change": each notice once cost a
// finished helper a turn of its own, about $0.03.
describe("a change in the game around a helper", () => {
  it("waits for an idle helper's next turn, its saves of one editor as one notice", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Tune the powers",
      intent: intentOf("Tune the powers"),
    });
    await tick();
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    const prompts = helper.promptCalls.length;

    h.supervisor.steer.programEvent(taskId, saved("Fire Ball (fire): damage 10 → 14"));
    h.supervisor.steer.programEvent(
      taskId,
      saved("Ice Wall (ice): time 2 → 3", ["data/walls.json"]),
    );
    h.supervisor.steer.programEvent(taskId, {
      facts: {
        kind: "game-notebook-changed",
        area: "combat",
        by: "MOTH-2",
        lines: ["sword-damage: 14"],
      },
    });
    await tick();
    expect(helper.promptCalls).toHaveLength(prompts);
    expect(h.inbox.allFor(taskId).map((row) => row.facts)).toMatchObject([
      {
        kind: "editor-changed",
        files: ["data/powers.json", "data/walls.json"],
        lines: ["Fire Ball (fire): damage 10 → 14", "Ice Wall (ice): time 2 → 3"],
      },
      { kind: "game-notebook-changed" },
    ]);

    await h.supervisor.steer.steerHelper(taskId, "Make the jump higher too.");
    await tick();
    expect(helper.promptCalls).toHaveLength(prompts + 1);
    const next = helper.promptCalls.at(-1) ?? "";
    for (const words of ["damage 10 → 14", "time 2 → 3", "sword-damage: 14", "jump higher"])
      expect(next).toContain(words);
    expect(h.inbox.allFor(taskId)).toEqual([]);
  });

  it("starts a turn once the work may go into the game, what waited included", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Tune the powers",
      intent: intentOf("Tune the powers"),
    });
    await tick();
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    const prompts = helper.promptCalls.length;
    h.supervisor.steer.programEvent(taskId, saved("Fire Ball (fire): damage 10 → 14"));
    await tick();
    expect(helper.promptCalls).toHaveLength(prompts);

    vi.spyOn(h.supervisor.helperCards, "openMergeCard").mockReturnValue({ id: "merge" } as never);
    h.supervisor.steer.programEvent(taskId, saved("Ice Wall (ice): time 2 → 3"));
    await tick();
    expect(helper.promptCalls).toHaveLength(prompts + 1);
    expect(helper.promptCalls.at(-1)).toContain("damage 10 → 14");
    expect(helper.promptCalls.at(-1)).toContain("time 2 → 3");
  });

  it("reaches a helper at work at once", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Tune the powers",
      intent: intentOf("Tune the powers"),
    });
    await tick();
    h.supervisor.steer.programEvent(taskId, saved("Fire Ball (fire): damage 10 → 14"));
    await tick();
    expect(helper.steer.mock.calls[0]?.[0]).toContain("damage 10 → 14");
  });
});
