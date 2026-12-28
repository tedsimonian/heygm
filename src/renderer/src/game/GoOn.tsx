import { showsStageGreeting } from "@shared/firstRun";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useState } from "react";
import { useCommandKeys } from "../app/keyHints";
import { useCardUp } from "../app/LastTurn";
import { useUnreadAnswer } from "../app/side/GmSays";
import { useChatShown } from "../app/side/SidePlace";
import { useQuietStudio } from "../app/side/sideStore";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { useOverflowTitle } from "../design/core/overflowTitle";
import { isView } from "../devices/viewWords";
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
      {unread && <i className="fm-lamp" data-tone="done" aria-hidden="true" />}
      {m.shellSideTalk()}
    </Button>
  );
}

/** On Home above the message box: go on with the game by its name, or start one. */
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
  const words =
    last &&
    (last.step ? m.gameGoOnWith({ name: last.name, step: STEP_WORDS[last.step]() }) : last.name);
  const cut = useOverflowTitle(words);
  const quiet = useQuietStudio();
  if (cardUp || gate) return null;
  // The games are a read away; talking never waits for them.
  if (!games)
    return quiet ? (
      <div className="fm-go-on">
        <TalkToGm />
      </div>
    ) : null;
  return (
    <div className="fm-go-on" data-game-go-on="">
      {last ? (
        <>
          <Button onClick={openGamePath} style={{ minWidth: 0, flexShrink: 1 }}>
            <span ref={cut.ref} title={cut.title} className="fm-go-on-words">
              {words}
            </span>
          </Button>
          {last.playable && !view && (
            <Button
              variant="secondary"
              pending={opening}
              data-game-play=""
              aria-label={m.gamePlayNamed({ name: last.name })}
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
          {quiet ? (
            <TalkToGm />
          ) : (
            <Button variant="secondary" onClick={startAnother}>
              {m.gameNew()}
            </Button>
          )}
        </>
      ) : (
        <>
          <Button variant="secondary" onClick={openGamePath}>
            {m.gameStartOne()}
          </Button>
          {quiet && <TalkToGm />}
        </>
      )}
      {problem && (
        <p role="alert" className="fm-game-error">
          {problem}
        </p>
      )}
    </div>
  );
}
