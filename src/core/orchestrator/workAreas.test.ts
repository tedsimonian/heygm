/** Work stands at its area on the home stage: the word the GM filed it under reaches the task's view (docs/studio-stage.md). */
import { describe, expect, it } from "vitest";
import { CHAIN, plannerWithPlanCard } from "../../../tests/helpers/planCards";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import type { TaskRecord } from "../storage/taskRecords";
import { graphFor, type LiveFacts, viewOf } from "../tasks/taskView";

const NO_FACTS: LiveFacts = {
  waits: undefined,
  repo: undefined,
  posture: undefined,
  place: undefined,
  computerMove: undefined,
  startAttempt: undefined,
};

fakeStudioTimersEachTest();

describe("a task's work area", () => {
  it("reaches the task's view, and work under it or found in it stands there too", () => {
    const h = setup(fakeHelper());
    const music = h.supervisor.intake.plan({
      title: "Write the battle music",
      intent: intentOf("write the battle music"),
      shape: { area: "sound" },
    });
    const plain = (title: string, area?: string) =>
      h.supervisor.intake.plan({
        title,
        intent: intentOf(title),
        parent: music.id,
        ...(area ? { shape: { area } } : {}),
      });
    const found = h.tasks.fileFollowup({
      id: "found",
      originId: music.id,
      title: "The drums are too loud",
      goal: "Turn the drums down",
      why: "They drown the melody",
      prompt: "Turn the drums down",
    }).record;
    const areaOf = (id: string) => {
      const record = h.tasks.get(id) as TaskRecord;
      const options = {
        tasks: h.tasks,
        cards: { listOpen: () => [], snapshot: () => [] },
        now: Date.now,
      };
      return viewOf(options, record, graphFor(options, [record]), new Map(), NO_FACTS).area;
    };
    expect(areaOf(music.id)).toBe("sound");
    expect(areaOf(plain("Fade the battle music out").id)).toBe("sound");
    expect(areaOf(plain("Draw the drummer", "art").id)).toBe("art");
    expect(areaOf(found.id)).toBe("sound");
  });

  it("goes with each part of an approved plan", async () => {
    const [first, ...rest] = CHAIN.parts;
    const h = await plannerWithPlanCard({ ...CHAIN, parts: [{ ...first, area: "ui" }, ...rest] });
    h.supervisor.cardActions.act(h.plan.id, "build", "chrome", { answers: [] });
    await tick();
    const started = h.supervisor.startPlan(h.taskId);
    if ("refused" in started) throw new Error(started.refused);
    const areas = started.filed.flatMap((entry) =>
      entry.kind === "part" ? [h.tasks.get(entry.task.id)?.shape?.area] : [],
    );
    expect(areas.filter(Boolean)).toEqual(["ui"]);
  });
});
