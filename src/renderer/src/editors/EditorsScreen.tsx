import { type EditorListing, readEditor } from "@shared/editors/editor";
import * as m from "@shared/i18n/messages.generated";
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useShellStore } from "../app/store";
import { Button, IconButton } from "../design";
import { PanelBoundary } from "../personal/panelBoundary";
import { useDrafts } from "./drafts";
import { useEditor } from "./useEditor";
import "./editors.css";

// Google's library loads with the first editor, not with the window.
const EditorSurface = lazy(() =>
  import("./EditorSurface").then((loaded) => ({ default: loaded.EditorSurface })),
);
const keyOf = ({ repoId, id }: { repoId: string; id: string }) => `${repoId}/${id}`;
/** The editor open last, kept while the window runs. */
let lastOpen: string | null = null;

/** Puts words about an editor in the message box, for the person to finish and send. */
function askGm(words: string): void {
  const shell = useShellStore.getState();
  shell.setView("home");
  shell.beginDraft(words);
}

/**
 * The editors of the person's games (docs/game-editors.md): each shows one
 * system of a game, such as its powers, and what is changed on it is changed
 * in the game.
 */
export function EditorsScreen() {
  const [editors, setEditors] = useState<EditorListing[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [openKey, setOpenKey] = useState(lastOpen);
  const drafts = useDrafts();
  const read = useCallback(
    () =>
      window.heygm.game.editors().then(
        (found) => {
          setEditors(found);
          setFailed(null);
        },
        (caught: Error) => {
          setEditors((held) => held ?? []);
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

  if (!editors) return <div data-editors-screen="" />;
  const open = editors.find((editor) => keyOf(editor) === openKey) ?? editors[0];
  const games = [...new Map(editors.map(({ repoId, game }) => [repoId, game]))];
  return (
    <div data-editors-screen="">
      {open ? (
        <>
          <nav data-editors-list="" aria-label={m.editorsTitle()}>
            {games.map(([repoId, game]) => (
              <section key={repoId}>
                <h3>{game}</h3>
                {editors
                  .filter((editor) => editor.repoId === repoId)
                  .map((editor) => (
                    <button
                      key={editor.id}
                      type="button"
                      data-editors-item={editor.id}
                      aria-current={editor === open || undefined}
                      onClick={() => {
                        lastOpen = keyOf(editor);
                        setOpenKey(lastOpen);
                      }}
                    >
                      {editor.title}
                      {drafts.has(keyOf(editor)) && (
                        <span data-editors-unsaved="" role="img" aria-label={m.editorUnsaved()} />
                      )}
                    </button>
                  ))}
              </section>
            ))}
            <Button size="sm" variant="ghost" onClick={() => askGm(m.editorsAskWords())}>
              {m.editorsAskOne()}
            </Button>
          </nav>
          <OpenEditor key={keyOf(open)} listing={open} />
        </>
      ) : (
        <div data-editors-empty="">
          <h2>{m.editorsEmptyTitle()}</h2>
          <p>{m.editorsEmptyBody()}</p>
          {failed && <p role="alert">{failed}</p>}
          <Button onClick={() => askGm(m.editorsAskWords())}>{m.editorsAskOne()}</Button>
        </div>
      )}
    </div>
  );
}

const typesInto = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.matches("input:not([type=range]):not([type=radio]):not([type=checkbox]), textarea");

function OpenEditor({ listing }: { listing: EditorListing }) {
  const { repoId, id } = listing;
  const held = useEditor(repoId, id);
  const { view, data, trouble, unsaved, saving, edit, undo, redo, save } = held;
  // The same file read again is the same editor, so an open tab stays open.
  const file = held.file === undefined ? null : JSON.stringify(held.file);
  const editor = useMemo(() => {
    const read = file === null ? null : readEditor(JSON.parse(file));
    return read && "editor" in read ? read.editor : null;
  }, [file]);
  /** What Google's library threw at this file, told like any other problem of the editor. */
  const [refused, setRefused] = useState<{ file: string | null; why: string } | null>(null);
  const readPicture = useCallback(
    (path: string) => window.heygm.game.editorPicture(repoId, path),
    [repoId],
  );
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "s") void save();
      // A field keeps its own undo.
      else if (typesInto(event.target)) return;
      else if (key === "z") (event.shiftKey ? redo : undo)();
      else if (key === "y") redo();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [undo, redo, save]);

  if (!view)
    return (
      <main data-editors-main="">
        {trouble?.kind === "failed" && <p role="alert">{trouble.why}</p>}
      </main>
    );
  const problems = refused?.file === file ? [...view.problems, refused.why] : view.problems;
  return (
    <main data-editors-main="">
      <header data-editors-head="">
        <h2>{editor?.title ?? listing.title}</h2>
        <span data-editors-actions="">
          <span role="status" data-editors-status="">
            {saving
              ? m.editorSaving()
              : unsaved
                ? m.editorUnsaved()
                : held.savedOnce
                  ? m.editorSaved()
                  : ""}
          </span>
          <IconButton label={m.editorUndo()} disabled={!held.canUndo} onClick={undo}>
            ↶
          </IconButton>
          <IconButton label={m.editorRedo()} disabled={!held.canRedo} onClick={redo}>
            ↷
          </IconButton>
          {unsaved && (
            <Button size="sm" variant="ghost" onClick={held.discard}>
              {m.editorDiscard()}
            </Button>
          )}
          <Button
            size="sm"
            disabled={!unsaved || saving}
            aria-keyshortcuts="Control+S Meta+S"
            onClick={() => void save()}
          >
            {m.editorSave()}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => askGm(m.editorAskWords({ editor: listing.title, game: listing.game }))}
          >
            {m.editorAskGm()}
          </Button>
        </span>
      </header>
      {editor?.about && <p data-editors-about="">{editor.about}</p>}
      {trouble && (
        <div role="alert" data-editors-trouble="">
          <p>{trouble.kind === "moved" ? m.editorMoved() : trouble.why}</p>
          {trouble.kind === "moved" && (
            <div data-editors-choice="">
              <Button size="sm" onClick={held.keepMine}>
                {m.editorMovedMine()}
              </Button>
              <Button size="sm" variant="secondary" onClick={held.discard}>
                {m.editorMovedTheirs()}
              </Button>
            </div>
          )}
        </div>
      )}
      {problems.length > 0 && (
        <div role="alert" data-editors-trouble="">
          <p>{m.editorProblem()}</p>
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
                m.editorFixWords({
                  editor: listing.title,
                  game: listing.game,
                  problems: problems.slice(0, 5).join("; "),
                }),
              )
            }
          >
            {m.editorFix()}
          </Button>
        </div>
      )}
      {editor && Object.keys(data).length > 0 && (
        <PanelBoundary
          key={`${file === refused?.file}`}
          card
          onStop={(error) =>
            setRefused({ file, why: error instanceof Error ? error.message : String(error) })
          }
        >
          <Suspense fallback={null}>
            <EditorSurface
              editor={editor}
              file={held.file}
              data={data}
              onEdit={edit}
              readPicture={readPicture}
            />
          </Suspense>
        </PanelBoundary>
      )}
    </main>
  );
}
