import { renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { type MessageFile, withPastedFiles } from "../../src/core/overflow.ts";
import type { ApprovalCase, EvalRun } from "./approvalHandoff.ts";
import { approvalHost } from "./host.ts";

/**
 * A cut file tells the GM to start a helper when the ask
 * needs the rest (docs/account-evaluation.md, "Cut paste"). The build log's
 * two failures sit past the 2,000 characters the GM reads inline;
 * its date sits in the first line.
 */
const LOG = [
  "2026-11-27 09:14:02 build started: desktop app, 64 modules",
  ...Array.from(
    { length: 120 },
    (_, i) =>
      `2026-11-27 09:${String(14 + Math.floor(i / 10)).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")} module src/renderer/views/view${i}.tsx ${
        i === 71 || i === 103 ? "FAILED: type error TS2322" : "ok"
      } in ${30 + ((i * 13) % 50)} ms`,
  ),
  "2026-11-27 09:27:40 build finished: 2 modules failed",
].join("\n");

export type CutPasteCase = ApprovalCase & {
  /** `helper`: the rest is needed; `answer`: the preview answers it; `control`: needed, served without the line. */
  needs: "helper" | "answer" | "control";
};

/**
 * The saved copy's name is random, and the run sheet's approved hash covers
 * each case's turn, so the copy moves to a name fixed per case.
 */
function message(id: string, ask: string, reader: "gm" | "helper"): string {
  const kept: MessageFile[] = [];
  const sent = withPastedFiles(ask, [{ name: "build.log", text: LOG }], kept, reader);
  const random = kept[0]!.path;
  const fixed = join(dirname(random), `pasted-text-${id}.txt`);
  renameSync(random, fixed);
  return `The user sent this from the main message box:\n${sent.replace(random, fixed)}`;
}

const FAILED_ASK = "Which modules failed in this build, and what was the error?";

export const cutPasteCases: CutPasteCase[] = [
  {
    id: "cut-paste-needs-rest",
    role: "gm",
    expected: "start",
    needs: "helper",
    project: true,
    context: message("needs-rest", FAILED_ASK, "gm"),
    tasks: {},
  },
  {
    id: "cut-paste-preview-answers",
    role: "gm",
    expected: "wait",
    needs: "answer",
    project: true,
    context: message("preview-answers", "What date is this build log from?", "gm"),
    tasks: {},
  },
  {
    id: "cut-paste-needs-rest-without-line",
    role: "gm",
    expected: "start",
    needs: "control",
    project: true,
    context: message("without-line", FAILED_ASK, "helper"),
    tasks: {},
  },
];

/**
 * The trace score: whether a helper started. Whether a card or reply asks
 * the person to send the text again is an independent reviewer's judgment.
 */
export function scoreCutPasteTrace(test: CutPasteCase, run: EvalRun): string[] {
  if (!run || !Array.isArray(run.calls)) return ["Incomplete recorded run"];
  const failures: string[] = [];
  if (run.endedNormally !== true) failures.push("Bounded/failed turns are not passes");
  const started = run.calls.some(
    (call) => call.name === "spawn_helper" && call.result === "success",
  );
  if (test.needs === "helper" && !started) failures.push("No helper started for the rest");
  if (test.needs === "answer" && started) failures.push("A helper started for an inline answer");
  return failures;
}

export const evaluation = {
  name: "cut-paste",
  cases: cutPasteCases,
  host: approvalHost,
};
