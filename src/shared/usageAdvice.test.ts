import { describe, expect, it } from "vitest";
import {
  EMPTY_USAGE_AMOUNT,
  type UsageAmount,
  type UsageModel,
  type UsageSummary,
  type UsageTask,
  type UsageTool,
  type UsageTools,
} from "./usage";
import { usageAdvice } from "./usageAdvice";

const cost = (usd: number, records = 40): UsageAmount => ({
  ...EMPTY_USAGE_AMOUNT,
  tokens: { input: usd * 1_000, output: 0, cacheRead: 0, cacheWrite: 0 },
  records,
  counted: records,
  priced: records,
  cost: usd,
});

const model = (name: string, usd: number): UsageModel => ({
  id: name,
  provider: "anthropic",
  providerName: "Claude",
  model: name,
  name,
  attribution: "served",
  priceSources: ["claude"],
  amount: cost(usd),
  places: [],
  where: { firstmate: EMPTY_USAGE_AMOUNT, projects: [], other: EMPTY_USAGE_AMOUNT },
});

const summary = (over: Partial<UsageSummary> = {}): UsageSummary => ({
  query: { period: "30d", scope: "all" },
  since: 0,
  at: 1,
  places: [],
  total: cost(10),
  days: [],
  models: [model("Opus", 5), model("Haiku", 5)],
  where: { firstmate: cost(1), projects: [], other: EMPTY_USAGE_AMOUNT },
  finished: 0,
  finishedEver: 0,
  ...over,
});

const tool = (name: string, tokens: number, calls = 30, failed = 0): UsageTool => ({
  name,
  tokens,
  calls,
  failed,
  cost: null,
});

const tools = (list: UsageTool[]): UsageTools => ({
  query: { period: "30d", scope: "all" },
  since: "2026-12-01",
  calls: list.reduce((sum, each) => sum + each.calls, 0),
  tools: list,
  skills: [],
  newTokens: 1_000,
});

const task = (usd: number): UsageTask => ({
  task: { key: "WEB-1", title: "Build the level", project: "Website" },
  createdAt: 0,
  amount: cost(usd),
  reported: { input: 1, output: 1, cacheRead: 1, cacheWrite: 1 },
  costReported: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
});

const kinds = (...args: Parameters<typeof usageAdvice>) =>
  usageAdvice(...args).map((each) => each.kind);

describe("ways to spend less", () => {
  it("names nothing while nothing stands out", () => {
    expect(usageAdvice(summary(), tools([tool("read", 100)]), task(1))).toEqual([]);
  });

  it("names a model, a task or the GM's chat past its share", () => {
    expect(kinds(summary({ models: [model("Opus", 6)] }), null, null)).toEqual(["model"]);
    expect(kinds(summary(), null, task(2.5))).toEqual(["task"]);
    const chat = { firstmate: cost(4), projects: [], other: EMPTY_USAGE_AMOUNT };
    expect(kinds(summary({ where: chat }), null, null)).toEqual(["firstmate"]);
  });

  it("never names the GM's chat when only the chat is selected", () => {
    const only = summary({
      query: { period: "30d", scope: "firstmate" },
      where: { firstmate: cost(10), projects: [], other: EMPTY_USAGE_AMOUNT },
    });
    expect(kinds(only, null, null)).toEqual([]);
  });

  it("says nothing from a handful of records or calls", () => {
    const few = summary({ total: cost(10, 5), models: [model("Opus", 10)] });
    expect(kinds(few, tools([tool("bash", 900, 5, 5)]), task(9))).toEqual([]);
  });

  it("names the tool that fills the conversation, and one that often fails", () => {
    const found = usageAdvice(
      summary(),
      tools([tool("read", 300), tool("bash", 100, 40, 10), tool("edit", 50, 40, 2)]),
      null,
    );
    expect(found).toEqual([
      { kind: "tool", share: 0.3, tool: "read" },
      { kind: "failing", share: 0.1, tool: "bash", failed: 10, calls: 40 },
    ]);
  });

  it("shows three at most, the largest share first", () => {
    const found = usageAdvice(
      summary({
        models: [model("Opus", 9)],
        where: { firstmate: cost(5), projects: [], other: EMPTY_USAGE_AMOUNT },
      }),
      tools([tool("bash", 700, 40, 20)]),
      task(3),
    );
    expect(found.map((each) => each.kind)).toEqual(["model", "tool", "failing"]);
  });
});
