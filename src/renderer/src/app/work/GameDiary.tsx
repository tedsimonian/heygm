import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { countsAsWorking } from "@shared/nowPanel";
import { useEffect, useState } from "react";
import { Button } from "../../design";
import { isView } from "../../devices/viewWords";
import { openGameToPlay, readGames, useGamePath } from "../../game/gamePathStore";
import { useCanPlay } from "../../game/useCanPlay";
import { useProjectFocus } from "../projectFocus";
import { useShellStore } from "../store";
import { minuteOf, type ShownDiary, useShot } from "./gameDiaries";
import { Tray } from "./StudioTray";
import { openTray } from "./studio";
import "./gameDiary.css";

const minuteWords = (diary: ShownDiary, shot: ShownDiary["shots"][number]) =>
  m.gameDiaryMinute({ count: formatNumber(minuteOf(diary, shot)) });

/** What the facts line says of the game being built: its newest picture and one line. */
export function DiaryFact({ diary }: { diary: ShownDiary }) {
  const picture = useShot(diary.taskId, diary.newest?.id);
  return (
    <>
      {picture ? (
        <img src={picture} alt="" className="fm-diary-chip" />
      ) : (
        <i className="fm-lamp" data-tone="work" aria-hidden="true" />
      )}
      {diary.newest ? m.gameDiaryRuns() : m.gameDiaryBuilding()}
    </>
  );
}

/**
 * The game's pictures over the studio (docs/game-path.md, "The picture
 * diary"): the newest one large, the earlier ones to look back at, and Play
 * from the first picture on, because a picture is only taken of a game that runs.
 */
export function GameDiaryTray({ diary }: { diary: ShownDiary }) {
  const { projectNames } = useProjectFocus();
  const elsewhere = useShellStore((s) => isView(s.thisMac));
  const [looked, setLooked] = useState<number | null>(null);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { shots, newest, task, taskId, repoId } = diary;
  const name = useGamePath((s) => s.games?.find((game) => game.repoId === repoId)?.name);
  useEffect(() => {
    if (!name) void readGames();
  }, [name]);
  // An older picture stays while newer ones arrive; one that is gone gives way to the newest.
  const shown = shots.find(({ id }) => id === looked) ?? newest;
  const older = shown !== newest;
  const picture = useShot(taskId, shown?.id);
  const game = { projectId: task.projectId, taskId };
  const canPlay = useCanPlay(game, newest?.id) && newest !== null;
  const working = countsAsWorking(task);
  return (
    <Tray
      name="game"
      title={name ?? projectNames.get(task.projectId) ?? task.title}
      close={
        <Button variant="secondary" onClick={() => openTray(null)}>
          {m.gameDiaryBack()}
        </Button>
      }
    >
      <div className="fm-tray-rows fm-diary">
        <div className="fm-diary-view">
          <div className="fm-diary-screen" data-game-shot={shown?.id}>
            {picture && shown ? (
              <img src={picture} alt={minuteWords(diary, shown)} />
            ) : (
              <p>{!shown && m.gameDiaryWait()}</p>
            )}
          </div>
          {shots.length > 1 && (
            <ul className="fm-diary-shots">
              {shots.toReversed().map((shot) => (
                <li key={shot.id}>
                  <button
                    type="button"
                    aria-pressed={shot === shown}
                    onClick={() => setLooked(shot === newest ? null : shot.id)}
                  >
                    <Thumb taskId={taskId} id={shot.id} />
                    {minuteWords(diary, shot)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="fm-diary-now" role="status">
          <i className="fm-lamp" data-tone={newest ? "done" : "work"} aria-hidden="true" />
          <b>{newest ? m.gameDiaryRuns() : m.gameDiaryBuilding()}</b>
          {older ? m.gameDiaryOlder() : newest && working && m.gameDiaryMore()}
        </p>
      </div>
      <div className="fm-work-acts fm-diary-acts">
        {canPlay && (
          <Button
            pending={opening}
            data-game-diary-play=""
            onClick={() => {
              setOpening(true);
              setProblem(null);
              void openGameToPlay(game)
                .then(setProblem)
                .finally(() => setOpening(false));
            }}
          >
            {m.gameDiaryNow()}
          </Button>
        )}
        {problem ? (
          <p role="alert">{problem}</p>
        ) : canPlay ? (
          <p>{m.gameDiaryPlayNote()}</p>
        ) : (
          newest && elsewhere && <p>{m.gamePlayOther()}</p>
        )}
      </div>
    </Tray>
  );
}

function Thumb({ taskId, id }: { taskId: string; id: number }) {
  const picture = useShot(taskId, id);
  return picture ? <img src={picture} alt="" /> : <span className="fm-diary-thumb" />;
}
