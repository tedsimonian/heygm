import { describe, expect, it } from "vitest";
import { type CenterNode, centerCues } from "./dependencyVisual";

/**
 * An earlier task (recovered from an earlier task's diagnosis): An earlier task was started and
 * idle on its one blocker an earlier task, yet kept its slot because queued
 * an earlier task waited on it. Queued work has no helper, so it makes no chain.
 */
describe("centerCues", () => {
  const node = (
    key: string,
    blockedBy: string[],
    fields: Partial<CenterNode> = {},
  ): CenterNode => ({
    id: key,
    key,
    blockedBy,
    deviceId: null,
    idleDependency: false,
    staffed: true,
    ...fields,
  });
  const blocker = node("PI3-1822", []);
  const waiter = node("PI3-1788", ["PI3-1822"], { idleDependency: true });
  const modeOf = (nodes: CenterNode[]) =>
    centerCues(nodes).find((cue) => cue.waiterId === "PI3-1788")?.mode ?? null;

  it("circles the blocker although queued work waits on the waiter", () => {
    const queued = node("PI3-1789", ["PI3-1788"], { staffed: false });
    expect(centerCues([blocker, waiter, queued])).toEqual([
      {
        waiterId: "PI3-1788",
        mode: "satellite",
        blockerId: "PI3-1822",
        index: 0,
        count: 1,
        arrows: ["PI3-1822"],
      },
    ]);
  });

  it("keeps its slot when a started helper waits on the waiter", () => {
    const started = node("PI3-1789", ["PI3-1788"]);
    expect(modeOf([blocker, waiter, started])).toBe("tether");
  });

  it("keeps its slot while the waiter still works", () => {
    const queued = node("PI3-1789", ["PI3-1788"], { staffed: false });
    expect(modeOf([blocker, { ...waiter, idleDependency: false }, queued])).toBe("tether");
  });
});
