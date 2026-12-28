import type { AutomationRule } from "@shared/automation";
import type { RuleForm } from "./automationWords";

/**
 * What was typed on a job's page and not saved, kept while the window is
 * open: leaving with Escape, Back or a click elsewhere never loses words.
 * A rule changed since then starts from what it says now.
 */
const kept = new Map<string, RuleForm>();
const keyOf = (rule: AutomationRule | undefined) => (rule ? `${rule.id} ${rule.revision}` : "new");

export const unsavedOf = (rule?: AutomationRule): RuleForm | undefined => kept.get(keyOf(rule));
export const keepUnsaved = (rule: AutomationRule | undefined, form: RuleForm): void =>
  void kept.set(keyOf(rule), form);
export const dropUnsaved = (rule: AutomationRule | undefined): void =>
  void kept.delete(keyOf(rule));
