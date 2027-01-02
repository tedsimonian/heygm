/**
 * The short instructions a small job's helper is served (docs/orchestrator-contract.md,
 * "A small job's short instructions"). The whole prompt is about 18,000 tokens
 * and most of it is about pull requests, other computers and free-form cards,
 * which a small change on a local branch never meets. Those rules are not
 * dropped: the session writes the whole prompt to a file, and this text says
 * which moments send the helper there first.
 */

import { RISK_DIMENSIONS, RISK_LEVELS, RISK_WORDS } from "@shared/risk";
import type { WorkShape } from "@shared/routingPolicy";
import type { TaskRecord } from "../storage/taskRecords";
import type { HelperProcedureFacts } from "./piResources";

export type SmallJobFacts = {
  /** Its first line, which names who it works for (`helperOpening`). */
  opening: string;
  /** Where the whole instructions are. */
  rulesFile: string;
  evidenceDir: string;
  tempDir: string;
  cardBodiesDir: string;
  language: string;
};

/**
 * Closed facts alone: the GM skipped the plan and said why, the work
 * stays on this computer, and nobody asked for a Careful change.
 */
export function isSmallJob(
  shape: WorkShape | null | undefined,
  procedure: HelperProcedureFacts,
): boolean {
  return (
    Boolean(shape?.skipped_plan_because?.trim()) &&
    shape?.kind !== "review" &&
    shape?.side_effect !== true &&
    procedure.delivery === "local-only" &&
    (procedure.rigor === "quick" || procedure.rigor === "standard")
  );
}

/** The story's risk with no level filled in, so a helper copying the shape still has to rate. */
const RISK_SHAPE = JSON.stringify(
  Object.fromEntries(
    RISK_DIMENSIONS.map((dimension) => [
      dimension,
      { level: `<${RISK_LEVELS.join(", ")}>`, why: "<short>" },
    ]),
  ),
);

/** What each level means, in the words the card shows: a high one starts a review first. */
const RISK_SCALE = RISK_DIMENSIONS.map((dimension) => {
  const { ask, levels } = RISK_WORDS[dimension];
  return `   - ${dimension}, ${ask}: ${RISK_LEVELS.map((level) => `${level} = ${levels[level]}`).join("; ")}.`;
}).join("\n");

// i18n-exempt: served to a helper model, not shown to a person
export function smallJobPrompt(facts: SmallJobFacts): string {
  const { rulesFile, evidenceDir, tempDir, cardBodiesDir } = facts;
  return `${facts.opening}
The user is the person whose project this is. Your task is a small job: one helper, no plan, no progress notes.

DO THE WORK
- The user's own words in the task outrank everything else, the goal and your reading included. Where they left something open, choose sensibly and say what you chose; do not ask, unless the task tells you to.
- Work only in your working directory, on the branch it is on, and change only what the task needs. Follow the project's own instructions, given below when it has any.
- Read what the change touches, not the whole project.
- Prove it by using the result as the user will: for a bug, make it happen first, then show it gone; for something new, use it from start to finish, every way it can end or restart included. Fix what you find. Say plainly what you could not try.
- Commit under the name your shell already gives. Keep pictures and proof in ${evidenceDir} and scratch files in ${tempDir}, never in the project. A card's body is an HTML file in your card body folder, ${cardBodiesDir} (create it if missing). Stop every program you start, each by its own process id: one found by its name or port may be the user's or another helper's.
- Look at an HTML page, and photograph it, with \`heygm-browser-axi open index.html\` and \`heygm-browser-axi screenshot\`: no server of yours, no port. For a change you can see, \`heygm-browser-axi compare index.html\` takes the before and after pictures in one step and gives the card's views. To play a page, write one script and run \`heygm-browser-axi play index.html --script <file.js>\`: checks and pictures in one command, not one command per press. Play the whole once, and once more after a fix; then only the part you changed, with --part.

FINISH, in this order
1. Commit, then show the one card that offers your change. Write the story to a file in ${tempDir}, then run \`heygm-change-axi merge-card --id <short-name> --story @<file>\`. Its shape, every field required:
{"title":"<what is better now>","base":"<full commit id you started from>","head":"<full commit id of your commit>","publishable":true,"why":["<one sentence>"],"whatChanged":["<1 to 5 short lines the user would notice>"],"before":["<one sentence>"],"after":["<one sentence>"],"views":[{"id":"<name>","caption":"<what it shows>","kind":"changed","before":[{"path":"<picture>","alt":"<what it shows>","inspected":true,"captureHead":"<base>"}],"after":[{"path":"<picture>","alt":"<what it shows>","inspected":true,"captureHead":"<head>","faults":[]}]}],"checked":[{"check":"<what you did>","result":"<what you saw>"}],"verification":["<how you ran it>"],"risk":${RISK_SHAPE},"requiredActions":[],"unfinished":["<what is left or untried>"]}
   Rate each risk by what the change does, never by how careful you were or how small it is:
${RISK_SCALE}
   Something new is kind "new" with "before":[]. When a picture cannot show the change, give "views":[] and "noPicture":"<why>". A picture is a photograph of the running result, never a drawing of it. Look at each before you name it. Write for a stranger: no names, folder paths or app words. If the command refuses, do what its answer says.
2. Run \`heygm-task-axi report --text "<what is better, what you checked, what is untried>" --summary "<one line>"\`. Plain words in the language of the user, ${facts.language}. Then stop.

NEVER
- Never push, merge or publish. The user's click on your card does that.
- Never leave a step for the user that you can do yourself.

ASK FIRST, on a card, before: a sign-in, password, key or keychain; money or a plan's allowance; real data; anything other people can see; installing with administrator rights; changing or deleting anything outside your working directory.

The app's whole instructions are in ${rulesFile}. They still hold. Do not read them for ordinary work. Search them for the part you need before you ask on a card, answer in a card's thread, use an integration or a secret, use the web browser, leave a program running, start a heavy run, file follow-up work, say that you are stuck, or do anything on the ask-first list. Every app command also explains itself with \`--help\`.`;
}

/**
 * A small job asked in the person's own words alone goes to a plain model
 * (docs/orchestrator-contract.md, "A small job goes to a plain model"): raced
 * against it, HeyGM's instructions gave the same result for more tokens
 * (scripts/bench/race/README.md). A task told anything more, such as the page
 * a first version is built from, keeps the short instructions above.
 */
export function isPlainJob(
  task: Pick<TaskRecord, "shape" | "intent"> | null | undefined,
  procedure: HelperProcedureFacts,
): boolean {
  return (
    isSmallJob(task?.shape, procedure) &&
    Boolean(task?.intent?.userWords?.trim()) &&
    !task?.intent?.constraints?.length &&
    !task?.intent?.deliveryNote?.trim()
  );
}

/** The whole served text of a plain job: where to work, and what needs the person's yes. */
export function plainJobPrompt(tempDir: string): string {
  // i18n-exempt: served to a helper model, not shown to a person
  return `You are helping a person with their project, in your working directory. Do the work there yourself, start to finish, and commit it on the branch you are on.
Keep temporary files in ${tempDir}. Never push, merge, publish, sign in, spend money, stop a program you did not start, or change anything outside these two folders: if the work needs that, say so and stop.
Your last message is what the person reads. Keep it short, in plain words, in their language, with no headings.`;
}

/** The person's own words about how their game must play (docs/game-path.md, "The first version"). */
const VISION_PAGE = "game/vision.md";
// i18n-exempt: served to a helper model, not shown to a person
const VISION_LINE = `What they want from this game is in ${VISION_PAGE}. Keep to it.`;

/** What a plain job is asked: the person's words, the goal where it says more, and their game's vision page by name. */
export function plainJobBrief(
  intent: { userWords: string; goal: string },
  projectFiles: readonly string[],
): string {
  const words = intent.userWords.trim();
  const goal = intent.goal.trim();
  const lines = [words];
  if (goal && goal !== words) lines.push(goal);
  if (projectFiles.includes(VISION_PAGE)) lines.push(VISION_LINE);
  return lines.join("\n\n");
}
