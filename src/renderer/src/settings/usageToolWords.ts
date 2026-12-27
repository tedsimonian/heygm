import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import {
  type UsageSummary,
  type UsageTool,
  type UsageUnit,
  usageTokens,
  usageValue,
} from "@shared/usage";
import type { UsageAdvice } from "@shared/usageAdvice";
import { modelName } from "./usageWords";

/**
 * The words of Settings → Usage's Tools and skills and Ways to spend less
 * (docs/usage.md). Pure, as `usageWords` is.
 */

/** The common tools in plain words; every AI client's name for one maps to the same words. */
const TOOL_WORDS: Readonly<Record<string, () => string>> = {
  read: m.settingsUsageToolRead,
  bash: m.settingsUsageToolCommand,
  powershell: m.settingsUsageToolCommand,
  edit: m.settingsUsageToolEdit,
  multi_edit: m.settingsUsageToolEdit,
  notebook_edit: m.settingsUsageToolEdit,
  apply_patch: m.settingsUsageToolEdit,
  write: m.settingsUsageToolWrite,
  grep: m.settingsUsageToolSearch,
  glob: m.settingsUsageToolSearch,
  find: m.settingsUsageToolSearch,
  ls: m.settingsUsageToolSearch,
  web_search: m.settingsUsageToolWeb,
  skill: m.settingsUsageToolSkill,
  agent: m.settingsUsageToolHelper,
  task: m.settingsUsageToolHelper,
};

/** A tool as a person reads it: its plain words, or its own name made readable. */
export function toolName(name: string): string {
  const words = Object.hasOwn(TOOL_WORDS, name) ? TOOL_WORDS[name] : undefined;
  if (words) return words();
  const connected = /^mcp__(.+?)__(.+)$/.exec(name);
  if (connected?.[1] && connected[2]) return `${readable(connected[2])} · ${connected[1]}`;
  return readable(name);
}

function readable(name: string): string {
  const words = name.replace(/[_-]+/g, " ").trim();
  return words ? words[0]?.toLocaleUpperCase() + words.slice(1) : name;
}

/** Tools that read the same to a person are one row, the most of the unit shown first. */
export function toolRows(tools: readonly UsageTool[], unit: UsageUnit): UsageTool[] {
  const rows = new Map<string, UsageTool>();
  for (const tool of tools) {
    const name = toolName(tool.name);
    const row = rows.get(name);
    rows.set(
      name,
      row
        ? {
            name,
            calls: row.calls + tool.calls,
            failed: row.failed + tool.failed,
            tokens: row.tokens + tool.tokens,
            cost: row.cost === null ? tool.cost : row.cost + (tool.cost ?? 0),
          }
        : { ...tool, name },
    );
  }
  return sortedTools([...rows.values()], unit);
}

/** The most of the unit shown first; one with no value in it last. */
export function sortedTools(tools: readonly UsageTool[], unit: UsageUnit): UsageTool[] {
  const value = (tool: UsageTool) => toolValue(tool, unit) ?? -1;
  return [...tools].sort((a, b) => value(b) - value(a) || b.tokens - a.tokens);
}

export function toolValue(tool: UsageTool, unit: UsageUnit): number | null {
  return unit === "usd" ? tool.cost : tool.tokens;
}

export function toolCalls(tool: UsageTool): string {
  const calls = formatNumber(tool.calls);
  return tool.failed > 0
    ? m.settingsUsageToolCallsFailed({ calls, failed: formatNumber(tool.failed) })
    : m.settingsUsageToolCalls({ calls });
}

export function percent(share: number): string {
  if (share > 0 && share < 0.01) return "<1";
  return formatNumber(Math.round(share * 100));
}

/** Under the total, once re-reads are at least half of the tokens: what they are. */
export function rereadLine(summary: UsageSummary): string | null {
  const all = usageValue(summary.total, "tokens") ?? 0;
  const share = all > 0 ? summary.total.tokens.cacheRead / usageTokens(summary.total) : 0;
  return share >= 0.5 ? m.settingsUsageReread({ percent: percent(share) }) : null;
}

export type AdviceAction = "models" | "tools" | "cost-limit" | "ask";

/** One piece of advice as the tab prints it, with the buttons that act on it. */
export function adviceWords(advice: UsageAdvice): {
  title: string;
  note: string;
  actions: { action: AdviceAction; label: string }[];
  /** What Ask the GM puts in the message box, for the person to send. */
  draft?: string;
} {
  switch (advice.kind) {
    case "model":
      return {
        title: m.settingsUsageAdviceModel({ model: modelName(advice.model) }),
        note: m.settingsUsageAdviceModelNote(),
        actions: [{ action: "models", label: m.settingsUsageAdviceModelAction() }],
      };
    case "task":
      return {
        title: m.settingsUsageAdviceTask({ task: advice.task.title }),
        note: m.settingsUsageAdviceTaskNote(),
        actions: [
          { action: "tools", label: m.settingsUsageAdviceTaskTools() },
          { action: "cost-limit", label: m.settingsUsageAdviceTaskLimit() },
        ],
      };
    case "firstmate":
      return {
        title: m.settingsUsageAdviceChat(),
        note: m.settingsUsageAdviceChatNote(),
        actions: [],
      };
    case "tool":
      return {
        title: m.settingsUsageAdviceTool({ tool: toolName(advice.tool) }),
        note: m.settingsUsageAdviceToolNote(),
        actions: [{ action: "ask", label: m.settingsUsageAdviceAsk() }],
        draft: m.settingsUsageAdviceToolDraft({ tool: toolName(advice.tool) }),
      };
    case "failing":
      return {
        title: m.settingsUsageAdviceFailing({ tool: toolName(advice.tool) }),
        note: m.settingsUsageAdviceFailingNote({
          failed: formatNumber(advice.failed),
          calls: formatNumber(advice.calls),
        }),
        actions: [{ action: "ask", label: m.settingsUsageAdviceAsk() }],
        draft: m.settingsUsageAdviceFailingDraft({ tool: toolName(advice.tool) }),
      };
  }
}
