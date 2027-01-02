import { showsStageGreeting } from "@shared/firstRun";
import type { GameListing } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { workingLightOf, workingRestOf } from "@shared/nowPanel";
import { type ReactNode, useEffect, useState } from "react";
import { useCommandKeys } from "../app/keyHints";
import { useCardUp } from "../app/LastTurn";
import { useUnreadAnswer } from "../app/side/GmSays";
import { useChatShown } from "../app/side/SidePlace";
import { useQuietStudio } from "../app/side/sideStore";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { useOverflowTitle } from "../design/core/overflowTitle";
import { isView } from "../devices/viewWords";
import { GameName } from "./GameName";
import {
  currentGame,
  openGamePath,
  openGameToPlay,
  readGames,
  startAnother,
  useGamePath,
} from "./gamePathStore";
import { STEP_WORDS } from "./gameWords";
import { type GameWork, useGameWork } from "./useGameTasks";
import "./gamePath.css";

/**
 * Whether Home is the start of a first game (docs/first-launch.md, "The first
 * game"): a new person with no game, nothing said yet and nothing waiting in
 * the message box. "reading" is the moment before the games are known.
 */
export function useFirstStart(): "start" | "reading" | "no" {
  const firstRun = useShellStore((s) => s.firstRun);
  const cardUp = useCardUp();
  const writing = useShellStore(
    (s) =>
      s.inputText !== "" || s.attachments.length + s.pastes.length + s.attachedFiles.length > 0,
  );
  const games = useGamePath((s) => s.games);
  if (!showsStageGreeting(firstRun, cardUp) || writing) return "no";
  if (games === null) return "reading";
  return games.length === 0 ? "start" : "no";
}

/**
 * The door to the chat in the quiet studio (docs/renderer.md, "The side
 * place"), always in the same spot; its light says an answer waits.
 */
function TalkToGm() {
  const shown = useChatShown();
  const unread = useUnreadAnswer();
  const { keys: _keys, ...key } = useCommandKeys("focus.main-message");
  if (shown) return null;
  return (
    <Button
      {...key}
      variant="secondary"
      data-talk-to-gm=""
      onClick={() => useShellStore.getState().focusMainMessage()}
    >
      {unread && <i className="gm-lamp" data-tone="done" aria-hidden="true" />}
      {m.shellSideTalk()}
    </Button>
  );
}

const mark = (path: string) => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <path d={path} />
  </svg>
);
const playMark = mark("M2 0h2v1h2v1h2v1h2v1h1v4h-1v1H8v1H6v1H4v1H2z");
const newMark = mark("M4.5 0h3v4.5H12v3H7.5V12h-3V7.5H0v-3h4.5z");

/** Work that is not resting: a helper that waits for a check or a clock builds nothing now. */
const moves = ({ task, state }: GameWork) =>
  state !== "working" || (workingLightOf(task) !== "idle" && workingRestOf(task) === null);

/** What the studio's button says and whether it is the one yellow button. */
type Onward = { words: string; now: "you" | "working" | "next" };

/**
 * What is true of the game now (docs/game-path.md, "The way back in"): the
 * person's turn comes first, then work going on, then the step that is next.
 * Yellow asks for the person, so work that needs nobody is never yellow.
 */
export function onwardOf(
  { step, playable }: Pick<GameListing, "step" | "playable">,
  work: readonly Pick<GameWork, "state">[],
): Onward {
  const some = (state: GameWork["state"]) => work.some((one) => one.state === state);
  if (some("you")) return { words: m.gameWorkYou(), now: "you" };
  if (some("working")) return { words: m.gameGoSee(), now: "working" };
  if (step === "prototype" && playable) return { words: m.gameGoTry(), now: "you" };
  if (step === "demo" && playable) return { words: m.gameGoShow(), now: "you" };
  return {
    words: step ? m.gameGoNext({ step: STEP_WORDS[step]() }) : m.gameGoOpen(),
    now: "next",
  };
}

/**
 * The row under the board: the game's name, one button that says what is
 * going on and opens the Roadmap there, and Play at the start of the message
 * box; a new game at its end. With no game, one button starts one.
 */
export function GoOn() {
  const games = useGamePath((s) => s.games);
  const game = useGamePath((s) => s.game);
  const cardUp = useCardUp();
  const gate = useShellStore((s) => s.firstRun?.gateOpen === true);
  const view = useShellStore((s) => isView(s.thisMac));
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const work = useGameWork(currentGame(games ?? [], game)?.repoId ?? "");
  const news = work?.map(({ task, state }) => `${task.id}${state}`).join(" ");
  // What there is to play changes with the work.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each change of the work reads the games again.
  useEffect(() => void readGames(), [news]);
  const last = currentGame(games ?? [], game);
  const cut = useOverflowTitle(last?.name);
  const onward = last && onwardOf(last, (work ?? []).filter(moves));
  const said = useOverflowTitle(onward?.words);
  const quiet = useQuietStudio();
  const chat = useChatShown();
  if (cardUp || gate) return null;
  // The games are a read away; talking never waits for them.
  if (!games)
    return quiet ? (
      <div className="gm-go-on">
        <div className="gm-go-on-row">
          <TalkToGm />
        </div>
      </div>
    ) : null;
  const row = (pen: ReactNode) => (
    <div className="gm-go-on-row">
      {last && onward ? (
        <>
          <span className="gm-go-on-game">
            <b ref={cut.ref} title={cut.title} className="gm-go-on-words">
              {last.name}
            </b>
            {pen}
            {last.step && onward.now !== "next" && (
              <span className="gm-go-on-step" data-game-step-badge={last.step}>
                {STEP_WORDS[last.step]()}
              </span>
            )}
          </span>
          <Button
            variant={onward.now === "working" ? "secondary" : "primary"}
            icon={
              onward.now === "working" ? (
                <i className="gm-lamp" data-tone="work" aria-hidden="true" />
              ) : undefined
            }
            data-game-onward={onward.now}
            onClick={openGamePath}
            style={{ minWidth: 0, flexShrink: 1 }}
          >
            <span ref={said.ref} title={said.title} className="gm-go-on-words">
              {onward.words}
            </span>
          </Button>
          {last.playable && !view && (
            <Button
              variant="secondary"
              pending={opening}
              pendingLabel={m.gamePlayShort()}
              icon={playMark}
              data-game-play=""
              className="gm-play"
              aria-label={m.gamePlayNamed({ name: last.name })}
              style={{
                background: "var(--play-bg)",
                color: "var(--play-fg)",
                borderColor: "var(--play-line)",
              }}
              onClick={() => {
                setOpening(true);
                setProblem(null);
                void openGameToPlay({ projectId: last.repoId })
                  .then(setProblem)
                  .finally(() => setOpening(false));
              }}
            >
              {m.gamePlayShort()}
            </Button>
          )}
          {quiet && <TalkToGm />}
          {/* A whole new game is no part of this one, so it stands apart. */}
          <i className="gm-go-on-apart" />
          <Button variant="secondary" icon={newMark} data-game-new="" onClick={startAnother}>
            {m.gameNew()}
          </Button>
        </>
      ) : (
        <>
          <Button variant="secondary" onClick={openGamePath}>
            {m.gameStartOne()}
          </Button>
          {quiet && <TalkToGm />}
        </>
      )}
    </div>
  );
  return (
    <div
      className="gm-go-on"
      data-game-go-on=""
      data-wide={last && quiet && !chat ? "" : undefined}
    >
      {last ? <GameName game={last}>{row}</GameName> : row(null)}
      {problem && (
        <p role="alert" className="gm-game-error">
          {problem}
        </p>
      )}
    </div>
  );
}
