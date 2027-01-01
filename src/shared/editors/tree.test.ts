import { describe, expect, it } from "vitest";
import { linesOf, neighborsOf, pressed, type TreePoint, totalOf, towards } from "./tree";

const point = (id: string, x: number, y: number, links: string[], more = {}): TreePoint => ({
  id,
  key: id,
  value: { cost: 2 },
  x,
  y,
  links,
  start: false,
  ...more,
});
// start - a - b - c, and a longer way round: start - d - e - f - c.
const points = [
  point("start", 0, 0, ["a", "d"], { start: true }),
  point("a", 1, 0, ["b"]),
  point("b", 2, 0, []),
  point("c", 3, 0, ["b", "f"]),
  point("d", 0, 1, ["e"]),
  point("e", 1, 1, ["f", "gone"]),
  point("f", 2, 1, []),
];

describe("a tree of points", () => {
  it("joins two points whichever side names the other, and draws each line once", () => {
    expect(neighborsOf(points).get("b")).toEqual(new Set(["a", "c"]));
    expect(linesOf(points)).toHaveLength(7);
  });

  it("takes a point with the shortest way to it", () => {
    expect(pressed(points, new Set(), "c")).toEqual(new Set(["start", "a", "b", "c"]));
  });

  it("goes on from what is already taken", () => {
    const taken = pressed(points, new Set(), "e");
    expect(taken).toEqual(new Set(["start", "d", "e"]));
    expect(pressed(points, taken, "c")).toEqual(new Set(["start", "d", "e", "f", "c"]));
  });

  it("gives back a point with what hung on it alone", () => {
    const taken = pressed(points, new Set(), "c");
    expect(pressed(points, taken, "b")).toEqual(new Set(["start", "a"]));
    const round = pressed(points, pressed(points, taken, "e"), "d");
    expect(pressed(points, round, "b")).toEqual(new Set(["start", "a", "d", "e", "f", "c"]));
  });

  it("leaves a point nothing leads to", () => {
    const alone = [...points, point("far", 9, 9, [])];
    expect(pressed(alone, new Set(["start"]), "far")).toEqual(new Set(["start"]));
  });

  it("follows a one-way line only the way it leads", () => {
    expect(neighborsOf(points, true).get("b")).toEqual(new Set());
    expect(pressed(points, new Set(), "c", true)).toEqual(new Set());
    expect(pressed(points, new Set(), "f", true)).toEqual(new Set(["start", "d", "e", "f"]));
    expect(linesOf(points, true)).toContainEqual(["c", "b"]);
  });

  it("adds up a field, or one for each point", () => {
    expect(totalOf(points, new Set(["a", "b"]), "cost")).toBe(4);
    expect(totalOf(points, new Set(["a", "b"]), undefined)).toBe(2);
  });

  it("finds the point an arrow key goes to", () => {
    const [start] = points;
    if (!start) throw new Error("no start");
    expect(towards(points, start, [1, 0])?.id).toBe("a");
    expect(towards(points, start, [0, 1])?.id).toBe("d");
    expect(towards(points, start, [-1, 0])).toBeNull();
  });
});
