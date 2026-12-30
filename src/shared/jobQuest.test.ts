import { describe, expect, it } from "vitest";
import { emptyStepOf, newestWord, questOf, STORY_LINES } from "./jobQuest";

type Task = Parameters<typeof questOf>[0];
const line = (id: number, at: number, text: string, kind = "progress") =>
  ({ id, at, kind, text }) as Task["activityLog"][number];
const task = (over: Partial<Task>) =>
  ({
    status: "active",
    kind: "work",
    startedAt: 10,
    plan: null,
    activityLog: [],
    blockedBy: [],
    waits: [],
    flags: {},
    children: { total: 0, done: 0 },
    waitingCardId: null,
    ...over,
  }) as unknown as Task;
const said = (steps: ReturnType<typeof questOf>) =>
  steps.map((step) => step.story.map((row) => row.text));

describe("a job's quest list", () => {
  const plan = (states: [string, string, number][]) =>
    ({
      at: 100,
      items: states.map(([label, state, since]) => ({ label, short: label, state, since })),
    }) as Task["plan"];

  it("gives every line to the one step it happened in, newest first", () => {
    const steps = questOf(
      task({
        plan: plan([
          ["Draw the road", "done", 20],
          ["Move the logs", "current", 20],
          ["Add the coin", "next", 1],
        ]),
        activityLog: [line(1, 5, "Began"), line(2, 20, "Road drawn"), line(3, 30, "One log rolls")],
      }),
    );
    expect(steps.map((step) => step.state)).toEqual(["done", "current", "next"]);
    expect(said(steps)).toEqual([["Road drawn", "Began"], ["One log rolls"], []]);
  });

  it("leaves out the app's own steps and the commands the helper ran", () => {
    const row = {
      ...line(1, 20, "Placed on this computer", "dispatched"),
      folded: [line(2, 22, "The road is drawn")],
      actions: [{ at: 21, text: "Ran mkdir -p shots" }],
    } as Task["activityLog"][number];
    const job = task({ plan: plan([["Road", "current", 1]]), activityLog: [row] });
    expect(said(questOf(job))).toEqual([["The road is drawn"]]);
    expect(newestWord(job)?.text).toBe("The road is drawn");
    expect(newestWord(task({}))).toBeNull();
  });

  it("tells that the work joined the game, not which button closed its card", () => {
    const steps = questOf(
      task({
        status: "done",
        activityLog: [
          line(1, 20, 'card "Add the ball?": merge', "card_resolved"),
          line(2, 21, "landed (fast-forward)", "landed"),
        ],
      }),
    );
    expect(said(steps)).toEqual([[], ["landed (fast-forward)"], []]);
  });

  it("keeps a step's story short", () => {
    const [step] = questOf(
      task({
        plan: plan([["Road", "current", 1]]),
        activityLog: Array.from({ length: 20 }, (_, at) => line(at, at + 11, `Line ${at}`)),
      }),
    );
    expect(step?.story).toHaveLength(STORY_LINES);
    expect(step?.story[0]?.text).toBe("Line 19");
  });

  it("shows three plain steps for a job whose helper named none", () => {
    const states = (over: Partial<Task>) => questOf(task(over)).map((step) => step.state);
    expect(states({ startedAt: null, status: "open" })).toEqual(["current", "next", "next"]);
    expect(states({})).toEqual(["done", "current", "next"]);
    expect(states({ status: "done" })).toEqual(["done", "done", "done"]);
  });

  it("says a step is being worked on only while it is", () => {
    const words = (over: Partial<Task>) => {
      const job = task(over);
      return questOf(job).map((step) => emptyStepOf(job, step));
    };
    const held = { state: "idle", reason: "inactive", crashHeld: true } as Task["workPosture"];
    expect(words({ activity: "running" })).toEqual(["empty", "working", "empty"]);
    expect(words({ activity: "interrupted", workPosture: held })).toEqual([
      "empty",
      "paused",
      "empty",
    ]);
    expect(words({ activity: "idle" })).toEqual(["empty", "paused", "empty"]);
    expect(words({ waitingCardId: "card" })).toEqual(["empty", "empty", "empty"]);
    expect(words({ startedAt: null, status: "open" })).toEqual(["empty", "empty", "empty"]);
  });
});
