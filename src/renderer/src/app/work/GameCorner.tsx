import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button, Switch } from "../../design";
import { isView } from "../../devices/viewWords";
import { useShellStore } from "../store";
import {
  hideCorner,
  type ShownDiary,
  useCornerHidden,
  usePicturesWanted,
  useShot,
  wantPictures,
} from "./gameDiaries";
import { openTray, useStudio } from "./studio";

/** An answer being saved, and whether that failed. */
function useAnswer() {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const save = (work: () => Promise<unknown>) => {
    setBusy(true);
    setFailed(false);
    void work()
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };
  return { busy, save, problem: failed && <p role="alert">{m.gameSaveFailed()}</p> };
}

/** Turns the pictures on and off, wherever they are shown. */
export function PicturesSwitch() {
  const wanted = usePicturesWanted();
  const { busy, save, problem } = useAnswer();
  return (
    <>
      <Switch
        checked={wanted === true}
        disabled={busy}
        label={m.gameShotsSwitch()}
        labelPosition="before"
        onChange={(on) => save(() => wantPictures(on))}
      />
      {problem}
    </>
  );
}

/**
 * The game's pictures in the corner of the studio (docs/game-path.md, "The
 * picture diary"). It asks before the first one, then keeps the newest in
 * sight while the person works. It dims nothing and takes no focus.
 */
export function GameCorner({ diary }: { diary: ShownDiary }) {
  const wanted = usePicturesWanted();
  const hidden = useCornerHidden();
  const open = useStudio((s) => s.tray !== null);
  if (hidden || open || wanted === undefined || wanted === false) return null;
  if (wanted === null) return <Question />;
  return diary.systemAsks ? <MacQuestion /> : <Newest diary={diary} />;
}

function Corner({ title, name, children }: { title: string; name: string; children: ReactNode }) {
  const box = useRef<HTMLElement>(null);
  // Brought back by its fact, it takes the focus that pressed it.
  useEffect(() => {
    const fact = document.activeElement;
    if (fact instanceof HTMLElement && fact.dataset.fact === "game")
      box.current?.querySelector<HTMLElement>("button, input")?.focus();
  }, []);
  return (
    <section ref={box} className="gm-corner" aria-label={title} data-game-corner={name}>
      <div className="gm-corner-head">
        <h2>{title}</h2>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            hideCorner(true);
            requestAnimationFrame(() =>
              document.querySelector<HTMLElement>('[data-fact="game"]')?.focus(),
            );
          }}
        >
          {m.gameShotsHide()}
        </Button>
      </div>
      {children}
    </section>
  );
}

function Question() {
  const { busy, save, problem } = useAnswer();
  return (
    <Corner title={m.gameShotsAsk()} name="ask">
      <p className="gm-corner-main">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
          <path d="M2 6h4l2-2h4l2 2h4v11H2zM10 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
        </svg>
        {m.gameShotsShots()}
      </p>
      <ul>
        <li>{m.gameShotsWhy()}</li>
        <li>{m.gameShotsOnly()}</li>
        <li>{m.gameShotsFree()}</li>
        <li>{m.gameShotsAnytime()}</li>
      </ul>
      <div className="gm-corner-acts">
        <Button disabled={busy} onClick={() => save(() => wantPictures(true))}>
          {m.gameShotsYes()}
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => save(() => wantPictures(false))}>
          {m.gameShotsNo()}
        </Button>
      </div>
      {problem}
    </Corner>
  );
}

/** The person said yes here, and a Mac wants it said to itself too. */
function MacQuestion() {
  const { busy, save, problem } = useAnswer();
  const elsewhere = useShellStore((s) => isView(s.thisMac));
  return (
    <Corner title={m.gameShotsMac()} name="mac">
      <p>{m.gameShotsMacWhy()}</p>
      <div className="gm-corner-acts">
        {!elsewhere && (
          <Button disabled={busy} onClick={() => save(() => window.heygm.game.allowPictures())}>
            {m.gameShotsMacOpen()}
          </Button>
        )}
        <Button variant="secondary" disabled={busy} onClick={() => save(() => wantPictures(false))}>
          {m.gameShotsLater()}
        </Button>
      </div>
      {problem}
    </Corner>
  );
}

function Newest({ diary }: { diary: ShownDiary }) {
  const picture = useShot(diary.taskId, diary.newest?.id);
  return (
    <Corner title={diary.newest ? m.gameDiaryRuns() : m.gameDiaryBuilding()} name="newest">
      {picture ? (
        <button
          type="button"
          className="gm-corner-shot"
          aria-label={m.gameShotsBig()}
          data-game-shot={diary.newest?.id}
          onClick={() => openTray("game")}
        >
          <img src={picture} alt="" />
        </button>
      ) : (
        <p className="gm-corner-shot">{m.gameShotsFirst()}</p>
      )}
      <PictureNow diary={diary} />
      <PicturesSwitch />
    </Corner>
  );
}

/** Says each time that a screenshot is being taken, before the game's window opens. */
export function PictureNow({ diary }: { diary: ShownDiary }) {
  return (
    <p className="gm-diary-now" role="status">
      <i
        className="gm-lamp"
        data-tone={diary.taking ? "work" : diary.newest ? "done" : "work"}
        aria-hidden="true"
      />
      {diary.taking ? (
        <span>
          <b>{m.gameShotsTaking()}</b> {m.gameShotsTakingNote()}
        </span>
      ) : diary.newest ? (
        m.gameDiaryMore()
      ) : (
        m.gameDiaryWait()
      )}
    </p>
  );
}
