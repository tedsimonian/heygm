import {
  type Editor,
  type EditorData,
  type EditorListing,
  readEditor,
  sourceOf,
} from "@shared/editors/editor";
import { type LostLink, lostLinks, nameAt } from "@shared/editors/links";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCommandKeys } from "../app/keyHints";
import { Button } from "../design";
import { SAVE_PICTURE_EVENT } from "../design/cards/PictureViewer";
import { Disclosure } from "../design/panel/Disclosure";
import { runLight } from "../design/savedLight";
import { PanelBoundary } from "../personal/panelBoundary";
import { ConnectsScreen } from "./ConnectsScreen";
import { useDrafts } from "./drafts";
import { EditorPicture } from "./EditorPicture";
import type { LinkTo } from "./EditorSurface";
import { knowNames, knownName } from "./known";
import { AskGm, tellGm, WhoseChange } from "./questions";
import { useConnected } from "./useConnected";
import { useEditor } from "./useEditor";
import "./editors.css";

// Google's library loads with the first editor, not with the window.
const EditorSurface = lazy(() =>
  import("./EditorSurface").then((loaded) => ({ default: loaded.EditorSurface })),
);
const keyOf = ({ repoId, id }: { repoId: string; id: string }) => `${repoId}/${id}`;
/** The editor open last, kept while the window runs; null is the page of all of them. */
let lastOpen: string | null = null;
/** How long a short message stays at the foot of the page. */
const SAID_MS = 5_000;

type Back = { key: string; title: string; opened: LinkTo | null };
/** The page of how a game connects, among the editors' own keys; no editor's id has a slash. */
const CONNECTS = "connects/";
/** The thing of each game that was open last, in an editor or in the picture, by its key there. */
const lastThing = new Map<string, string>();
/** How many editors there were when the GM was asked for one, until it is here. */
let askedAt: number | null = null;
const LOOK_MS = 10_000;
const LOST_SHOWN = 5;

/** A light and its words: a light alone would say nothing. */
const Waiting = ({ count }: { count: number }) => (
  <small data-editors-unsaved="">
    <i data-light="wait" />
    {m.editorUnsaved({ count })}
  </small>
);

const ToLook = ({ count }: { count: number }) =>
  count > 0 && (
    <small data-editors-unsaved="">
      <i data-light="wait" />
      {m.connectsLook({ count })}
    </small>
  );

/**
 * The editors of the person's games (docs/game-editors.md): each shows one
 * system of a game, such as its powers, and what is changed on it is changed
 * in the game.
 */
export function EditorsScreen() {
  const [editors, setEditors] = useState<EditorListing[] | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  /** With more than one game, each editor stands under the name of its own. */
  const [named, setNamed] = useState(false);
  const [openKey, setOpenKey] = useState(lastOpen);
  const [goTo, setGoTo] = useState<LinkTo | undefined>(undefined);
  /** The editor a link was pressed in, and the record that was open there. */
  const [back, setBack] = useState<Back | null>(null);
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = useCallback((words: string) => {
    clearTimeout(timer.current);
    setSaid(words);
    timer.current = setTimeout(() => setSaid(""), SAID_MS);
  }, []);
  const drafts = useDrafts();
  const connected = useConnected(editors, drafts, {
    page: openKey,
    watching: openKey?.startsWith(CONNECTS) ?? false,
  });
  const [, draw] = useState(0);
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
    void window.heygm.repos
      .list()
      .then((all) => setNamed(all.filter(({ kind }) => kind === "project").length > 1))
      .catch(() => {});
    const again = () => void read();
    window.addEventListener("focus", again);
    const every = setInterval(again, LOOK_MS);
    return () => {
      window.removeEventListener("focus", again);
      clearInterval(every);
      clearTimeout(timer.current);
    };
  }, [read]);

  if (!editors) return <div data-editors-screen="" />;
  const open = editors.find((editor) => keyOf(editor) === openKey);
  const picture = editors.find(({ repoId }) => openKey === `${CONNECTS}${repoId}`);
  const found = picture && connected.get(picture.repoId);
  if (askedAt !== null && editors.length > askedAt) askedAt = null;
  const games = [...new Map(editors.map(({ repoId, game }) => [repoId, game]))];
  const show = (key: string | null) => {
    lastOpen = key;
    setOpenKey(key);
    setGoTo(undefined);
    setBack(null);
  };
  /** Opens a record where it is shown: here when this editor shows its list, else in the first that does. */
  const openLink = (from: EditorListing, at: LinkTo, opened: LinkTo | null, name?: string) => {
    const shows = (editor: EditorListing) => editor.shows.includes(at.source);
    const to = shows(from)
      ? from
      : editors.find((editor) => editor.repoId === from.repoId && shows(editor));
    if (!to) return null;
    return () => {
      if (to !== from) show(keyOf(to));
      if (to !== from || (opened && (opened.source !== at.source || opened.id !== at.id)))
        setBack({ key: keyOf(from), title: (to === from && name) || from.title, opened });
      setGoTo({ ...at });
    };
  };
  return (
    <div data-editors-screen="">
      {editors.length === 0 ? (
        <main data-editors-main="">
          <div data-editors-empty="">
            <h2>{askedAt === null ? m.editorsEmptyTitle() : m.editorsMakingTitle()}</h2>
            {askedAt === null ? (
              <p>{m.editorsEmptyBody()}</p>
            ) : (
              <p role="status">{m.editorsAsked()}</p>
            )}
            {askedAt === null && <p>{m.editorsEmptyHow()}</p>}
            {failed && <p role="alert">{failed}</p>}
            <Button size="lg" onClick={() => setAsking(true)}>
              {m.editorsAskOne()}
            </Button>
          </div>
        </main>
      ) : (
        <>
          <nav data-editors-list="" aria-label={m.editorsTitle()}>
            <button
              type="button"
              data-editors-item=""
              aria-current={open || found ? undefined : "page"}
              onClick={() => show(null)}
            >
              {m.editorsAll()}
            </button>
            {games.map(([repoId, game]) => (
              <section key={repoId}>
                {named && <h3>{game}</h3>}
                {editors
                  .filter((editor) => editor.repoId === repoId)
                  .map((editor) => (
                    <button
                      key={editor.id}
                      type="button"
                      data-editors-item={editor.id}
                      aria-current={editor === open ? "page" : undefined}
                      onClick={() => show(keyOf(editor))}
                    >
                      {editor.title}
                      {drafts.has(keyOf(editor)) && (
                        <Waiting count={drafts.get(keyOf(editor))?.count ?? 1} />
                      )}
                    </button>
                  ))}
                {connected.has(repoId) && (
                  <>
                    {!named && <hr />}
                    <button
                      type="button"
                      data-editors-item=""
                      data-editors-connects=""
                      aria-current={repoId === picture?.repoId ? "page" : undefined}
                      onClick={() => show(`${CONNECTS}${repoId}`)}
                    >
                      {m.connectsTitle()}
                      <ToLook count={connected.get(repoId)?.look.length ?? 0} />
                    </button>
                  </>
                )}
              </section>
            ))}
          </nav>
          {open ? (
            <OpenEditor
              key={keyOf(open)}
              listing={open}
              say={say}
              goTo={goTo}
              openLink={openLink}
              back={
                back && {
                  title: back.title,
                  go: () => {
                    if (back.key !== keyOf(open)) show(back.key);
                    else setBack(null);
                    if (back.opened) setGoTo({ ...back.opened });
                  },
                }
              }
            />
          ) : picture && found ? (
            <ConnectsScreen
              key={picture.repoId}
              repoId={picture.repoId}
              found={found}
              picked={lastThing.get(picture.repoId) ?? null}
              onPick={(thing) => {
                if (thing) lastThing.set(picture.repoId, thing.key);
                else lastThing.delete(picture.repoId);
                draw((n) => n + 1);
              }}
              onOpen={(thing, editor) => {
                lastThing.set(picture.repoId, thing.key);
                show(`${picture.repoId}/${editor}`);
                setBack({ key: openKey ?? "", title: m.connectsTitle(), opened: null });
                setGoTo({ source: thing.source, id: thing.id });
              }}
            />
          ) : (
            <main data-editors-main="">
              <header data-editors-head="">
                <div>
                  <h2>{m.editorsTitle()}</h2>
                  <p>{m.editorsAllBody()}</p>
                </div>
                <Button variant="secondary" onClick={() => setAsking(true)}>
                  {m.editorsAskOne()}
                </Button>
              </header>
              {failed && <p role="alert">{failed}</p>}
              {askedAt !== null && <p role="status">{m.editorsAsked()}</p>}
              {games.map(([repoId, game]) => (
                <section key={repoId} data-editors-game="">
                  {named && <h3>{game}</h3>}
                  <div data-editors-cards="">
                    {editors
                      .filter((editor) => editor.repoId === repoId)
                      .map((editor) => (
                        <EditorCard
                          key={editor.id}
                          listing={editor}
                          unsaved={drafts.get(keyOf(editor))?.count ?? 0}
                          onOpen={() => show(keyOf(editor))}
                        />
                      ))}
                  </div>
                </section>
              ))}
            </main>
          )}
        </>
      )}
      {asking && (
        <AskGm
          about="all"
          title={m.editorsAskTitle()}
          hint={m.editorsAskHint()}
          worded={(words) => m.editorsAskWords({ words })}
          onBack={() => setAsking(false)}
          onSent={() => {
            setAsking(false);
            askedAt = editors.length;
          }}
        />
      )}
      <p role="status" data-editors-said={said ? "shown" : ""}>
        {said}
      </p>
    </div>
  );
}

/** One editor in the list of all: what it looks like, its name, and what is waiting on it. */
function EditorCard({
  listing,
  unsaved,
  onOpen,
}: {
  listing: EditorListing;
  unsaved: number;
  onOpen: () => void;
}) {
  const { repoId, id, title } = listing;
  const [found, setFound] = useState<{ editor: Editor | null; data: EditorData } | null>(null);
  useEffect(() => {
    let here = true;
    window.heygm.game.editor(repoId, id).then(
      ({ file, data }) => {
        const read = readEditor(file);
        if (here) setFound({ editor: "editor" in read ? read.editor : null, data });
      },
      () => here && setFound({ editor: null, data: {} }),
    );
    return () => {
      here = false;
    };
  }, [repoId, id]);
  const opens = !found || (found.editor && Object.keys(found.data).length > 0);
  return (
    <button type="button" data-editors-card={id} onClick={onOpen}>
      <EditorPicture editor={found?.editor ?? null} data={found?.data ?? {}} />
      <span>
        <b>{title}</b>
        {!opens ? (
          <small>
            <i data-light="bad" />
            {m.editorWontOpen()}
          </small>
        ) : unsaved > 0 ? (
          <Waiting count={unsaved} />
        ) : (
          found?.editor?.about && <small data-editors-about="">{found.editor.about}</small>
        )}
      </span>
    </button>
  );
}

const typesInto = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.matches("input:not([type=range]):not([type=radio]):not([type=checkbox]), textarea");

function OpenEditor({
  listing,
  say,
  goTo,
  openLink,
  back,
}: {
  listing: EditorListing;
  say: (words: string) => void;
  goTo: LinkTo | undefined;
  openLink: (
    from: EditorListing,
    at: LinkTo,
    opened: LinkTo | null,
    name?: string,
  ) => (() => void) | null;
  back: { title: string; go: () => void } | null;
}) {
  const { repoId, id } = listing;
  const screen = useRef<HTMLElement>(null);
  const lamp = useRef<HTMLElement>(null);
  const [opened, setOpened] = useState<LinkTo | null>(null);
  const held = useEditor(repoId, id);
  const { view, data, trouble, clash, unsaved, saving, edit, undo, redo } = held;
  const [asking, setAsking] = useState(false);
  /** Whether the GM was told of these problems already. */
  const [told, setTold] = useState(false);
  // The same file read again is the same editor, so an open tab stays open.
  const file = held.file === undefined ? null : JSON.stringify(held.file);
  const editor = useMemo(() => {
    const read = file === null ? null : readEditor(JSON.parse(file));
    return read && "editor" in read ? read.editor : null;
  }, [file]);
  /** What Google's library threw at this file, told like any other problem of the editor. */
  const [refused, setRefused] = useState<{ file: string | null; why: string } | null>(null);
  /** What a test failed with, on the game's own numbers too; a new script or a mended rule starts over. */
  const [broken, setBroken] = useState<{ tries: string; why: string } | null>(null);
  const readPicture = useCallback(
    (path: string) => window.heygm.game.editorPicture(repoId, path),
    [repoId],
  );
  /** Puts a save in words once it is in the game. */
  const done = useCallback(
    async (saved: Promise<boolean>) => {
      const count = unsaved;
      if (!(await saved)) return;
      say(m.editorSaved({ count }));
      runLight(
        screen.current?.querySelector('[aria-pressed="true"]:is([data-thing], [data-point])'),
        lamp.current,
      );
    },
    [unsaved, say],
  );
  const saveKeys = useCommandKeys("viewer.save-picture");
  const save = useCallback(() => void done(held.save()), [done, held.save]);
  const discard = () => {
    held.discard();
    say(clash ? m.editorTheirs() : m.editorDiscarded());
  };
  useEffect(() => {
    // A question over the page has the keys.
    if (clash || asking) return;
    const down = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      const key = event.key.toLowerCase();
      // A field keeps its own undo.
      if (typesInto(event.target)) return;
      else if (key === "z") (event.shiftKey ? redo : undo)();
      else if (key === "y") redo();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", down);
    window.addEventListener(SAVE_PICTURE_EVENT, save);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener(SAVE_PICTURE_EVENT, save);
    };
  }, [undo, redo, save, clash, asking]);
  // The app's own key for Save comes as its event; the page never hears that key.

  const lost = useMemo(() => {
    if (!editor || Object.keys(data).length === 0) return [];
    knowNames(repoId, editor, data);
    return lostLinks(editor, data);
  }, [editor, data, repoId]);
  const lostWords = ({ name, source, to }: LostLink) =>
    m.editorLost({ name, gone: knownName(repoId, source, to) ?? to });
  const tries = JSON.stringify(view?.tries);
  const problems = [
    ...(view?.problems ?? []),
    ...(refused?.file === file ? [refused.why] : []),
    ...(broken && broken.tries === tries ? [broken.why] : []),
    ...(trouble?.kind === "failed" && !view ? [trouble.why] : []),
  ];
  const fix = async () => {
    setTold(true);
    const words = m.editorFixWords({
      editor: listing.title,
      game: listing.game,
      problems: [...problems, ...lost.map(lostWords)].slice(0, 5).join("; "),
    });
    if (await tellGm(words)) say(m.editorAsked());
    else {
      setTold(false);
      say(m.editorAskFailed());
    }
  };
  const askToFix = (main: boolean) => (
    <Button variant={main ? "primary" : "secondary"} disabled={told} onClick={() => void fix()}>
      {m.editorFix()}
    </Button>
  );
  const why = problems.length > 0 && (
    <Disclosure label={m.editorProblemWhy()}>
      <ul>
        {problems.slice(0, 5).map((problem) => (
          <li key={problem}>{problem}</li>
        ))}
      </ul>
    </Disclosure>
  );
  if (!view && !trouble) return <main data-editors-main="" />;
  if (!view || !editor || Object.keys(data).length === 0)
    return (
      <main data-editors-main="">
        <div data-editors-empty="">
          <h2>{m.editorWontOpenTitle({ editor: listing.title })}</h2>
          <p>{m.editorWontOpenBody()}</p>
          <div data-editors-choice="">
            {askToFix(true)}
            <Button variant="ghost" onClick={() => void held.again()}>
              {m.editorAgain()}
            </Button>
          </div>
          {why}
        </div>
      </main>
    );
  return (
    <main ref={screen} data-editors-main="">
      <header data-editors-head="">
        <div>
          {back && (
            <Button size="sm" variant="secondary" onClick={back.go}>
              {m.editorBackTo({ editor: back.title })}
            </Button>
          )}
          <h2>{editor.title}</h2>
          <p role="status">
            <i ref={lamp} data-light={unsaved ? "wait" : "good"} />
            {saving
              ? m.editorSaving()
              : unsaved
                ? m.editorNotInGame({ count: unsaved })
                : m.editorSame()}
          </p>
        </div>
        <Button variant="ghost" onClick={() => setAsking(true)}>
          {m.editorAskGm()}
        </Button>
        <Button variant="ghost" disabled={!held.canUndo} onClick={undo}>
          {m.editorUndo()}
        </Button>
        <Button variant="ghost" disabled={!held.canRedo} onClick={redo}>
          {m.editorRedo()}
        </Button>
        {unsaved > 0 && (
          <Button variant="ghost" onClick={discard}>
            {m.editorDiscard()}
          </Button>
        )}
        <Button
          data-editors-save=""
          disabled={!unsaved || saving}
          aria-keyshortcuts={saveKeys["aria-keyshortcuts"]}
          onClick={save}
        >
          {unsaved ? m.editorSaveCount({ count: unsaved }) : m.editorSave()}
        </Button>
      </header>
      {editor.about && <p data-editors-about="">{editor.about}</p>}
      {trouble?.kind === "failed" && (
        <div role="alert" data-editors-trouble="">
          <p>{trouble.why}</p>
        </div>
      )}
      {problems.length > 0 && (
        <div role="alert" data-editors-trouble="">
          <p>{m.editorProblem()}</p>
          {why}
          {askToFix(false)}
        </div>
      )}
      {lost.length > 0 && (
        <div role="status" data-editors-trouble="" data-editors-lost="">
          {lost.slice(0, LOST_SHOWN).map((link) => {
            const go =
              link.path &&
              openLink(listing, { source: sourceOf(editor, link.path), id: link.id }, null);
            return (
              <p key={JSON.stringify(link)}>
                {lostWords(link)}{" "}
                {go && (
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`${m.editorOpenLink()}: ${link.name}`}
                    onClick={go}
                  >
                    {m.editorOpenLink()}
                  </Button>
                )}
              </p>
            );
          })}
          {lost.length > LOST_SHOWN && (
            <p>{m.editorLostMore({ count: formatNumber(lost.length - LOST_SHOWN) })}</p>
          )}
        </div>
      )}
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
            saved={held.saved}
            tries={view.tries}
            game={view.runs ? listing : undefined}
            onBroken={(why) => setBroken({ tries, why })}
            onEdit={edit}
            readPicture={readPicture}
            place={keyOf(listing)}
            goTo={goTo}
            openLink={(path, record) =>
              openLink(
                listing,
                { source: sourceOf(editor, path), id: record },
                opened,
                opened ? knownName(repoId, opened.source, opened.id) : undefined,
              )
            }
            onOpen={(at) => {
              setOpened(at);
              if (at) lastThing.set(repoId, nameAt(at.source, at.id));
            }}
          />
        </Suspense>
      </PanelBoundary>
      {clash && (
        <WhoseChange
          editor={editor}
          clash={clash}
          onMine={() => void done(held.keepMine())}
          onTheirs={discard}
          onBack={held.later}
        />
      )}
      {asking && (
        <AskGm
          about={keyOf(listing)}
          title={m.editorAskTitle({ editor: editor.title })}
          hint={m.editorAskHint()}
          worded={(words) => m.editorAskWords({ editor: listing.title, game: listing.game, words })}
          onBack={() => setAsking(false)}
          onSent={() => {
            setAsking(false);
            say(m.editorAsked());
          }}
        />
      )}
    </main>
  );
}
