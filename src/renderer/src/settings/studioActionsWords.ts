import type { ApprovalMode } from "@shared/approvalMode";
import * as m from "@shared/i18n/messages.generated";

/** Settings → General's Studio actions words (`StudioActionsRow.tsx`, docs/managed-policy.md, "Approval modes"). */

/** A mode's name as a person reads it. */
export function approvalModeWords(mode: ApprovalMode): string {
  switch (mode) {
    case "full":
      return m.settingsStudioActionsFull();
    case "auto":
      return m.settingsStudioActionsAuto();
    case "ask":
      return m.settingsStudioActionsAsk();
  }
}

/** What the picked mode does, in one line under Studio actions. */
export function approvalModeDoes(mode: ApprovalMode): string {
  switch (mode) {
    case "full":
      return m.settingsStudioActionsFullDoes();
    case "auto":
      return m.settingsStudioActionsAutoDoes();
    case "ask":
      return m.settingsStudioActionsAskDoes();
  }
}
