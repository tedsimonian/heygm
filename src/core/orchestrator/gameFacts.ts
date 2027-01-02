import type { FactDotState } from "@shared/factDot";
import {
  type BasicCheckId,
  type BasicOutcome,
  type GameCheck,
  type GameCheckResult,
  type GameCheckRow,
  gameCheckVerdict,
  gameNotPlayed,
  NOT_PLAYED_ROW,
} from "@shared/factory/gameCheck";
import {
  type GameJudgement,
  type JudgeOutcome,
  type JudgeVerdict,
  judgeOutcome,
} from "@shared/factory/gameJudgement";
import { type Said, type SaidPart, type SaidSentence, said, saidPart } from "@shared/i18n/said";
import type { SettleLevel } from "@shared/settleFacts";
import type { TaskDelivery } from "../storage/taskRecords";

/** One state of a game on a merge card's fact strip, as `SettleFacts.strip` draws it. */
export type GameFact = {
  fact: "game-check" | "judge";
  dot: FactDotState;
  /** How much it needs the person, where its mark alone says more than it should. */
  level?: SettleLevel;
  label: Said;
  value: Said;
  rest?: SaidSentence | undefined;
  /** What stands in the open under the line. */
  needed: Said[];
};

/** What HeyGM's own check and the judge say of a game at the version on offer. */
export function gameFacts(
  delivery: Pick<TaskDelivery, "gameCheck" | "gameJudgement"> | null | undefined,
  offered: string | undefined,
): GameFact[] {
  const older = ({ head }: { head: string }) => offered !== undefined && head !== offered;
  const { gameCheck: check, gameJudgement: judged } = delivery ?? {};
  return [
    ...(check ? [checkFact(check, older(check))] : []),
    ...(judged ? [judgeFact(judged, older(judged))] : []),
  ];
}

/**
 * HeyGM's own checks of a game (docs/game-map.md): the weakest answer in the
 * open and each check on rest, so a part nobody tested is never read as a pass.
 */
function checkFact(game: GameCheck, older: boolean): GameFact {
  const verdict = gameCheckVerdict(game);
  return {
    fact: "game-check",
    dot: older ? "warn" : GAME_CHECK_DOT[verdict],
    label: said("settleGameCheckLabel"),
    value: older ? said("settleGameCheckEarlier") : gameCheckSaid(game, verdict),
    rest: gameCheckRest(game),
    // Why nobody looked, or what the look found broken, is no word to rest on.
    needed:
      older || !game.basic
        ? []
        : game.basic === "ran"
          ? game.rows
              .filter(({ result }) => result === "failed")
              .map((row) => gameCheckRowSaid(game, row))
          : [BASIC_CHECK_SAID[game.basic]],
  };
}

/**
 * What a second AI said of the version against the person's vision
 * (docs/game-judge.md). It holds nothing: a line it goes against stands in the
 * open, and the rest is quiet.
 */
function judgeFact(judged: GameJudgement, older: boolean): GameFact {
  const outcome = judgeOutcome(judged);
  const broken = judged.lines.filter(({ verdict }) => verdict === "breaks");
  const warns = !older && (outcome === "breaks" || judged.editsVision === true);
  return {
    fact: "judge",
    dot: warns ? "warn" : outcome === "holds" && !older ? "ok" : "idle",
    level: warns ? "warn" : "ok",
    label: said("settleJudgeLabel"),
    value: older
      ? said("settleJudgeEarlier")
      : outcome === "breaks"
        ? said("settleJudgeBreaks", { count: broken.length })
        : JUDGE_SAID[outcome],
    rest: judgeRest(judged),
    needed: older
      ? []
      : [
          ...broken.map(({ line, shows }) =>
            shows
              ? said("settleJudgeBreak", { line: quoted(line), shows })
              : said("settleJudgeBreakAlone", { line: quoted(line) }),
          ),
          ...(judged.editsVision ? [said("settleJudgeEditsVision")] : []),
        ],
  };
}

const GAME_CHECK_DOT = {
  passed: "ok",
  failed: "failed",
  "could-not-tell": "warn",
  "not-tested": "warn",
} as const satisfies Record<GameCheckResult, FactDotState>;
const GAME_CHECK_SAID = {
  passed: said("settleGameCheckPassed"),
  failed: said("settleGameCheckFailed"),
  "could-not-tell": said("settleGameCheckCouldNotTell"),
  "not-tested": said("settleGameCheckPartlyTested"),
} as const satisfies Record<GameCheckResult, Said>;
/** One check on rest, with the game's own words for what it proves. */
const GAME_CHECK_ROW_SAID = {
  passed: (what: SaidPart | string) => said("settleGameCheckRowPassed", { what }),
  failed: (what: SaidPart | string) => said("settleGameCheckRowFailed", { what }),
  "could-not-tell": (what: SaidPart | string) => said("settleGameCheckRowCouldNotTell", { what }),
  "not-tested": (what: SaidPart | string) => said("settleGameCheckRowNotTested", { what }),
} as const satisfies Record<GameCheckResult, (what: SaidPart | string) => Said>;
/** A basic check in the open says what it saw, so its pass never reads as a tested game. */
function gameCheckSaid(game: GameCheck, verdict: GameCheckResult): Said {
  if (!game.basic) return GAME_CHECK_SAID[verdict];
  if (game.basic !== "ran") return said("settleGameCheckNotChecked");
  return verdict === "passed" ? said("settleGameCheckRuns") : GAME_CHECK_SAID[verdict];
}
/** How the basic check looked at the game, or why it did not. */
const BASIC_CHECK_SAID = {
  ran: said("settleGameCheckBasic"),
  "no-page": said("settleGameCheckNoPage"),
  elsewhere: said("settleGameCheckElsewhere"),
  "not-opened": said("settleGameCheckNotOpened"),
} as const satisfies Record<BasicOutcome, Said>;
/** What the basic check looks for, which the app words, as no game map does. */
const BASIC_ROW_SAID = {
  opens: saidPart("settleGameCheckBasicOpens"),
  answers: saidPart("settleGameCheckBasicAnswers"),
  shows: saidPart("settleGameCheckBasicShows"),
  "clean-log": saidPart("settleGameCheckBasicCleanLog"),
  "own-files": saidPart("settleGameCheckBasicOwnFiles"),
} as const satisfies Record<BasicCheckId, SaidPart>;

function gameCheckRowSaid({ basic }: GameCheck, { id, result, what }: GameCheckRow): Said {
  const own = basic ? BASIC_ROW_SAID[id as BasicCheckId] : undefined;
  return GAME_CHECK_ROW_SAID[result](own ?? what);
}

/** Each check on rest, led by the plain fact that nobody played it when nothing did. */
function gameCheckRest(game: GameCheck): SaidSentence | undefined {
  if (game.basic)
    return game.basic === "ran"
      ? [BASIC_CHECK_SAID.ran, ...game.rows.map((row) => gameCheckRowSaid(game, row))]
      : undefined;
  const [first, ...more] = [
    ...(gameNotPlayed(game) ? [said("settleGameCheckNotPlayed")] : []),
    ...game.rows
      .filter((row) => row.id !== NOT_PLAYED_ROW)
      .map((row) => gameCheckRowSaid(game, row)),
  ];
  return first ? [first, ...more] : undefined;
}
/** The judge in one word, but for a break, which counts its lines. */
const JUDGE_SAID = {
  holds: said("settleJudgeHolds"),
  "cannot-tell": said("settleJudgeCannotTell"),
  "no-answer": said("settleJudgeNoAnswer"),
} as const satisfies Record<Exclude<JudgeOutcome, "breaks">, Said>;
/** A line inside a sentence leaves its own full stop out. */
const quoted = (line: string) => line.replace(/[.。]$/, "");
/** How the judge read the version, then every line the change touches, in the person's own words. */
function judgeRest(judged: GameJudgement): SaidSentence {
  if (!judged.answered) return [said("settleJudgeNoAnswerRest")];
  return [
    said("settleJudgeRest"),
    ...(judged.lines.length === 0 ? [said("settleJudgeTouchesNone")] : []),
    ...judged.lines.map(({ line, verdict }) => JUDGE_LINE_SAID[verdict](quoted(line))),
  ];
}
const JUDGE_LINE_SAID = {
  holds: (line: string) => said("settleJudgeLineHolds", { line }),
  breaks: (line: string) => said("settleJudgeLineBreaks", { line }),
  "cannot-tell": (line: string) => said("settleJudgeLineCannotTell", { line }),
} as const satisfies Record<JudgeVerdict, (line: string) => Said>;
