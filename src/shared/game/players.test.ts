import { describe, expect, it } from "vitest";
import { askAgain, changeNotes, noteEnd, noteLines, type PlayerNote } from "./players";

const now = (() => {
  let n = 0;
  return {
    at: "2026-12-28T10:00:00Z",
    round: 2,
    id: () => `n${++n}`,
    ended: (id: string) => (id === "T-1" ? ("fixed" as const) : undefined),
  };
})();
const note = (id: string, more: Partial<PlayerNote> = {}): PlayerNote => ({
  id,
  text: `note ${id}`,
  at: now.at,
  round: 1,
  to: "open",
  ...more,
});

describe("noteLines", () => {
  it("makes one note of each line, without bullets, numbers or empty lines", () => {
    expect(noteLines("- The boat is slow\r\n\n2) Got lost\n• Loved it\n  1. Too dark ")).toEqual([
      "The boat is slow",
      "Got lost",
      "Loved it",
      "Too dark",
    ]);
  });
  it("keeps a line that only begins like a list", () => {
    expect(noteLines("1.5 seconds is too short\n-5 coins is unfair\n3 people quit")).toEqual([
      "1.5 seconds is too short",
      "-5 coins is unfair",
      "3 people quit",
    ]);
  });
  it("counts a line that is there twice once", () => {
    expect(noteLines("Too dark\ntoo  dark")).toEqual(["Too dark"]);
  });
});

describe("changeNotes", () => {
  it("adds notes after the ones there, in the round they were said in", () => {
    const notes = changeNotes([note("a")], { add: "Got lost" }, now);
    expect(notes.map(({ text, round, to }) => [text, round, to])).toEqual([
      ["note a", 1, "open"],
      ["Got lost", 2, "open"],
    ]);
  });
  it("does not add a note that still waits or is worked on, and adds one that was fixed before", () => {
    expect(changeNotes([note("a")], { add: "Note A" }, now)).toHaveLength(1);
    expect(changeNotes([note("a", { taskId: "T-2" })], { add: "Note A" }, now)).toHaveLength(1);
    expect(changeNotes([note("a", { taskId: "T-1" })], { add: "Note A" }, now)).toHaveLength(2);
  });
  it("starts over when the person decides again", () => {
    const [first, second] = changeNotes(
      [note("a", { taskId: "T-1" }), note("b", { taskId: "T-2" })],
      { set: { id: "a", to: "open" } },
      now,
    );
    expect(first).not.toHaveProperty("taskId");
    expect(second?.taskId).toBe("T-2");
  });
});

it("asks again about what was put off, and not about what was left", () => {
  expect(
    askAgain([note("a", { to: "later" }), note("b", { to: "left" })]).map((n) => n.to),
  ).toEqual(["open", "left"]);
});

describe("noteEnd", () => {
  const end = (status: string, closedReason: string | null, delivery: object | null = null) =>
    noteEnd({ status, closedReason, delivery } as Parameters<typeof noteEnd>[0]);
  it("calls a note fixed only once a change was joined to the game", () => {
    expect(end("done", "landed")).toBe("fixed");
    expect(end("done", "merged")).toBe("fixed");
    expect(end("done", "finished", { unjoined: "waiting", landedMode: "merge" })).toBe("fixed");
    expect(end("done", "finished", { unjoined: "waiting" })).toBeUndefined();
  });
  it("says that a helper that only answered added nothing", () => {
    expect(end("done", "answered")).toBe("nothing");
  });
  it("tells stopped work from work that goes on", () => {
    expect(end("done", "finished", { unjoined: "left" })).toBe("stopped");
    expect(end("dropped", "cancelled")).toBe("stopped");
    expect(end("active", null)).toBeUndefined();
    expect(noteEnd(undefined)).toBeUndefined();
  });
});
