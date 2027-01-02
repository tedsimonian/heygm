import type { ScriptedCall } from "../../helpers/scriptedCalls";
import { browser, lookingAgain, toolAnswers } from "../browserScript";
import type { Scenario } from "../mockProvider";
import { calledTool, providerMessages } from "../providerRequest";

/**
 * Two helpers on one game (docs/task-browser.md, "A page from the project";
 * task-browser-files.spec.ts). The first opens the page a server already
 * shows; the second writes its own game, tries that same port by another
 * name, then opens its game by its file and photographs it.
 */
export const SERVED_PAGE_MARKER = "look at the served game at ";
export const OWN_FILE_MARKER = "show your own game, never the one at ";
export const SERVED_PAGE_REPORT = "The served game said";
export const OWN_FILE_REPORT = "My own game said";
export const OWN_GAME_TITLE = "Moon game";

function servedStep(body: string): ScriptedCall[] | undefined {
  const url = body.match(/look at the served game at (http:\/\/127\.0\.0\.1:\d+\/)/)?.[1];
  const answers = toolAnswers(providerMessages(body));
  if (!url) return undefined;
  if (answers.length === 0) return [browser("open", url)];
  return [{ name: "report", args: { text: `${SERVED_PAGE_REPORT}: ${answers[0]}` } }];
}

function ownFileStep(body: string): ScriptedCall[] | undefined {
  const url = body.match(/never the one at (http:\/\/localhost:\d+\/)/)?.[1];
  const answers = toolAnswers(providerMessages(body));
  if (!url) return undefined;
  if (answers.length === 0) return [browser("open", url)];
  if (answers.length === 1)
    return [
      {
        name: "bash",
        args: {
          command: `printf '<title>${OWN_GAME_TITLE}</title><h1>${OWN_GAME_TITLE}</h1>' > index.html && heygm-browser-axi open index.html`,
          description: "Write the game and open it",
        },
      },
    ];
  if (answers.length === 2) return [browser("screenshot", "after")];
  return [{ name: "report", args: { text: `${OWN_FILE_REPORT}: ${answers.join("\n---\n")}` } }];
}

export const ownFilePages: Scenario =
  () =>
  ({ body, isGm, wantsStream }) => {
    if (isGm || !wantsStream) return undefined;
    const step = body.includes(OWN_FILE_MARKER)
      ? ownFileStep
      : body.includes(SERVED_PAGE_MARKER)
        ? servedStep
        : undefined;
    if (!step) return undefined;
    const calls = calledTool(body, "report") ? undefined : lookingAgain(body, step);
    return calls ? { calls } : { text: "done" };
  };
