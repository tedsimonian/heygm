import { basename, dirname, relative, sep } from "node:path";
import {
  BASIC_CHECKS,
  type BasicCheckId,
  type BasicOutcome,
  type GameCheckRow,
} from "@shared/factory/gameCheck";
import type { PlaytestCheck, PlaytestReport } from "@shared/playtest";
import { pageIn } from "../game/gamePlay";
import { RUNS_FOLDER } from "../playtest/gameFiles";
import type { WatchedPage } from "../playtest/playtests";
import { git } from "../workspace/git";

/** What each row proves, as the helper reads it; the card has its own words for the person. */
// i18n-exempt: served to the crewmate as a tool answer
const WHAT: Record<BasicCheckId, string> = {
  opens: "The game opens and stays open",
  answers: "It runs without freezing",
  shows: "It shows a picture, not one flat color",
  "clean-log": "It runs without errors",
  "own-files": "It uses only its own files",
};

/** Letters from Google are the one outside thing a game works well without. */
const ONLY_LETTERS = /^https:\/\/fonts\.(googleapis|gstatic)\.com$/;

/**
 * The page of a game the app can open by itself, when the offered version
 * holds it. A page git ignores was built nobody knows when, so opening it
 * would say nothing about this version.
 */
export async function pageAt(copy: string, head: string): Promise<WatchedPage | undefined> {
  const found = await pageIn(copy);
  if (!found) return undefined;
  const path = relative(copy, found.path).split(sep).join("/");
  const held = await git(copy, ["cat-file", "-e", `${head}:${path}`]).then(
    () => true,
    () => false,
  );
  return held ? { folder: dirname(path), page: basename(path) } : undefined;
}

const row = (
  id: BasicCheckId,
  result: GameCheckRow["result"],
  why?: string,
  output?: string,
): GameCheckRow => ({
  id,
  kind: "look",
  what: WHAT[id],
  result,
  ...(why && result !== "passed" ? { why } : {}),
  ...(output ? { output } : {}),
});

/** The one row of a game nobody opened. */
export function notOpened(why: string): GameCheckRow[] {
  return [row("opens", "not-tested", why)];
}

/** What the few seconds of watching say, one row for each thing the basic check looks for. */
export function basicRows(report: PlaytestReport): { basic: BasicOutcome; rows: GameCheckRow[] } {
  const found = (id: string) => report.checks.find((check) => check.id === id);
  if (report.checks.length === 0) return { basic: "not-opened", rows: notOpened(report.reason) };
  const worst = (...checks: (PlaytestCheck | undefined)[]) =>
    checks.find((check) => check?.result === "failed") ??
    checks.find((check) => check && check.result !== "passed") ??
    checks.find((check) => check !== undefined);
  const frozen = found("no-freeze");
  const seen: Record<BasicCheckId, PlaytestCheck | undefined> = {
    opens: worst(
      found("first-picture"),
      found("stays-open"),
      // A step a freeze cut short is the freeze's to tell.
      ...(frozen ? [] : [found("steps-done")]),
    ),
    answers: frozen,
    shows: found("not-blank"),
    "clean-log": found("clean-log"),
    "own-files": found("own-files"),
  };
  const opened = seen.opens?.result === "passed";
  const missed = (report.outside ?? []).filter((from) => !ONLY_LETTERS.test(from));
  // i18n-exempt: served to the crewmate as a tool answer
  const proof = report.pictures.length
    ? `The picture and the game's log are in ${RUNS_FOLDER}/${report.id}.`
    : undefined;
  let proved = false;
  const rows = BASIC_CHECKS.map((id) => {
    const check = seen[id];
    if (!check)
      return id === "answers" && opened
        ? row(id, "passed")
        : // i18n-exempt: served to the crewmate as a tool answer
          row(id, "not-tested", "the game did not get that far");
    if (check.result !== "failed") return row(id, check.result, check.detail);
    const doubt = id === "answers" ? undefined : excuse(id, check, report, missed);
    if (doubt) return row(id, "could-not-tell", `${check.detail} ${doubt}`);
    const output = proved ? undefined : proof;
    proved = true;
    return row(id, "failed", check.detail, output);
  });
  return { basic: "ran", rows };
}

/** Why a failure may be the hidden page's doing and not the game's. */
function excuse(
  id: BasicCheckId,
  check: PlaytestCheck,
  report: PlaytestReport,
  missed: string[],
): string | undefined {
  if (id === "opens" && check.id !== "first-picture") return undefined;
  if (missed.length > 0)
    // i18n-exempt: served to the crewmate as a tool answer
    return `The game asked for ${missed.slice(0, 5).join(", ")}, which this check does not open, and that may be why.`;
  if (report.machine.graphicsCard === false && /webgl/i.test(check.detail))
    // i18n-exempt: served to the crewmate as a tool answer
    return "This computer drew the game without a graphics card, and that may be why.";
  return undefined;
}
