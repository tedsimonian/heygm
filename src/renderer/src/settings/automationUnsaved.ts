import type { AutomationRule } from "@shared/automation";
import { keepTyped, typedIn } from "../app/typedWords";
import { blankForm, type RuleForm } from "./automationWords";

/**
 * What was typed on a job's page and not saved, kept on this computer:
 * leaving with Escape, Back or a click elsewhere, and closing the window,
 * never lose words. A rule changed since then starts from what it says now.
 */
const boxOf = (rule: AutomationRule | undefined) =>
  `job:${rule ? `${rule.id} ${rule.revision}` : "new"}`;

/** Whether a kept form still has every field this version's form has. */
function isForm(kept: unknown): kept is RuleForm {
  if (typeof kept !== "object" || kept === null) return false;
  const held = kept as Record<string, unknown>;
  return Object.entries(blankForm()).every(
    ([field, blank]) =>
      typeof held[field] === typeof blank && Array.isArray(held[field]) === Array.isArray(blank),
  );
}

export function unsavedOf(rule?: AutomationRule): RuleForm | undefined {
  try {
    const kept: unknown = JSON.parse(typedIn(boxOf(rule)) || "null");
    return isForm(kept) ? kept : undefined;
  } catch {
    return undefined;
  }
}
export const keepUnsaved = (rule: AutomationRule | undefined, form: RuleForm): void =>
  keepTyped(boxOf(rule), JSON.stringify(form));
export const dropUnsaved = (rule: AutomationRule | undefined): void => keepTyped(boxOf(rule), "");
