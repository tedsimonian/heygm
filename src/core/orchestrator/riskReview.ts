import type { RiskDeclaration, RiskDimension } from "@shared/cards";
import { RISK_DIMENSIONS } from "@shared/cards";
import type { Rigor } from "@shared/rigor";
import { RISK_WORDS } from "@shared/risk";
import type { EffectiveTaskPolicies } from "@shared/taskPolicies";
import { isFirstVersion } from "../game/firstVersion";
import type { TaskRecord } from "../storage/taskRecords";

/**
 * The dimensions that hold a merge card for an independent review first
 * (docs/delivery-rigor.md, "A high-risk change is reviewed first"): every one
 * its helper rated high, while no review has passed the change. A care
 * changed on the task to below Careful is the person's answer to that review,
 * so it stands; the project's setting and the care the task was filed with do
 * not, since nobody knew the risk then. After a pass, a later version follows
 * Careful. The first version of a game is held for none: there is no older game
 * for it to break, and the person plays it next.
 */
export function reviewFirstRisks(facts: {
  risk: RiskDeclaration | undefined;
  policies: EffectiveTaskPolicies | null;
  record: Pick<TaskRecord, "shape" | "delivery" | "intent"> | undefined;
}): RiskDimension[] {
  const { risk, policies, record } = facts;
  if (!risk || !policies || record?.delivery?.reviewVerdict === "pass") return [];
  if (record && isFirstVersion(record)) return [];
  const changed = record?.shape?.policies?.rigor;
  if (changed && changed !== "reviewed") return [];
  return RISK_DIMENSIONS.filter((dimension) => risk[dimension].level === "high");
}

/** What the helper reads in place of its merge card, once its review runs or could not start. */
export function reviewFirstWords(
  risks: readonly RiskDimension[],
  outcome: { review: string } | { undone: string },
): string {
  const rated = risks.map((dimension) => RISK_WORDS[dimension].label).join(", ");
  const next =
    "review" in outcome
      ? // i18n-exempt: served to the helper, never shown to a person
        `Review ${outcome.review} reads it now: report under the five headings without pushing, and its findings and verdict reach you. Your own test of that version is its proof: plan and run no live validation unless the user or a finding asks, and after a fix test only what the fix reaches.`
      : // i18n-exempt: served to the helper, never shown to a person
        `The app could not start that review: ${outcome.undone} Report with needs_gm so the GM starts it.`;
  // i18n-exempt: a refusal served to the helper, never shown to a person
  return `you rated this change high on ${rated}, so an independent review passes it before the user is asked to merge. ${next} Keep the rating as it is. The merge card goes up after the pass, or once the user asks for a lower care on this task.`;
}

/**
 * Whether a merge card offers its review button, from the task's policies and
 * its card: below Careful, and only where the person's
 * own click merges it - autonomy off, or a card whose merge declares
 * asks_first. Unknown policies offer nothing. A change that merges on this
 * computer offers it when a dimension is rated above low.
 */
export function reviewCarefullyOffered(facts: {
  autonomy: boolean | undefined;
  rigor: Rigor | undefined;
  asksFirst: boolean;
  /** The rating of a change that merges on this computer; absent for a pull request. */
  local?: { risk: RiskDeclaration | undefined };
}): boolean {
  if (facts.autonomy === undefined || facts.rigor === undefined) return false;
  const { local } = facts;
  if (local && !RISK_DIMENSIONS.some((each) => (local.risk?.[each].level ?? "low") !== "low"))
    return false;
  return facts.rigor !== "reviewed" && (!facts.autonomy || facts.asksFirst);
}
