import { GAME_PITCH_MAX } from "@shared/game/answers";
import type { GameView } from "@shared/game/path";
import {
  byWeight,
  noteEnd,
  type PlayerNote,
  type PlayerNoteView,
  playersOf,
} from "@shared/game/players";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, useId } from "react";
import { useTyped } from "../app/typedWords";
import { Button } from "../design";
import { attachFiles, changeGame, fixNote, useGamePath } from "./gamePathStore";
import { Mark, PixelIcon, type Tone } from "./Mark";
import { kindWords, PlayerMail } from "./PlayerMail";
import { fits, TextBox, useTalking } from "./TextBox";
import type { GameWork } from "./useGameTasks";

/** How a note stands. Work on it is read from its task, so nothing here says "fixed" before it is in the game. */
type Standing =
  | { is: "unread" }
  | { is: "open" | "stopped" | "nothing" }
  | { is: "work"; work: GameWork }
  | { is: "later" | "left" | "fixed" };

export function standingOf(note: PlayerNoteView, work: readonly GameWork[] | null): Standing {
  if (!note.taskId) return { is: note.to };
  const found = work?.find(({ task }) => task.id === note.taskId);
  if (found) {
    const ended = noteEnd(found.task);
    return ended ? { is: ended } : { is: "work", work: found };
  }
  // The board lets go of closed work after a week, so work it does not show was not
  // stopped for that: only its own record says so, and nothing offers a second helper before.
  return { is: note.ended ?? "unread" };
}

/** The work rows without the ones a player's note shows already. */
export const besideNotes = (work: readonly GameWork[], { players }: GameView) =>
  work.filter(({ task }) => !players?.some(({ taskId }) => taskId === task.id));

const SHOWN = 5;

/**
 * What players said (docs/game-path.md), a row for each note with what the
 * person can do about it: fix it now, ask again next round, or leave it.
 * `adding` is the box for new notes: open where the page has no other one, and
 * none where the page's own question asks for them.
 */
export function PlayerNotes({
  game,
  work,
  adding,
  gathers = false,
  onOpen,
  children,
}: {
  game: GameView;
  work: readonly GameWork[] | null;
  adding: "open" | "folded" | "none";
  /** New Game+ also gathers what players say elsewhere (`PlayerMail.tsx`). */
  gathers?: boolean;
  onOpen: (taskId: string) => void;
  children?: ReactNode;
}) {
  const title = useId();
  if (game.players === undefined || (adding === "none" && game.players?.length === 0)) return null;
  if (game.players === null)
    return (
      <p role="alert" className="fm-game-error">
        {m.gameNotesUnreadable()}
      </p>
    );
  const rows = game.players
    .toSorted(byWeight)
    .map((note) => ({ note, standing: standingOf(note, work) }));
  const settled = rows.filter(({ standing: { is } }) =>
    (["later", "left", "fixed"] as const).some((one) => one === is),
  );
  const asking = rows.filter((row) => !settled.includes(row));
  const list = (some: typeof rows) => (
    <ul className="fm-game-list">
      {some.map(({ note, standing }) => (
        <NoteRow key={note.id} note={note} standing={standing} onOpen={onOpen} />
      ))}
    </ul>
  );
  return (
    <section className="fm-game-notes" aria-labelledby={title} data-game-notes="">
      <h2 id={title} className="fm-game-subtitle">
        {m.gameNotesTitle()}
      </h2>
      {gathers && <PlayerMail repoId={game.repoId} notes={game.players} />}
      {list(asking.slice(0, SHOWN))}
      {asking.length > SHOWN && (
        <details className="fm-game-more" data-game-notes-rest="">
          <summary>{m.gameNotesRest({ count: formatNumber(asking.length - SHOWN) })}</summary>
          {list(asking.slice(SHOWN))}
        </details>
      )}
      {adding === "open" && <AddNotes />}
      {adding === "folded" && (
        <details className="fm-game-more" data-game-notes-more="">
          <summary>{m.gameNotesMore()}</summary>
          <AddNotes />
        </details>
      )}
      {children}
      {settled.length > 0 && (
        <details className="fm-game-more" data-game-notes-settled="">
          <summary>{m.gameNotesAway({ count: formatNumber(settled.length) })}</summary>
          {list(settled)}
        </details>
      )}
    </section>
  );
}

function AddNotes() {
  const id = useId();
  const busy = useGamePath((s) => s.busy);
  const talking = useTalking();
  const repoId = useGamePath((s) => s.game?.repoId ?? "");
  const [words, setWords] = useTyped(`players:${repoId}`);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would draw its own box here.
    <div role="group" aria-label={m.gameNotesMore()} className="fm-game-form">
      <label htmlFor={id} className="fm-game-hidden">
        {m.gameNotesMore()}
      </label>
      <TextBox
        id={id}
        marker="players"
        rows={3}
        max={GAME_PITCH_MAX}
        hint={m.gameDemoHint()}
        describedBy={`${id}-hint`}
        value={words}
        onChange={setWords}
        onAttach={(files) => void attachFiles(files)}
      />
      <Button
        variant="secondary"
        size="lg"
        pending={busy}
        disabled={!words.trim() || !fits(words, GAME_PITCH_MAX) || talking}
        data-game-notes-add=""
        onClick={() =>
          void changeGame({ players: { add: words } }).then((saved) => saved && setWords(""))
        }
      >
        {m.gameNotesAdd()}
      </Button>
      <span id={`${id}-hint`} className="fm-game-small">
        {m.gameNotesHint()}
      </span>
    </div>
  );
}

const TONES = { you: "need", working: "work", finished: "off", next: "off" } as const;

function NoteRow({
  note,
  standing,
  onOpen,
}: {
  note: PlayerNote;
  standing: Standing;
  onOpen: (taskId: string) => void;
}) {
  const busy = useGamePath((s) => s.busy);
  const button = (id: string, words: string, press: () => void) => (
    <Button
      key={id}
      variant="secondary"
      size="sm"
      disabled={busy}
      aria-label={m.gameNoteLabel({ action: words, note: note.text })}
      data-game-note-do={id}
      onClick={press}
    >
      {words}
    </Button>
  );
  const decide = (id: PlayerNote["to"], words: string) =>
    button(id, words, () => void changeGame({ players: { set: { id: note.id, to: id } } }));
  const [tone, end] = ((): [Tone, ReactNode] => {
    switch (standing.is) {
      case "open":
        return [
          "need",
          <>
            {note.kind !== "praise" &&
              button(
                "fix",
                note.kind === "wish" ? m.gameNoteBuild() : m.gameNoteFix(),
                () => void fixNote(note.id),
              )}
            {note.kind !== "praise" && decide("later", m.gameNoteLater())}
            {decide("left", m.gameNoteLeave())}
          </>,
        ];
      case "work": {
        const { state, apart } = standing.work;
        const words = apart
          ? m.shellWorkNotJoined()
          : state === "you"
            ? m.gameWorkYou()
            : m.gameWorkNow();
        return [
          TONES[state],
          <>
            <Mark tone={TONES[state]}>{words}</Mark>
            {button("work", m.gameWorkOpen(), () => onOpen(standing.work.task.id))}
          </>,
        ];
      }
      case "unread":
        return ["off", button("work", m.gameWorkOpen(), () => onOpen(note.taskId ?? ""))];
      case "nothing":
        return [
          "off",
          <>
            {button("work", m.gameWorkOpen(), () => onOpen(note.taskId ?? ""))}
            {decide("left", m.gameNoteLeave())}
          </>,
        ];
      case "stopped":
        return ["off", decide("open", m.gameNoteBack())];
      case "fixed":
        return [
          "done",
          <Mark key="fixed" tone="done">
            {m.gameNoteFixed()}
          </Mark>,
        ];
      default:
        return [
          "off",
          <>
            <Mark tone="off">
              {standing.is === "later" ? m.gameNoteForNext() : m.gameNoteLeft()}
            </Mark>
            {!note.taskId && decide("open", m.gameNoteBack())}
          </>,
        ];
    }
  })();
  return (
    <li className="fm-game-todo" data-tone={tone} data-game-note={standing.is}>
      <i className="fm-now-badge">
        <PixelIcon name={standing.is === "fixed" ? "tick" : "people"} />
      </i>
      <span>
        {note.kind && (
          <span className="fm-game-note-kind" data-kind={note.kind}>
            {kindWords(note.kind)} · {m.gameMailPlayers({ count: playersOf(note) })}
          </span>
        )}
        <b>{note.text}</b>
        {note.about && <small>{note.about}</small>}
        {note.from && <NotePlaces note={note} />}
        {standing.is === "stopped" && <small>{m.gameNoteStopped()}</small>}
        {standing.is === "nothing" && <small>{m.gameNoteNothing()}</small>}
      </span>
      <span className="fm-game-todo-end">{end}</span>
    </li>
  );
}

/** Where players said it and how many there, each with its newest message where the place gives an address. */
function NotePlaces({ note }: { note: PlayerNote }) {
  return (
    <small className="fm-game-note-places">
      {note.from?.map(({ place, name, players, link }) => (
        <span key={place}>
          {name} ({formatNumber(players)}){" "}
          {link && (
            <button
              type="button"
              className="fm-game-note-link"
              aria-label={m.gameNoteOpenAt({ place: name })}
              onClick={() => void window.heygm.app.openExternal(link)}
            >
              {m.gameNoteOpen()}
            </button>
          )}
        </span>
      ))}
    </small>
  );
}
