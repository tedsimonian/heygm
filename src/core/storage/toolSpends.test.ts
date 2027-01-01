import type { FmEvent } from "@shared/events";
import { describe, expect, it } from "vitest";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import { seedProject } from "../workspace/seedProject";
import { openInMemoryDatabase } from "./db";
import { recordToolSpend, toolLabel, toolSpends } from "./toolSpends";
import { UsageStore } from "./usageStore";

const NOW = new Date(2026, 10, 18, 12).getTime();
const DAY = 86_400_000;
const ALL = { period: "30d", scope: "all" } as const;

function record() {
  const db = openInMemoryDatabase();
  const tasks = new TaskService({ db, strict: true });
  const game = seedProject(db, { id: "game", name: "Game", path: "/game" });
  const site = seedProject(db, { id: "site", name: "Site", path: "/site" });
  const usage = new UsageStore(db);
  const task = (title: string, projectId: string) =>
    seedTask(tasks, { id: title, title, repoId: projectId, status: "queued" });
  const call = (
    taskId: string,
    toolName: string,
    tokens: number,
    more: { skill?: string; isError?: boolean; at?: number } = {},
  ) => {
    const event: Extract<FmEvent, { type: "tool_end" }> = {
      type: "tool_end",
      taskId,
      callId: "c",
      toolName,
      isError: more.isError ?? false,
      spend: { tokens, ...(more.skill ? { skill: more.skill } : {}) },
    };
    recordToolSpend(db, event, more.at ?? NOW - 1_000);
  };
  const spent = (taskId: string, input: number, cost?: number) =>
    usage.record({
      taskId,
      model: { provider: "anthropic", id: "m" },
      usage: { input, cacheRead: 9_000, ...(cost ? { cost, costSource: "listed-prices" } : {}) },
      at: NOW - 1_000,
    });
  return { db, usage, game, site, task, call, spent };
}

describe("tools and skills", () => {
  it("sums each tool and skill, the most tokens first, with its part of the task's cost", () => {
    const r = record();
    const task = r.task("Level", r.game.id);
    r.spent(task.id, 1_000, 2);
    r.call(task.id, "Bash", 100);
    r.call(task.id, "bash", 100, { isError: true });
    r.call(task.id, "Read", 500, { skill: "story" });
    const read = toolSpends(r.usage, ALL, NOW);
    expect(read).toMatchObject({ since: "2026-11-18", calls: 3, newTokens: 1_000 });
    // Re-read tokens are not new, so they never dilute a tool's part.
    expect(read.tools).toEqual([
      { name: "read", calls: 1, failed: 0, tokens: 500, cost: 1 },
      { name: "bash", calls: 2, failed: 1, tokens: 200, cost: 0.4 },
    ]);
    expect(read.skills).toEqual([{ name: "story", calls: 1, failed: 0, tokens: 500, cost: 1 }]);
  });

  it("never adds up past the task's cost, and gives no dollars where none are known", () => {
    const r = record();
    const priced = r.task("Priced", r.game.id);
    const unpriced = r.task("Unpriced", r.game.id);
    r.spent(priced.id, 100, 3);
    r.spent(unpriced.id, 100);
    r.call(priced.id, "read", 900);
    r.call(priced.id, "bash", 600);
    r.call(unpriced.id, "grep", 50);
    const cost = Object.fromEntries(
      toolSpends(r.usage, ALL, NOW).tools.map((tool) => [tool.name, tool.cost]),
    );
    expect(cost.grep).toBeNull();
    expect((cost.read ?? 0) + (cost.bash ?? 0)).toBeCloseTo(3);
  });

  it("keeps to the period, the kind of work, one project or one task", () => {
    const r = record();
    const level = r.task("Level", r.game.id);
    const page = r.task("Page", r.site.id);
    r.call(level.id, "read", 10);
    r.call(level.id, "old", 10, { at: NOW - 40 * DAY });
    r.call(page.id, "edit", 10);
    r.call("firstmate", "bash", 10);
    r.call("a-question", "grep", 10);
    const names = (query: Partial<Parameters<typeof toolSpends>[1]>) =>
      toolSpends(r.usage, { ...ALL, ...query }, NOW)
        .tools.map((tool) => tool.name)
        .sort();
    expect(names({})).toEqual(["bash", "edit", "grep", "read"]);
    expect(names({ period: "all" })).toContain("old");
    expect(names({ scope: "task" })).toEqual(["edit", "read"]);
    expect(names({ scope: "firstmate" })).toEqual(["bash"]);
    expect(names({ scope: "other" })).toEqual(["grep"]);
    expect(names({ project: page.projectId ?? undefined })).toEqual(["edit"]);
    expect(names({ task: level.key })).toEqual(["read"]);
  });

  it("answers an empty record", () => {
    expect(toolSpends(record().usage, ALL, NOW)).toMatchObject({
      since: null,
      calls: 0,
      tools: [],
      skills: [],
    });
  });

  it("names one tool the same on every AI client", () => {
    expect(toolLabel("WebSearch")).toBe(toolLabel("web_search"));
    expect(toolLabel("mcp__Blender__renderScene")).toBe("mcp__Blender__renderScene");
  });
});
