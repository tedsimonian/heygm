import * as m from "@shared/i18n/messages.generated";
import { storyCards } from "@shared/story/card";
import { storyProblems } from "@shared/story/checks";
import {
  emptyContent,
  STORY_PAGE_KINDS,
  type StoryBook,
  type StoryOutline,
  type StoryPage,
  type StoryPageKind,
  type StoryShelf,
  type StoryWriterView,
  storyWaiting,
} from "@shared/story/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { typingTarget } from "../app/notTypingKeys";
import { Button, GroupedPills } from "../design";
import { focusWithRing } from "../design/focus";
import { openGamePath } from "../game/gamePathStore";
import { PickSelect } from "./fields";
import { OutlineEditor } from "./OutlineEditor";
import { lastStory, rememberStory, useStoryAsk } from "./openStory";
import { PageEditor, type PageEditorHandle } from "./PageEditor";
import { PageMore, PageProblems, PageSuggestions, WriteHelp } from "./PageHelp";
import { StoryBoard } from "./StoryBoard";
import { StoryNames } from "./StoryNames";
import { StoryWorld } from "./StoryWorld";
import { SuggestionCard } from "./SuggestionCard";
import { startStory } from "./startStory";
import { kindWord } from "./storyWords";
import "../app/work/work.css";
import "./story.css";

/** What is open over the storyboard and the world: a page, a suggested new page, or the chapters. */
type StoryPlace = { at: "page"; id: string } | { at: "suggestion"; id: string } | { at: "outline" };
type View = "board" | "world";
const viewOf = (kind: StoryPageKind): View => (kind === "scene" ? "board" : "world");

/**
 * The story of a game (docs/story.md, "The screen"): the storyboard of its
 * scenes, the world they happen in, and one page at a time. The person
 * writes and approves; AI only suggests.
 */
export function StoryScreen() {
  const [shelf, setShelf] = useState<StoryShelf | null>(null);
  const [writer, setWriter] = useState<StoryWriterView | null>(null);
  const [projectId, setProjectId] = useState<string | null>(lastStory);
  const [book, setBook] = useState<StoryBook | null>(null);
  const [place, setPlace] = useState<StoryPlace | null>(null);
  const asked = useStoryAsk((s) => s.asked);
  useEffect(() => {
    if (!asked) return;
    setProjectId(asked.projectId);
    setPlace({ at: "page", id: asked.pageId });
    useStoryAsk.setState({ asked: null });
  }, [asked]);
  const [view, setView] = useState<View>("board");
  const [ordering, setOrdering] = useState(false);
  const [removed, setRemoved] = useState<{ id: string; title: string } | null>(null);
  const editor = useRef<PageEditorHandle>(null);
  const main = useRef<HTMLDivElement>(null);
  /** The page left last, whose card gets focus back. */
  const left = useRef<string | null>(null);
  const [landing, setLanding] = useState<string | null>(null);
  const adding = useRef(false);
  const goBack = useRef<(() => void) | null>(null);

  // Escape goes back one place, to the storyboard or the world, before it leaves the story.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
      if (!goBack.current || event.composedPath().some(typingTarget)) return;
      event.preventDefault();
      goBack.current();
    };
    // Ahead of the window's own Escape, which leaves the screen.
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const chosen =
    shelf?.books.find((held) => held.projectId === projectId)?.projectId ??
    [...(shelf?.books ?? [])].sort((a, b) => b.pages - a.pages)[0]?.projectId ??
    null;
  const read = useCallback(async () => {
    const { story } = window.heygm;
    const [nextShelf, nextWriter] = await Promise.all([story.shelf(), story.writer()]);
    setShelf(nextShelf);
    setWriter(nextWriter);
    if (chosen) setBook(await story.book(chosen));
  }, [chosen]);
  useEffect(() => {
    void read().catch(() => {});
    return window.heygm.story.onChange(() => void read().catch(() => {}));
  }, [read]);

  const shown = book?.projectId === chosen ? book : null;
  const problems = useMemo(
    () =>
      shown
        ? storyProblems(
            shown.outline,
            shown.pages
              .filter(({ draft }) => draft.kind !== "note")
              .map(({ id, draft }) => ({ id, content: draft })),
          )
        : [],
    [shown],
  );
  const cards = useMemo(() => (shown ? storyCards(shown) : null), [shown]);
  const page = place?.at === "page" ? shown?.pages.find(({ id }) => id === place.id) : undefined;
  const suggestion =
    place?.at === "suggestion" ? shown?.suggestions.find(({ id }) => id === place.id) : undefined;

  // A page just made lands with its name selected, ready to be typed over.
  useEffect(() => {
    if (landing === null || page?.id !== landing) return;
    const title = main.current?.querySelector<HTMLInputElement>("[data-story-title]");
    title?.focus();
    title?.select();
    setLanding(null);
  }, [landing, page?.id]);

  // Opening a page, or going back, takes away the button that was pressed.
  const at = place ? ("id" in place ? place.id : place.at) : null;
  const drawn = place?.at !== "page" || page !== undefined;
  useEffect(() => {
    if (!drawn) return;
    const last = left.current;
    left.current = at;
    if (at === last || document.activeElement !== document.body) return;
    const find = (selector: string) => main.current?.querySelector<HTMLElement>(selector);
    const to =
      at === null
        ? find(removed?.id === last ? "[data-story-undo]" : `[data-story-item="${last}"]`)
        : find("[data-story-back]");
    if (to) focusWithRing(to);
  }, [at, drawn, removed]);

  if (!shelf) return <div data-story-screen="" />;
  if (!chosen) {
    return (
      <div data-story-screen="">
        <div data-story-empty="">
          <h2>{m.storyEmptyTitle()}</h2>
          <p>{m.storyNoProject()}</p>
          <Button variant="primary" data-story-make-game="" onClick={openGamePath}>
            {m.gameOpenPath()}
          </Button>
        </div>
      </div>
    );
  }

  const open = (next: StoryPlace | null) => {
    setPlace(next);
    setOrdering(false);
    main.current?.scrollTo({ top: 0 });
  };
  const openPage = (id: string) => open({ at: "page", id });
  const back = page ? viewOf(page.draft.kind) : view;
  const saveOutline = async (book: StoryBook, outline: StoryOutline) => {
    await window.heygm.story.saveOutline({ projectId: chosen, outline, revision: book.revision });
    await read();
  };
  const add = async (kind: StoryPageKind) => {
    // A double press makes one page.
    if (adding.current) return;
    adding.current = true;
    try {
      await addPage(kind);
    } finally {
      adding.current = false;
    }
  };
  const addPage = async (kind: StoryPageKind) => {
    const title = m.storyUntitled({ kind: kindWord(kind) });
    const answer = await window.heygm.story.savePage({
      projectId: chosen,
      draft: emptyContent(kind, title),
    });
    if (!answer.saved) return;
    // A new scene comes last in the story, where the storyboard shows it.
    const last = shown?.outline.chapters.at(-1);
    if (kind === "scene" && shown && last)
      await saveOutline(shown, {
        ...shown.outline,
        chapters: shown.outline.chapters.map((chapter) =>
          chapter === last ? { ...last, scenes: [...last.scenes, answer.id] } : chapter,
        ),
      });
    else await read();
    openPage(answer.id);
    setLanding(answer.id);
  };
  const remove = (gone: StoryPage) => {
    const { id, draft } = gone;
    void window.heygm.story.remove({ pageId: id, removed: true });
    setRemoved({ id, title: draft.title });
    setView(viewOf(draft.kind));
    open(null);
  };
  goBack.current = place
    ? () => {
        setView(back);
        void saveFirst().then(() => open(null));
      }
    : null;
  const saveFirst = async () => (await editor.current?.flush()) ?? null;

  return (
    <div data-story-screen="">
      <div data-story-main="" ref={main}>
        <div data-story-inner="">
          {removed ? (
            <p role="status" data-story-row="">
              {m.storyRemoved({ name: removed.title })}
              <Button
                variant="ghost"
                data-story-undo=""
                onClick={() => {
                  void window.heygm.story.remove({ pageId: removed.id, removed: false });
                  openPage(removed.id);
                  setRemoved(null);
                }}
              >
                {m.storyUndo()}
              </Button>
            </p>
          ) : null}
          {place && shown ? (
            <div>
              <Button variant="ghost" data-story-back="" onClick={() => goBack.current?.()}>
                {back === "board" ? m.storyBack() : m.storyBackWorld()}
              </Button>
            </div>
          ) : (
            <header data-story-bar="">
              <h1>{m.storyTitle()}</h1>
              {shelf.books.length > 1 ? (
                <select
                  data-story-select=""
                  aria-label={m.storyProject()}
                  value={chosen}
                  onChange={(event) => {
                    rememberStory(event.target.value);
                    setProjectId(event.target.value);
                    open(null);
                  }}
                >
                  {shelf.books.map((held) => (
                    <option key={held.projectId} value={held.projectId}>
                      {held.projectName}
                    </option>
                  ))}
                </select>
              ) : null}
              <GroupedPills
                name={m.storyTitle()}
                htmlName="story-view"
                value={view}
                options={[
                  { value: "board", label: m.storyBoard() },
                  { value: "world", label: m.storyWorld() },
                ]}
                onChange={(next: View) => {
                  setView(next);
                  setOrdering(false);
                }}
              />
              <span data-story-spacer="" />
              {view === "board" ? (
                <>
                  {shown?.outline.chapters.length ? (
                    <Button
                      variant="ghost"
                      data-story-order=""
                      aria-pressed={ordering}
                      onClick={() => setOrdering(!ordering)}
                    >
                      {ordering ? m.storyOrderDone() : m.storyOrder()}
                    </Button>
                  ) : null}
                  <Button variant="secondary" data-story-add="" onClick={() => void add("scene")}>
                    {m.storyAddSceneLast()}
                  </Button>
                </>
              ) : (
                <PickSelect
                  label={m.storyAddPage()}
                  choices={STORY_PAGE_KINDS.filter((kind) => kind !== "scene").map((kind) => ({
                    value: kind,
                    label: kindWord(kind),
                  }))}
                  onPick={(kind) => void add(kind as StoryPageKind)}
                />
              )}
            </header>
          )}
          {!shown || !cards ? null : page ? (
            <StoryNames cards={cards} pageId={page.id} onOpen={openPage}>
              <PageEditor
                key={page.id}
                handle={editor}
                book={shown}
                page={page}
                asked={shown.suggestions.some(({ pageId }) => pageId === page.id)}
                onOpen={openPage}
                suggestions={<PageSuggestions book={shown} page={page} saveFirst={saveFirst} />}
                problems={
                  <PageProblems
                    book={shown}
                    page={page}
                    problems={problems.filter(({ pageId }) => pageId === page.id)}
                  />
                }
                help={<WriteHelp book={shown} page={page} writer={writer} saveFirst={saveFirst} />}
                more={
                  <PageMore
                    book={shown}
                    page={page}
                    writer={writer}
                    saveFirst={saveFirst}
                    namedIn={[...(cards.names.get(page.id) ?? [])]}
                    onRemove={() => void saveFirst().then(() => remove(page))}
                  />
                }
              />
            </StoryNames>
          ) : suggestion ? (
            <SuggestionCard
              key={suggestion.id}
              suggestion={suggestion}
              onAnswer={async (use) => {
                const { pageId } = await window.heygm.story.answerSuggestion({
                  suggestionId: suggestion.id,
                  use,
                });
                await read();
                open(use && pageId ? { at: "page", id: pageId } : null);
              }}
            />
          ) : place?.at === "outline" ? (
            <OutlineEditor
              key={chosen}
              book={shown}
              problems={problems.filter(({ pageId }) => pageId === undefined)}
            />
          ) : place ? null : (
            <Overview
              book={shown}
              view={view}
              cards={cards}
              ordering={ordering}
              onOpen={open}
              onOrder={(outline) => saveOutline(shown, outline)}
              onStart={async () => {
                await startStory(chosen, shown);
                await read();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** The storyboard or the world, with what waits for the person said first. */
function Overview({
  book,
  view,
  cards,
  ordering,
  onOpen,
  onOrder,
  onStart,
}: {
  book: StoryBook;
  view: View;
  cards: ReturnType<typeof storyCards>;
  ordering: boolean;
  onOpen: (place: StoryPlace) => void;
  onOrder: (outline: StoryOutline) => Promise<void>;
  onStart: () => Promise<void>;
}) {
  const pages = book.pages.filter(({ draft }) => viewOf(draft.kind) === view);
  const held = new Set(pages.map(({ id }) => id));
  // A page nobody has made yet is news on both.
  const fresh = book.suggestions.filter(({ pageId }) => pageId === undefined);
  const waiting = storyWaiting({
    pages,
    suggestions: book.suggestions.filter(({ pageId }) => pageId && held.has(pageId)),
  });
  const openPage = (id: string) => onOpen({ at: "page", id });
  if (book.pages.length + fresh.length === 0)
    return (
      <div data-story-empty="">
        <h2>{m.storyEmptyTitle()}</h2>
        <p>{m.storyEmptyBody()}</p>
        <Button variant="primary" data-story-start="" onClick={() => void onStart()}>
          {m.storyStart()}
        </Button>
      </div>
    );
  return (
    <>
      {pages.length ? (
        <p role="status" data-story-waiting="">
          {waiting
            ? `${m.storyWaiting({ count: waiting })} · ${m.storyOnlyApproved()}`
            : m.storyAllApproved()}
        </p>
      ) : null}
      {fresh.length ? (
        <section aria-label={m.storySuggestions()}>
          <h3>{m.storySuggestions()}</h3>
          {fresh.map(({ id, change }) => (
            <button
              key={id}
              type="button"
              className="fm-work-row"
              data-story-item={id}
              onClick={() => onOpen({ at: "suggestion", id })}
            >
              <i className="fm-lamp" data-tone="need" />
              <b>{m.storyNewTitle({ title: change.title ?? "" })}</b>
              <time>{m.storyRowOpen()}</time>
            </button>
          ))}
        </section>
      ) : null}
      {view === "world" ? (
        <StoryWorld book={book} cards={cards} onOpen={openPage} />
      ) : (
        <>
          {pages.length === 0 && book.outline.chapters.length === 0 ? (
            <p data-story-hint="">{m.storyNoScenes()}</p>
          ) : null}
          <StoryBoard book={book} ordering={ordering} onOpen={openPage} onOrder={onOrder} />
          <div>
            <Button
              variant="ghost"
              data-story-item="outline"
              onClick={() => onOpen({ at: "outline" })}
            >
              {m.storyEditChapters()}
            </Button>
          </div>
        </>
      )}
    </>
  );
}
