import { describe, expect, it } from "vitest";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { renderWake, type TypedWake } from "./wakes";

fakeStudioTimersEachTest();

// The person's "the stuck-run wake": a heavy run quiet for 10 minutes while
// others wait wakes its own helper once (docs/heavy-runs.md, "A quiet run").
describe("a quiet heavy run's wake", () => {
  it("reaches the run's helper once through its task's lane, however often the home sees it", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Run the lab's checks",
      intent: intentOf("Run the lab's checks on the Mac mini"),
    });
    await tick();
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    const prompts = helper.promptCalls.length;
    const hold = "8d1f3a52-6c4e-4b7a-9f20-3e5d7c1b9a64";
    const wake: TypedWake = {
      once: `heavy-run-quiet:mac-mini:${hold}`,
      facts: {
        kind: "heavy-run-quiet",
        label: "Mac mini",
        hold,
        demand: { cpu: 2, memoryBytes: 2_576_980_378 },
        quietMs: 600_000,
        runningMs: 2_520_000,
        waiting: 3,
      },
    };

    h.supervisor.steer.heavyRunQuiet(taskId, wake);
    await tick();
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    h.supervisor.steer.heavyRunQuiet(taskId, wake);
    await tick();

    expect(helper.promptCalls.slice(prompts)).toEqual([renderWake(wake)]);
    expect(
      h.tasks
        .timeline(taskId)
        .filter((event) => event.kind === "steered")
        .map((event) => event.text),
    ).toEqual([renderWake(wake)]);
  });
});
