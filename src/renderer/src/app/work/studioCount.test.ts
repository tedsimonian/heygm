import type { Card } from "@shared/cards";
import type { TaskView } from "@shared/tasks";
import { describe, expect, it } from "vitest";
import { card, DECIDE } from "../storeTestKit";
import { finishedFacts, helpersOf, studioCards, workList } from "./studioCount";

const task = (id: string, facts: object = {}) =>
  ({ id, kind: "work", status: "open", tags: [], ...facts }) as unknown as TaskView;
const ids = (rows: readonly { task: TaskView }[]) => rows.map((row) => row.task.id);

describe("the three facts", () => {
  const cards: Card[] = [
    card({ id: "old-news", status: "ready", createdAt: 1 }),
    card({ id: "question", status: "ready", actions: DECIDE, createdAt: 2 }),
    card({ id: "stopped", status: "ready", author: "host", createdAt: 3 }),
    card({ id: "news", status: "ready", createdAt: 4 }),
  ];

  it("counts every card on the stage once, newest first", () => {
    const { asks, problems, news } = studioCards(cards);
    expect(asks.map((each) => each.id)).toEqual(["question"]);
    expect(problems.map((each) => each.id)).toEqual(["stopped"]);
    expect(news.map((each) => each.id)).toEqual(["news", "old-news"]);
  });

  it("holds no news while news comes forward by itself", () => {
    expect(studioCards(cards, false).news).toEqual([]);
  });
});

describe("what Finished counts", () => {
  const seen = { before: 10, opened: ["read"] };
  const note = (id: string, taskId: string, createdAt: number) =>
    card({ id, status: "ready", createdAt, projects: [{ projectId: "p", key: "G-1", taskId }] });
  const going = task("coin", { status: "active", activity: "running" });
  const coin = task("coin", { status: "done", closedAt: 50 });
  const named = (facts: ReturnType<typeof finishedFacts>) => ({
    finished: facts.finished.map((each) => (each.card ?? each.task).id),
    earlier: facts.earlier.map((each) => each.id),
    underway: facts.underway.map((each) => each.id),
  });

  it("holds no note about work that still goes on", () => {
    expect(named(finishedFacts([note("on it", "coin", 20)], [going], seen))).toEqual({
      finished: [],
      earlier: [],
      underway: ["on it"],
    });
  });

  it("keeps a helper's own report, though the helper still works", () => {
    const report = card({ id: "report", status: "ready", author: "crewmate", taskId: "coin" });
    expect(named(finishedFacts([report], [going], seen)).finished).toEqual(["report"]);
  });

  it("counts the work once it ended, and not the note from before", () => {
    expect(named(finishedFacts([note("on it", "coin", 20)], [coin], seen))).toEqual({
      finished: ["coin"],
      earlier: ["on it"],
      underway: [],
    });
  });

  it("counts work once when a card tells how it ended", () => {
    const report = card({ id: "report", status: "ready", author: "crewmate", taskId: "coin" });
    expect(named(finishedFacts([report], [coin], seen)).finished).toEqual(["report"]);
    expect(named(finishedFacts([note("done", "coin", 60)], [coin], seen)).finished).toEqual([
      "done",
    ]);
  });

  it("leaves out what was opened or cleared, parts, and work that is not in the game", () => {
    const tasks = [
      task("read", { status: "done", closedAt: 50 }),
      task("old", { status: "done", closedAt: 9 }),
      task("part", { status: "done", closedAt: 50, parentId: "coin" }),
      task("outside", { status: "done", closedAt: 50, delivery: { unjoined: "waiting" } }),
      task("dropped", { status: "dropped", closedAt: 50 }),
    ];
    expect(finishedFacts([], tasks, seen).finished).toEqual([]);
  });
});

describe("the helpers a fact counts", () => {
  it("keeps the ones at rest apart from the ones at work, as the board does", () => {
    const { working, resting } = helpersOf([
      task("drawing", { status: "active", activity: "running" }),
      task("resting", { status: "active", activity: "idle" }),
      task("queued"),
    ]);
    expect(working.map((each) => each.id)).toEqual(["drawing"]);
    expect(resting.map((each) => each.id)).toEqual(["resting"]);
  });
});

describe("All work", () => {
  it("puts a task under the one word that says what it needs", () => {
    const list = workList(
      [
        task("asks", { status: "active", waitingCardId: "question" }),
        task("stuck", { status: "active" }),
        task("moving", { status: "active", turnRunning: true, activity: "working" }),
        task("queued"),
        task("later", { startPolicy: "on-request" }),
        task("done", { status: "done" }),
        task("outside", { status: "done", delivery: { unjoined: "waiting" } }),
        task("left", { status: "done", delivery: { unjoined: "left" }, closedAt: -1 }),
        task("dropped", { status: "dropped" }),
      ],
      [{ taskId: "stuck" }],
    );
    expect(ids(list.needsYou)).toEqual(["asks"]);
    expect(ids(list.problem)).toEqual(["stuck"]);
    expect(ids(list.waiting)).toContain("queued");
    expect(ids(list.later)).toEqual(["later"]);
    expect(ids(list.notJoined)).toEqual(["outside"]);
    expect(ids(list.finished)).toEqual(["done", "left"]);
    expect(Object.values(list).flat()).toHaveLength(8);
  });

  it("shows one area's work", () => {
    const list = workList([task("draw", { tags: [{ name: "Art" }] }), task("build")], [], "art");
    expect(ids(list.waiting)).toEqual(["draw"]);
  });
});
