import type { UsageAmount, UsageModel, UsageSummary, UsageTask, UsageTools } from "./usage";
import { usageValue } from "./usage";

/**
 * Settings → Usage's Ways to spend less (docs/usage.md): closed rules over
 * the numbers the tab already read, so it costs no tokens itself. Each names
 * one thing that stands out and its share: how much of the usage it touches,
 * never what changing it would save.
 */
export type UsageAdvice =
  | { kind: "model"; share: number; model: UsageModel }
  | { kind: "task"; share: number; task: UsageTask["task"] }
  | { kind: "firstmate"; share: number }
  | { kind: "tool"; share: number; tool: string }
  | { kind: "failing"; share: number; tool: string; failed: number; calls: number };

/** The most the tab shows. */
export const USAGE_ADVICE_MAX = 3;

/** Too little recorded to say what stands out. */
const MIN_RECORDS = 20;
const MIN_CALLS = 20;
/** Where each thing starts to stand out. */
const MODEL_SHARE = 0.6;
const TASK_SHARE = 0.25;
const FIRSTMATE_SHARE = 0.4;
const TOOL_SHARE = 0.2;
const FAILING_SHARE = 0.2;

export function usageAdvice(
  summary: UsageSummary,
  tools: UsageTools | null,
  dearest: UsageTask | null,
): UsageAdvice[] {
  const advice: UsageAdvice[] = [];
  const unit = summary.total.cost ? "usd" : "tokens";
  const total = usageValue(summary.total, unit) ?? 0;
  const shareOf = (amount: UsageAmount) =>
    total > 0 ? (usageValue(amount, unit) ?? 0) / total : 0;
  if (summary.total.records >= MIN_RECORDS) {
    for (const model of summary.models) {
      const share = shareOf(model.amount);
      if (model.name && share >= MODEL_SHARE) advice.push({ kind: "model", share, model });
    }
    if (dearest && shareOf(dearest.amount) >= TASK_SHARE)
      advice.push({ kind: "task", share: shareOf(dearest.amount), task: dearest.task });
    // With only the conversation selected, all of it is the conversation's.
    const own = shareOf(summary.where.firstmate);
    if (summary.query.scope === "all" && own >= FIRSTMATE_SHARE)
      advice.push({ kind: "firstmate", share: own });
  }
  if (tools && tools.calls >= MIN_CALLS) {
    const top = tools.tools[0];
    const share = top && tools.newTokens > 0 ? top.tokens / tools.newTokens : 0;
    if (top && share >= TOOL_SHARE) advice.push({ kind: "tool", share, tool: top.name });
    const failing = tools.tools
      .filter((tool) => tool.calls >= MIN_CALLS && tool.failed / tool.calls >= FAILING_SHARE)
      .sort((a, b) => b.failed - a.failed)[0];
    if (failing)
      advice.push({
        kind: "failing",
        share: tools.newTokens > 0 ? failing.tokens / tools.newTokens : 0,
        tool: failing.name,
        failed: failing.failed,
        calls: failing.calls,
      });
  }
  return advice.sort((a, b) => b.share - a.share).slice(0, USAGE_ADVICE_MAX);
}
