import { CLAUDE_PROVIDER_ID, COPILOT_PROVIDER_ID } from "@shared/providers";

type Model = { provider: string; id: string };
type Priced = { cost: { input: number; output: number } };

/** Pi lists Claude's prices under its API provider, not the subscription's. */
const PRICED_AS: Readonly<Record<string, string>> = { [CLAUDE_PROVIDER_ID]: "anthropic" };

/**
 * Whether `to` has a higher list price than `from`, for input or output. A
 * plan spends its allowance in step with these prices, so the dearer model
 * uses more of the person's money or plan for the same work. False when
 * either has no listed price, such as a model on the person's own computer,
 * and for Copilot, whose plan counts requests, not tokens: a price nobody
 * knows is no fact to stop a move on.
 */
export function costsMore(
  from: Model,
  to: Model,
  lookup: (providerId: string, modelId: string) => Priced | undefined,
): boolean {
  const priceOf = (model: Model) => {
    if (model.provider === COPILOT_PROVIDER_ID) return undefined;
    const cost = lookup(PRICED_AS[model.provider] ?? model.provider, model.id)?.cost;
    return cost && (cost.input > 0 || cost.output > 0) ? cost : undefined;
  };
  const was = priceOf(from);
  const now = priceOf(to);
  return Boolean(was && now && (now.input > was.input || now.output > was.output));
}
