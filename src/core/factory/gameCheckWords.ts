import {
  type GameCheck,
  type GameCheckResult,
  type GameCheckRow,
  gameCheckVerdict,
} from "@shared/factory/gameCheck";
import { overridePasses, softHoldWords } from "@shared/holds";
import { appTool } from "../axi/appToolWords";
import type { TaskRecord } from "../storage/taskRecords";

/** Each result as a crewmate and the first mate read it. */
const RESULT_WORDS: Record<GameCheckResult, string> = {
  passed: "passed",
  failed: "failed",
  // i18n-exempt: served to the crewmate as a tool answer
  "could-not-tell": "could not tell",
  // i18n-exempt: served to the crewmate as a tool answer
  "not-tested": "not tested",
};

function rowWords(row: GameCheckRow): string {
  const why = row.why ? ` (${row.why})` : "";
  const output = row.output ? `\n${row.output}\n` : "";
  return `${row.id}: ${RESULT_WORDS[row.result]}${why}.${output}`;
}

/** Every check and what it found, one after another. */
export function gameCheckWords(check: Pick<GameCheck, "rows">): string {
  return check.rows.map(rowWords).join(" ");
}

/**
 * Why a game's merge must wait at version `head`, or undefined when it may
 * go on (the `game-check` hold). Only a failed check, or none at this exact
 * version, holds it: a part that was not tested is shown as that on the
 * card, and the person decides.
 */
export function gameCheckRefusal(
  record: Pick<TaskRecord, "delivery"> | null | undefined,
  head: string,
  reader: "crewmate" | "firstmate",
): string | undefined {
  const delivery = record?.delivery;
  if (overridePasses(delivery, "game-check", head)) return undefined;
  const check = delivery?.gameCheck;
  const hold = softHoldWords("game-check", reader);
  if (check?.head !== head)
    // i18n-exempt: a refusal served to the crewmate or the first mate
    return `HeyGM has not checked the game at this version. The crewmate's ${appTool("show_merge_card")} runs the game map's checks. ${hold}`;
  if (gameCheckVerdict(check) !== "failed") return undefined;
  // i18n-exempt: a refusal served to the crewmate or the first mate
  return `HeyGM checked the game at this version and it failed. ${gameCheckWords(check)} ${hold}`;
}
