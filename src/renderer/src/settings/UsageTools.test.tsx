import * as m from "@shared/i18n/messages.generated";
import { EMPTY_USAGE_AMOUNT, type UsageTool, type UsageTools } from "@shared/usage";
import type { UsageAdvice } from "@shared/usageAdvice";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AdviceList, ToolsBody } from "./UsageTools";
import { percent, toolName, toolRows } from "./usageToolWords";

const tool = (name: string, tokens: number, over: Partial<UsageTool> = {}): UsageTool => ({
  name,
  tokens,
  calls: 2,
  failed: 0,
  cost: null,
  ...over,
});

const tools = (over: Partial<UsageTools> = {}): UsageTools => ({
  query: { period: "30d", scope: "all" },
  since: "2026-12-27",
  calls: 2,
  tools: [tool("read", 500)],
  skills: [],
  newTokens: 1_000,
  ...over,
});

const body = (value: UsageTools | null, failed = false) =>
  renderToStaticMarkup(
    <ToolsBody value={value} failed={failed} unit="tokens" onRetry={() => {}} />,
  );

describe("a tool's name", () => {
  it("is plain words, or its own name made readable", () => {
    expect(toolName("bash")).toBe(m.settingsUsageToolCommand());
    expect(toolName("mcp__blender__render_scene")).toBe("Render scene · blender");
    expect(toolName("show_merge_card")).toBe("Show merge card");
    // A tool may be called what every object has.
    expect(toolName("constructor")).toBe("Constructor");
  });
});

describe("the tool rows", () => {
  it("join tools that read the same, and sort by the unit shown", () => {
    const rows = toolRows(
      [
        tool("read", 500, { cost: 1 }),
        tool("grep", 200, { cost: 2, failed: 1 }),
        tool("glob", 100, { cost: null }),
      ],
      "usd",
    );
    expect(rows).toEqual([
      { name: m.settingsUsageToolSearch(), calls: 4, failed: 1, tokens: 300, cost: 2 },
      { name: m.settingsUsageToolRead(), calls: 2, failed: 0, tokens: 500, cost: 1 },
    ]);
  });
});

describe("Tools and skills", () => {
  it("says counting has not begun, or that the selection has none", () => {
    expect(body(tools({ calls: 0, since: null }))).toContain(m.settingsUsageToolsNoneYet());
    expect(body(tools({ calls: 0 }))).toContain(m.settingsUsageToolsNone());
  });

  it("offers another try when the read fails, and keeps what it has", () => {
    expect(body(null, true)).toContain(m.settingsUsageTryAgain());
    expect(body(tools(), true)).toContain(m.settingsUsageToolRead());
  });

  it("shows eight tools and the rest behind See more", () => {
    const many = Array.from({ length: 9 }, (_, index) => tool(`tool_${index}`, 100 - index));
    const markup = body(tools({ tools: many }));
    expect(markup.match(/data-usage-tool="/g)).toHaveLength(8);
    expect(markup).toContain(m.settingsUsageSeeMore());
  });
});

describe("Ways to spend less", () => {
  const list = (advice: UsageAdvice[], canAsk = true) =>
    renderToStaticMarkup(<AdviceList advice={advice} canAsk={canAsk} onAction={() => {}} />);

  it("says so when nothing stands out", () => {
    expect(list([])).toContain(m.settingsUsageAdviceNone());
  });

  it("gives each thing its share, what it means and what to do", () => {
    const markup = list([
      {
        kind: "model",
        share: 0.72,
        model: {
          id: "x",
          provider: "anthropic",
          providerName: "Claude",
          model: "x",
          name: "Opus",
          attribution: "served",
          priceSources: [],
          amount: EMPTY_USAGE_AMOUNT,
          places: [],
          where: { firstmate: EMPTY_USAGE_AMOUNT, projects: [], other: EMPTY_USAGE_AMOUNT },
        },
      },
      { kind: "task", share: 0.3, task: { key: "G-1", title: "Level", project: null } },
    ]);
    expect(markup).toContain("72%");
    expect(markup).toContain(m.settingsUsageAdviceModel({ model: "Opus" }));
    expect(markup).toContain(m.settingsUsageAdviceTask({ task: "Level" }));
    for (const action of ["models", "tools", "cost-limit"])
      expect(markup).toContain(`data-usage-advice-action="${action}"`);
  });

  it("cannot ask the GM while the message box takes no words", () => {
    const failing = { kind: "failing", share: 0.1, tool: "bash", failed: 5, calls: 20 } as const;
    expect(list([failing])).not.toContain("disabled");
    expect(list([failing], false)).toContain("disabled");
  });

  it("never rounds a small share to nothing", () => {
    expect(percent(0.004)).toBe("<1");
    expect(percent(0.25)).toBe("25");
  });
});
