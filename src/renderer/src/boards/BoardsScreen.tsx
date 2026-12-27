import { type BoardListing, readBoard } from "@shared/boards/board";
import * as m from "@shared/i18n/messages.generated";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { PanelBoundary } from "../personal/panelBoundary";
import { useBoard } from "./useBoard";
import "./boards.css";

// Google's library loads with the first board, not with the window.
const BoardSurface = lazy(() =>
  import("./BoardSurface").then((loaded) => ({ default: loaded.BoardSurface })),
);
const keyOf = ({ repoId, id }: { repoId: string; id: string }) => `${repoId}/${id}`;
/** The board open last, kept while the window runs. */
let lastOpen: string | null = null;

/** Puts words about a board in the message box, for the person to finish and send. */
function askGm(words: string): void {
  const shell = useShellStore.getState();
  shell.setView("home");
  shell.beginDraft(words);
}

/**
 * The boards of the person's games (docs/game-boards.md): each shows one
 * system of a game, such as its powers, and what is changed on it is changed
 * in the game.
 */
export function BoardsScreen() {
  const [boards, setBoards] = useState<BoardListing[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState(lastOpen);
  const read = useCallback(
    () =>
      window.heygm.game.boards().then(
        (found) => {
          setBoards(found);
          setFailed(null);
        },
        (caught: Error) => {
          setBoards((held) => held ?? []);
          setFailed(caught.message);
        },
      ),
    [],
  );
  useEffect(() => {
    void read();
    const again = () => void read();
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
  }, [read]);

  if (!boards) return <div data-boards-screen="" />;
  const open = boards.find((board) => keyOf(board) === openKey) ?? boards[0];
  const games = [...new Map(boards.map(({ repoId, game }) => [repoId, game]))];
  return (
    <div data-boards-screen="">
      {open ? (
        <>
          <nav data-boards-list="" aria-label={m.boardsTitle()}>
            {games.map(([repoId, game]) => (
              <section key={repoId}>
                <h3>{game}</h3>
                {boards
                  .filter((board) => board.repoId === repoId)
                  .map((board) => (
                    <button
                      key={board.id}
                      type="button"
                      data-boards-item={board.id}
                      aria-current={board === open || undefined}
                      onClick={() => {
                        lastOpen = keyOf(board);
                        setOpenKey(lastOpen);
                      }}
                    >
                      {board.title}
                    </button>
                  ))}
              </section>
            ))}
            <Button size="sm" variant="ghost" onClick={() => askGm(m.boardsAskWords())}>
              {m.boardsAskOne()}
            </Button>
          </nav>
          <OpenBoard key={keyOf(open)} listing={open} />
        </>
      ) : (
        <div data-boards-empty="">
          <h2>{m.boardsEmptyTitle()}</h2>
          <p>{m.boardsEmptyBody()}</p>
          {failed && <p role="alert">{failed}</p>}
          <Button onClick={() => askGm(m.boardsAskWords())}>{m.boardsAskOne()}</Button>
        </div>
      )}
    </div>
  );
}

const typesInto = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.matches("input:not([type=range]):not([type=radio]):not([type=checkbox]), textarea");

function OpenBoard({ listing }: { listing: BoardListing }) {
  const { repoId, id } = listing;
  const held = useBoard(repoId, id);
  const { view, data, trouble, busy, edit, undo, redo, canUndo, canRedo, flush } = held;
  // The same file read again is the same board, so an open tab stays open.
  const file = view ? JSON.stringify(view.file) : null;
  const board = useMemo(() => {
    const read = file === null ? null : readBoard(JSON.parse(file));
    return read && "board" in read ? read.board : null;
  }, [file]);
  /** What Google's library threw at this file, told like any other problem of the board. */
  const [refused, setRefused] = useState<{ file: string | null; why: string } | null>(null);
  const readPicture = useCallback(
    (path: string) => window.heygm.game.boardPicture(repoId, path),
    [repoId],
  );
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      // A field keeps its own undo.
      if (!(event.ctrlKey || event.metaKey) || event.altKey || typesInto(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "z") (event.shiftKey ? redo : undo)();
      else if (key === "y") redo();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [undo, redo]);

  if (!view)
    return (
      <main data-boards-main="">
        {trouble?.kind === "failed" && <p role="alert">{trouble.why}</p>}
      </main>
    );
  const problems = refused?.file === file ? [...view.problems, refused.why] : view.problems;
  return (
    <main data-boards-main="">
      <header data-boards-head="">
        <div>
          <h2>{board?.title ?? listing.title}</h2>
          {board?.about && <p>{board.about}</p>}
        </div>
        <span role="status" data-boards-status="">
          {busy ? m.boardSaving() : canUndo ? m.boardSaved() : ""}
        </span>
        <Button size="sm" variant="ghost" disabled={!canUndo} onClick={undo}>
          {m.boardUndo()}
        </Button>
        <Button size="sm" variant="ghost" disabled={!canRedo} onClick={redo}>
          {m.boardRedo()}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            void flush().then(() =>
              askGm(m.boardAskWords({ board: listing.title, game: listing.game })),
            )
          }
        >
          {m.boardAskGm()}
        </Button>
      </header>
      {trouble && (
        <p role="alert" data-boards-trouble="">
          {trouble.kind === "moved" ? m.boardMoved() : trouble.why}
        </p>
      )}
      {problems.length > 0 && (
        <div role="alert" data-boards-trouble="">
          <p>{m.boardProblem()}</p>
          <ul>
            {problems.slice(0, 5).map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              askGm(
                m.boardFixWords({
                  board: listing.title,
                  game: listing.game,
                  problems: problems.slice(0, 5).join("; "),
                }),
              )
            }
          >
            {m.boardFix()}
          </Button>
        </div>
      )}
      {board && Object.keys(data).length > 0 && (
        <PanelBoundary
          key={file}
          card
          onStop={(error) =>
            setRefused({ file, why: error instanceof Error ? error.message : String(error) })
          }
        >
          <Suspense fallback={null}>
            <BoardSurface board={board} data={data} onEdit={edit} readPicture={readPicture} />
          </Suspense>
        </PanelBoundary>
      )}
    </main>
  );
}
