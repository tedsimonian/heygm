import { showsStageGreeting } from "@shared/firstRun";
import * as m from "@shared/i18n/messages.generated";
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
import { useGameWork } from "./useGameTasks";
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

/**
 * The row under the board: resume the game by its name, with its step as a
 * badge, and play it at the start of the message box; a new game at its end.
 * With no game, one button starts one.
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
  const words = last && m.gameResume({ name: last.name });
  const cut = useOverflowTitle(words);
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
      {last ? (
        <>
          <Button onClick={openGamePath} style={{ minWidth: 0, flexShrink: 1 }}>
            <span ref={cut.ref} title={cut.title} className="gm-go-on-words">
              {words}
            </span>
            {last.step && (
              <span className="gm-go-on-step" data-game-step-badge={last.step}>
                {STEP_WORDS[last.step]()}
              </span>
            )}
          </Button>
          {pen}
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
