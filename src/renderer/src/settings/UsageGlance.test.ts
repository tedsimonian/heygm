import {
  EMPTY_USAGE_AMOUNT,
  type UsageAmount,
  type UsageSummary,
  type UsageTasks,
  type UsageTools,
} from "@shared/usage";
import { describe, expect, it } from "vitest";
import { type Breakdown, breakdown } from "./UsageGlance";

const spent = (cost: number): UsageAmount => ({
  ...EMPTY_USAGE_AMOUNT,
  cost,
  records: 1,
  counted: 1,
  priced: 1,
});
const project = (name: string, cost: number) => ({
  project: { id: name, name },
  amount: spent(cost),
  kinds: [],
});
const week = {
  total: spent(10),
  where: {
    firstmate: spent(1),
    projects: [
      project("Little Ferry", 2),
      project("Moth Post", 4),
      project("Snail", 0.5),
      project("Tide", 1.5),
    ],
    other: spent(1),
  },
} as unknown as UsageSummary;
const dearest = {
  tasks: [
    { task: { key: "MOP-1", title: "Draw the lamp shop", project: null }, amount: spent(10) },
  ],
} as unknown as UsageTasks;
const tool = (name: string, cost: number) => ({ name, calls: 1, failed: 0, tokens: 1, cost });
const tools = {
  tools: [tool("grep", 2), tool("glob", 1), tool("read", 4)],
} as unknown as UsageTools;

const rows = (by: Breakdown) =>
  breakdown(by, { week, dearest, tools, unit: "usd", total: 10 }).map(
    ({ name, value }) => [name, value] as const,
  );

describe("where this week's cost went", () => {
  it("names the three largest and gathers the rest, so the rows add up to the week", () => {
    expect(rows("game")).toEqual([
      ["Moth Post", 4],
      ["Little Ferry", 2],
      ["Tide", 1.5],
      ["Everything else", 2.5],
    ]);
  });

  it("leaves out a rest of nothing", () => {
    expect(rows("work")).toEqual([["Draw the lamp shop", 10]]);
  });

  it("counts tools that read the same to a person as one", () => {
    expect(rows("tool").map(([, value]) => value)).toEqual([4, 3, 3]);
  });
});
