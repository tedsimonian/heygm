import type { RiskDeclaration, RiskDimension } from "@shared/cards";
import { RISK_DIMENSIONS } from "@shared/cards";
import type { Rigor } from "@shared/rigor";
import { RISK_WORDS } from "@shared/risk";
import type { EffectiveTaskPolicies } from "@shared/taskPolicies";
import type { TaskRecord } from "../storage/taskRecords";

/**
 * The dimensions that hold a merge card for an independent review first
 * (docs/delivery-rigor.md, "A high-risk change is reviewed first"): every one
 * its crewmate rated high, while no review has passed the change. A care
 * changed on the task to below Careful is the captain's answer to that review,
 * so it stands; the project's setting and the care the task was filed with do
 * not, since nobody knew the risk then. After a pass, a later version follows
 * Careful.
 */
export function reviewFirstRisks(facts: {
  risk: RiskDeclaration | undefined;
  policies: EffectiveTaskPolicies | null;
  record: Pick<TaskRecord, "shape" | "delivery"> | undefined;
}): RiskDimension[] {
  const { risk, policies, record } = facts;
  if (!risk || !policies || record?.delivery?.reviewVerdict === "pass") return [];
  const changed = record?.shape?.policies?.rigor;
  if (changed && changed !== "reviewed") return [];
  return RISK_DIMENSIONS.filter((dimension) => risk[dimension].level === "high");
}

/** What the crewmate reads in place of its merge card, once its review runs or could not start. */
export function reviewFirstWords(
  risks: readonly RiskDimension[],
  outcome: { review: string } | { undone: string },
): string {
  const rated = risks.map((dimension) => RISK_WORDS[dimension].label).join(", ");
  const next =
    "review" in outcome
      ? // i18n-exempt: served to the crewmate, never shown to a person
        `Review ${outcome.review} reads it now: report under the five headings without pushing, and its findings and verdict reach you.`
      : // i18n-exempt: served to the crewmate, never shown to a person
        `The app could not start that review: ${outcome.undone} Report with needs_firstmate so the first mate starts it.`;
  // i18n-exempt: a refusal served to the crewmate, never shown to a person
  return `you rated this change high on ${rated}, so an independent review passes it before the captain is asked to merge. ${next} Keep the rating as it is. The merge card goes up after the pass, or once the captain asks for a lower care on this task.`;
}

/**
 * Whether a merge card offers its review button, from the task's policies and
 * its card (INF-562, INF-11293): below Careful, and only where the captain's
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
