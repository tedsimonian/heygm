import { describe, expect, it } from "vitest";
import type { TaskRecord } from "../storage/taskRecords";
import { FIRST_VERSION_PAGE } from "./firstVersion";
import { gameBills } from "./gameBills";

const done = (id: string, closedAt: number, more: Partial<TaskRecord> = {}) =>
  ({
    id,
    repoId: "dust",
    status: "done",
    closedReason: "landed",
    closedAt,
    delivery: { mode: "local-only", gameVersions: [{ head: "a", at: 1 }] },
    ...more,
  }) as TaskRecord;
const first = {
  intent: { constraints: [{ kind: "free", text: FIRST_VERSION_PAGE }] },
} as Partial<TaskRecord>;
const spend =
  (bills: Record<string, number>, unpriced: string[] = []) =>
  (id: string) => ({
    usd: bills[id] ?? 0,
    unpriced: unpriced.includes(id) ? 1 : 0,
  });

describe("what a game's work really cost", () => {
  it("keeps the first version apart from the parts, newest first", () => {
    const tasks = [done("first", 1, first), done("jump", 2), done("river", 3)];
    expect(gameBills(tasks, spend({ first: 15.91, jump: 2, river: 6 }))).toEqual([
      { repoId: "dust", first: [15.91], parts: [6, 2] },
    ]);
  });

  it("leaves out what has a price missing, was dropped, goes on or offered no version", () => {
    const tasks = [
      done("half-priced", 1),
      done("free", 2),
      done("dropped", 3, { status: "dropped" }),
      done("open", 4, { status: "active", closedAt: undefined } as Partial<TaskRecord>),
      done("answer", 5, { delivery: { mode: "local-only" } } as Partial<TaskRecord>),
    ];
    const bills = spend({ "half-priced": 3, dropped: 3, open: 3, answer: 3 }, ["half-priced"]);
    expect(gameBills(tasks, bills)).toEqual([]);
  });
});
