import type { BranchPoint } from "@shared/taskBranches";
import { describe, expect, it } from "vitest";
import { branchLayout, columnX } from "./branchLayout";

const point = (id: string, line: number, from: string[], skipped = 0): BranchPoint => ({
  id,
  line,
  subject: id,
  at: 0,
  from,
  skipped,
});

describe("the branch drawing's layout", () => {
  it("runs a copy's line from the save it started from", () => {
    const { rows, paths } = branchLayout([
      point("lamp", 1, ["boat"]),
      point("sea", 0, ["boat"]),
      point("boat", 0, []),
    ]);
    const start = rows[2];
    const first = rows[0]?.kind === "point" ? rows[0].y : undefined;
    expect(start).toMatchObject({ kind: "point", starts: [1], tip: false });
    const copy = paths.find(({ line }) => line === 1);
    expect(copy?.d.startsWith(`M${columnX(1)} ${first}V`)).toBe(true);
    expect(copy?.d.endsWith(` ${start?.kind === "point" && start.y}H${columnX(0)}`)).toBe(true);
  });

  it("names each line once, at its newest point", () => {
    const { rows } = branchLayout([point("b", 0, ["a"]), point("c", 1, ["a"]), point("a", 0, [])]);
    expect(rows.map((row) => row.kind === "point" && row.tip)).toEqual([true, true, false]);
  });

  it("says how many saves it leaves out, and fades where older ones follow", () => {
    const { rows, paths, height } = branchLayout([point("b", 0, ["a"], 3), point("a", 0, [], 9)]);
    expect(rows.map((row) => (row.kind === "gap" ? row.count : row.point.id))).toEqual([
      "b",
      3,
      "a",
    ]);
    expect(paths.map(({ faint }) => faint)).toEqual([true, true]);
    expect(paths[1]?.d.endsWith(`V${height}`)).toBe(true);
  });

  it("joins a copy's line to the save that took it in", () => {
    const { rows, paths } = branchLayout([
      point("added", 0, ["first", "lamp"]),
      point("lamp", 1, ["first"]),
      point("first", 0, []),
    ]);
    const y = (at: number) => {
      const row = rows[at];
      return row?.kind === "point" ? row.y : undefined;
    };
    const joined = paths.find(({ id }) => id === "added-lamp");
    expect(joined?.line).toBe(1);
    expect(joined?.d.startsWith(`M${columnX(1)} ${y(1)}V`)).toBe(true);
    expect(joined?.d.endsWith(` ${y(0)}H${columnX(0)}`)).toBe(true);
    expect(rows[2]).toMatchObject({ starts: [1] });
  });
});
