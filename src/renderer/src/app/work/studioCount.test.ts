import type { Card } from "@shared/cards";
import type { TaskView } from "@shared/tasks";
import { describe, expect, it } from "vitest";
import { card, DECIDE } from "../storeTestKit";
import { helpersOf, studioCards, workList } from "./studioCount";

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
