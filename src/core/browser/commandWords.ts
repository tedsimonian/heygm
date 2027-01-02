/**
 * The words a helper reads name its browser by the command it runs
 * (docs/task-browser.md, "What a helper has"): `heygm-browser-axi` in its
 * shell. Every answer, refusal and wake that says how to look again, open a
 * page or stop the browser names the command from here, so the name has
 * one owner.
 */

/** The task browser's command on a helper's search path (docs/axi-commands.md). */
export const BROWSER_COMMAND = "heygm-browser-axi";

export function browserCommand(args?: string): string {
  return `\`${args ? `${BROWSER_COMMAND} ${args}` : BROWSER_COMMAND}\``;
}
