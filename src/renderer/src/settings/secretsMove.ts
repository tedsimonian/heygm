import * as m from "@shared/i18n/messages.generated";
import { SECRETS_STUDIO_OFF_WORDS } from "@shared/secrets";
import { mainMessageRefusal } from "../app/composer";
import { type ShellState, useShellStore } from "../app/store";

/**
 * Why Move from another tool cannot start, from Settings or its command:
 * where no helper's use that needs a new approval can be allowed, the move
 * the helper would make cannot run, as every move needs one (docs/secrets.md, "On a computer that cannot confirm you").
 */
export function secretsMoveRefusal(s: Pick<ShellState, "secretsStudioOff">): string | null {
  return s.secretsStudioOff ? SECRETS_STUDIO_OFF_WORDS.note : null;
}

/**
 * Settings → Secrets' Move from another tool, and the command of the same
 * name (a plan, piece 2; docs/secrets.md, "Bringing secrets from
 * another tool"): home, with the message box starting the ask to the
 * GM and the caret after it, for the person to name the tool. The
 * GM starts the helper that moves them; nothing is sent from here.
 * Refused, as Go to the main message is, while the box is held. Returns
 * whether it started.
 */
export function startSecretsMove(): boolean {
  const shell = useShellStore.getState();
  if (secretsMoveRefusal(shell) !== null || mainMessageRefusal(shell) !== null) return false;
  shell.focusMainMessage();
  shell.beginDraft(m.settingsSecretsMoveDraft());
  return true;
}
