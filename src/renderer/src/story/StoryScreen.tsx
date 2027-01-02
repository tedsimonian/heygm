import * as m from "@shared/i18n/messages.generated";
import { storyCards } from "@shared/story/card";
import { type StoryProblem, storyProblems } from "@shared/story/checks";
import { storyLine, storyParts, storyQuests, storyTies } from "@shared/story/parts";
import {
  emptyContent,
  STORY_PAGE_KINDS,
  type StoryBook,
  type StoryOutline,
  type StoryPage,
  type StoryPageKind,
  type StoryPartId,
  type StoryShelf,
  type StoryWriterView,
  storyWaiting,
} from "@shared/story/types";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { typingTarget } from "../app/notTypingKeys";
import { Button, GroupedPills } from "../design";
import { focusWithRing } from "../design/focus";
import { openGamePath } from "../game/gamePathStore";
import { Ask, type AskStart } from "./Ask";
import {
  type Desk,
  DeskProvider,
  type StoryToolId,
  type StoryView,
  withFirstChapters,
} from "./desk";
import { Finds } from "./Finds";
import { PickSelect } from "./fields";
import { InGame } from "./InGame";
import { Lines } from "./Lines";
import { landInNew } from "./landInNew";
import { OutlineEditor } from "./OutlineEditor";
import { lastStory, openWriterSettings, rememberStory, useStoryAsk } from "./openStory";
import { PageEditor } from "./PageEditor";
import { PageMore, PageProblems, PageSuggestions, WriteHelp } from "./PageHelp";
import { PagePanel } from "./PagePanel";
import { Cast, People } from "./People";
import { GameCount } from "./Pieces";
import { MoreTools, Plan } from "./Plan";
import { happens } from "./pagesOf";
import { ReadBook } from "./ReadBook";
import { Begin, Choose, Deal, NoStory, Parts, Paste, WAYS } from "./Start";
import { StoryNames } from "./StoryNames";
import { StoryWorld } from "./StoryWorld";
import { SuggestionCard } from "./SuggestionCard";
import { changeOutline, type Saves, SavesContext, saveAll } from "./saves";
import { kindWord } from "./storyWords";
import { Taste } from "./Taste";
import { wishToMoment } from "./typed";
import { WriteDesk } from "./WriteDesk";
import "../app/work/work.css";
import "./story.css";
import "./storyDesk.css";

/** What is open over the story's views, each with its way back to what it was opened from. */
type StoryPlace =
  | { at: "page"; id: string }
  | { at: "suggestion"; id: string }
  | { at: "tool"; tool: StoryToolId }
  | { at: "ask"; start: AskStart }
  | { at: "paste" | "deal" | "parts" | "choose" }
  /** The blind test, with where it was opened: Help me write on a page, or Settings. */
  | { at: "taste"; pageId?: string };

/** What in the view a place was opened from, which gets focus back. */
const opener = (place: StoryPlace): string | null =>
  place.at === "page" || place.at === "suggestion"
    ? `[data-story-item="${place.id}"]`
    : place.at === "tool"
      ? `[data-story-tool="${place.tool}"]`
      : place.at === "parts"
        ? "[data-story-change-parts]"
        : null;
/** These bring their own way out; every other place has Back above it. */
const OWN_WAY_OUT: readonly StoryPlace["at"][] = ["ask", "paste", "deal", "parts"];

/**
 * The story of a game (docs/story.md, "The screen"): its plan from the
 * beginning to the end, a page to write on, the whole of it to read, and
 * what of it is in the game. The person writes and approves; AI only suggests.
 */
export function StoryScreen() {
  const [shelf, setShelf] = useState<StoryShelf | null>(null);
  /** What each game calls itself, by its project. */
  const [titles, setTitles] = useState<ReadonlyMap<string, string>>(new Map());
  const [writer, setWriter] = useState<StoryWriterView | null>(null);
  const [projectId, setProjectId] = useState<string | null>(lastStory);
  const [book, setBook] = useState<StoryBook | null>(null);
  const [places, setPlaces] = useState<readonly StoryPlace[]>([]);
  const [card, setCard] = useState<string | null>(null);
  const [view, setView] = useState<StoryView>("plan");
  const [sceneId, setSceneId] = useState<string | null>(null);
  /** The page made last, whose card lands on the plan. */
  const [fresh, setFresh] = useState<string | null>(null);
  const [saves] = useState<Saves>(() => new Set());
  const [removed, setRemoved] = useState<{ id: string; title: string } | null>(null);
  /** The page whose Help me write the blind test was opened from, to come back to. */
  const [helped, setHelped] = useState<string | null>(null);
  const [landing, setLanding] = useState<string | null>(null);
  const main = useRef<HTMLDivElement>(null);
  const adding = useRef(false);
  const goBack = useRef<(() => void) | null>(null);
  /** What gets focus once the place or the card that had it is gone. */
  const returnTo = useRef<string | null>(null);
  const place = places.at(-1);

  const asked = useStoryAsk((s) => s.asked);
  useEffect(() => {
    if (!asked) return;
    if (asked === "taste") setPlaces([{ at: "taste" }]);
    else {
      setProjectId(asked.projectId);
      setPlaces([{ at: "page", id: asked.pageId }]);
    }
    setCard(null);
    useStoryAsk.setState({ asked: null });
  }, [asked]);

  // Escape goes back one place before it leaves the story.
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

  useEffect(() => {
    window.heygm.game.list().then(
      (games) => setTitles(new Map(games.map(({ repoId, name }) => [repoId, name]))),
      // Without the titles, a game goes by its project's name.
      () => {},
    );
  }, []);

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
  const project = shelf?.books.find((held) => held.projectId === chosen)?.projectName ?? "";
  const title = titles.get(chosen ?? "") || project;
  const game = title === project ? title : `${title} (${project})`;

  const go = async (next: readonly StoryPlace[], then?: () => void) => {
    if (!(await saveAll(saves))) return;
    setPlaces(next);
    setCard(null);
    setHelped(null);
    then?.();
    main.current?.scrollTo({ top: 0 });
  };
  const open = (next: StoryPlace) => {
    returnTo.current = null;
    return go([...places, next]);
  };
  const changeBook = async (next: (outline: StoryOutline) => StoryOutline) => {
    if (!chosen) return;
    await changeOutline(chosen, next);
    await read();
  };
  const openTool = async (tool: StoryToolId) => {
    if (tool !== "main") return open({ at: "tool", tool });
    if (!chosen || !shown || adding.current) return;
    const { main: held } = shown.outline;
    if (held && shown.pages.some(({ id }) => id === held)) return open({ at: "page", id: held });
    adding.current = true;
    try {
      const draft = emptyContent("lore", m.storyMainTitle());
      const answer = await window.heygm.story.savePage({ projectId: chosen, draft });
      if (!answer.saved) return;
      await changeBook((outline) => ({ ...outline, main: answer.id }));
      landInNew(() => void open({ at: "page", id: answer.id }), "[data-story-body]");
    } finally {
      adding.current = false;
    }
  };
  const acts = useRef({ open, openTool, go, changeBook });
  acts.current = { open, openTool, go, changeBook };
  const desk = useMemo<Desk | null>(() => {
    if (!shown) return null;
    const cards = storyCards(shown);
    return {
      book: shown,
      game,
      cards,
      parts: storyParts(shown) ?? [],
      line: storyLine(shown),
      quests: storyQuests(shown),
      ties: storyTies(shown, cards.names),
      fresh,
      show: (next) => void acts.current.go([], () => setView(next)),
      card: (id) => void saveAll(saves).then((saved) => saved && setCard(id)),
      page: (id) => void acts.current.open({ at: "page", id }),
      write: (id) =>
        void acts.current.go([], () => {
          setSceneId(id);
          setView("write");
        }),
      ask: (start) => void acts.current.open({ at: "ask", start }),
      tool: (tool) => void acts.current.openTool(tool),
      changeBook: (next) => acts.current.changeBook(next),
    };
  }, [shown, game, fresh, saves]);

  const held = (id: string | null | undefined) => shown?.pages.find((page) => page.id === id);
  const page = place?.at === "page" ? held(place.id) : undefined;
  const aside = place ? undefined : held(card);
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

  // Opening a place, or going back, takes away the button that was pressed.
  const at = `${places.length} ${place?.at ?? view} ${card ?? ""}`;
  const drawn = desk !== null && (place?.at !== "page" || page !== undefined);
  // biome-ignore lint/correctness/useExhaustiveDependencies: each place opened or left moves focus once
  useEffect(() => {
    if (!drawn || card) return;
    const frame = requestAnimationFrame(() => {
      const find = (selector: string | null) =>
        selector ? main.current?.querySelector<HTMLElement>(selector) : null;
      const back = find(returnTo.current);
      returnTo.current = null;
      if (document.activeElement !== document.body) return;
      const to =
        (removed ? find("[data-story-undo]") : null) ??
        back ??
        (place ? (find("[data-story-back]") ?? find("[data-story-places] button")) : null);
      if (to) focusWithRing(to);
    });
    return () => cancelAnimationFrame(frame);
  }, [at, drawn]);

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

  const saveFirst = async () => ((await saveAll(saves)) ? 0 : null);
  const closeCard = async () => {
    if (!(await saveAll(saves))) return;
    returnTo.current = `[data-story-item="${card}"]`;
    setCard(null);
  };
  const leave = () => {
    if (!place) return;
    if (place.at === "taste" && places.length === 1 && !place.pageId) return openWriterSettings();
    returnTo.current = opener(place);
    const { pageId = null } = place.at === "taste" ? place : {};
    void go(places.slice(0, -1), () => setHelped(pageId));
  };
  goBack.current = card && aside ? () => void closeCard() : place ? leave : null;
  const make = async (title: string, kind: StoryPageKind) => {
    await window.heygm.story.savePage({ projectId: chosen, draft: emptyContent(kind, title) });
    await read();
  };
  const notName = (word: string) =>
    changeBook((outline) => ({
      ...outline,
      notNames: [...new Set([...(outline.notNames ?? []), word.toLowerCase()])],
    }));
  const addPage = async (kind: StoryPageKind) => {
    // A double press makes one page.
    if (adding.current) return;
    adding.current = true;
    try {
      const draft = emptyContent(kind, m.storyUntitled({ kind: kindWord(kind) }));
      const answer = await window.heygm.story.savePage({ projectId: chosen, draft });
      if (!answer.saved) return;
      await read();
      await open({ at: "page", id: answer.id });
      setLanding(answer.id);
    } finally {
      adding.current = false;
    }
  };
  const remove = async ({ id, draft }: StoryPage) => {
    if (!(await saveAll(saves))) return;
    await window.heygm.story.remove({ pageId: id, removed: true });
    setRemoved({ id, title: draft.title });
    await go(places.filter((one) => one.at !== "page" || one.id !== id));
  };
  const pickParts = async (parts: readonly StoryPartId[]) => {
    await changeBook((outline) => {
      const named = { ...outline, parts: [...parts] };
      return parts.includes("chapters") ? withFirstChapters(named) : named;
    });
  };

  const about = (page: StoryPage) => ({
    suggestions: desk && <PageSuggestions book={desk.book} page={page} saveFirst={saveFirst} />,
    problems: desk && (
      <PageProblems
        book={desk.book}
        page={page}
        problems={problems.filter(({ pageId }) => pageId === page.id)}
      />
    ),
    help: desk && (
      <WriteHelp
        book={desk.book}
        page={page}
        writer={writer}
        saveFirst={saveFirst}
        onTaste={() => {
          wishToMoment(page.id);
          void open({ at: "taste", pageId: page.id });
        }}
      />
    ),
    more: desk && (
      <PageMore
        book={desk.book}
        page={page}
        writer={writer}
        saveFirst={saveFirst}
        namedIn={[...(desk.cards.names.get(page.id) ?? [])]}
        onRemove={() => void remove(page)}
      />
    ),
  });
  const drawPlace = (desk: Desk, place: StoryPlace): ReactNode => {
    const { book } = desk;
    switch (place.at) {
      case "page":
        if (!page) return null;
        return page.draft.kind === "cast" ? (
          <Cast key={page.id} book={book} page={page} onRemove={() => void remove(page)} />
        ) : (
          <PageEditor
            key={page.id}
            book={book}
            page={page}
            asked={book.suggestions.some(({ pageId }) => pageId === page.id)}
            onOpen={desk.page}
            card={desk.cards.card(page.id)}
            writer={writer}
            helpOpen={helped === page.id}
            {...about(page)}
          />
        );
      case "suggestion":
        return suggestion ? (
          <SuggestionCard
            key={suggestion.id}
            suggestion={suggestion}
            onAnswer={async (use) => {
              const { pageId } = await window.heygm.story.answerSuggestion({
                suggestionId: suggestion.id,
                use,
              });
              await read();
              const rest = places.slice(0, -1);
              await go(use && pageId ? [...rest, { at: "page", id: pageId }] : rest);
            }}
          />
        ) : null;
      case "tool":
        return (
          <Tool
            tool={place.tool}
            desk={desk}
            problems={problems}
            onAdd={(kind) => void addPage(kind)}
          />
        );
      case "taste":
        return (
          <Taste
            projectId={chosen}
            pageId={place.pageId}
            writer={writer}
            onPicked={setWriter}
            onDone={leave}
          />
        );
      case "ask":
        return (
          <Ask
            start={place.start}
            onDone={(made) => {
              if (!made) return leave();
              returnTo.current =
                made.type === "line"
                  ? '[data-story-shelf="lines"] > [data-story-piece-card]:last-of-type'
                  : `[data-story-item="${made.id}"]`;
              void read().then(() =>
                go([], () => {
                  setFresh(made.id);
                  setView("plan");
                }),
              );
            }}
          />
        );
      case "paste":
      case "deal": {
        const Way = place.at === "paste" ? Paste : Deal;
        return <Way onBack={leave} onUse={() => void read().then(() => go([]))} />;
      }
      case "parts":
        return <Parts onDone={() => void go([], () => setView("plan"))} />;
      case "choose":
        return chooseWay;
    }
  };
  const chooseWay = (
    <Choose
      onWay={(way) =>
        void pickParts(WAYS[way]).then(() => {
          setView("plan");
          return go(way === "mix" ? [{ at: "parts" }] : []);
        })
      }
      onNone={() => void pickParts([]).then(() => go([]))}
    />
  );
  const drawView = (desk: Desk): ReactNode => {
    const { book, parts } = desk;
    if (storyParts(book) === null)
      return (
        <>
          {chooseWay}
          {book.pages.length > 0 ? <MoreTools /> : null}
        </>
      );
    if (parts.length === 0) return <NoStory onChoose={() => void open({ at: "choose" })} />;
    if (view === "write" && happens(parts))
      return (
        <WriteDesk
          sceneId={sceneId}
          onScene={(id) => void saveAll(saves).then((saved) => saved && setSceneId(id))}
          helped={helped}
          about={about}
        />
      );
    if (view === "read") return <ReadBook />;
    if (view === "game") return <InGame />;
    // Words on things begin with their own shelves; the rest begins with a question.
    const begins = happens(parts) || parts.includes("lore");
    if (begins && book.pages.length + book.suggestions.length === 0)
      return (
        <>
          <Begin
            onPaste={() => void open({ at: "paste" })}
            onDeal={() => void open({ at: "deal" })}
            onChoose={() => void open({ at: "choose" })}
          />
          <MoreTools />
        </>
      );
    return (
      <Plan
        suggestions={<NewPages book={book} onOpen={(id) => void open({ at: "suggestion", id })} />}
      />
    );
  };

  const tabs = desk !== null && desk.parts.length > 0;
  const written = view === "write" && !place ? (sceneId ?? undefined) : undefined;
  return (
    <SavesContext.Provider value={saves}>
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
                    const { id } = removed;
                    void window.heygm.story
                      .remove({ pageId: id, removed: false })
                      .then(read)
                      .then(() => open({ at: "page", id }));
                    setRemoved(null);
                  }}
                >
                  {m.storyUndo()}
                </Button>
              </p>
            ) : null}
            <header data-story-bar="" hidden={place !== undefined} inert={aside !== undefined}>
              <h1>{m.storyTitle()}</h1>
              {shelf.books.length > 1 ? (
                <select
                  data-story-select=""
                  aria-label={m.storyProject()}
                  value={chosen}
                  onChange={(event) => {
                    const next = event.target.value;
                    void go([], () => {
                      rememberStory(next);
                      setProjectId(next);
                      setView("plan");
                      setSceneId(null);
                    });
                  }}
                >
                  {shelf.books.map((one) => (
                    <option key={one.projectId} value={one.projectId}>
                      {titles.get(one.projectId) || one.projectName}
                    </option>
                  ))}
                </select>
              ) : null}
              {tabs ? (
                <>
                  <GroupedPills
                    name={m.storyTitle()}
                    htmlName="story-view"
                    value={view === "write" && !happens(desk.parts) ? "plan" : view}
                    options={[
                      { value: "plan", label: m.storyPlan() },
                      ...(happens(desk.parts)
                        ? [{ value: "write" as const, label: m.storyToolWrite() }]
                        : []),
                      { value: "read", label: m.storyRead() },
                      { value: "game", label: m.storyInGame() },
                    ]}
                    onChange={(next: StoryView) => desk.show(next)}
                  />
                  <Button
                    variant="ghost"
                    data-story-change-parts=""
                    onClick={() => void open({ at: "parts" })}
                  >
                    {m.storyChangeParts()}
                  </Button>
                  <span data-story-spacer="" />
                  <GameCount desk={desk} />
                </>
              ) : null}
            </header>
            {place && !OWN_WAY_OUT.includes(place.at) ? (
              <div>
                <Button variant="ghost" data-story-back="" onClick={leave}>
                  {m.storyBackPlain()}
                </Button>
              </div>
            ) : null}
            {desk ? (
              <DeskProvider value={desk}>
                <StoryNames
                  cards={desk.cards}
                  pageId={page?.id ?? aside?.id ?? written}
                  onOpen={desk.page}
                  onMake={(name, kind) => void make(name, kind)}
                  onNotName={(word) => void notName(word)}
                >
                  <div key={place?.at ?? view} data-story-places="" inert={aside !== undefined}>
                    {place ? drawPlace(desk, place) : drawView(desk)}
                  </div>
                  {aside ? (
                    <PagePanel
                      key={aside.id}
                      page={aside}
                      onClose={() => void closeCard()}
                      onRemove={() => void remove(aside)}
                      suggestions={about(aside).suggestions}
                    />
                  ) : null}
                </StoryNames>
              </DeskProvider>
            ) : null}
          </div>
        </div>
      </div>
    </SavesContext.Provider>
  );
}

/** One of the story's tools, whole on the screen. */
function Tool({
  tool,
  desk: { book, cards, page, tool: open },
  problems,
  onAdd,
}: {
  tool: StoryToolId;
  desk: Desk;
  problems: readonly StoryProblem[];
  onAdd: (kind: StoryPageKind) => void;
}) {
  switch (tool) {
    case "finds":
      return <Finds book={book} />;
    case "lines":
      return <Lines book={book} problems={problems} onRemembers={() => open("outline")} />;
    case "people":
      return <People book={book} />;
    case "outline":
      return (
        <OutlineEditor
          book={book}
          problems={problems.filter(({ pageId }) => pageId === undefined)}
        />
      );
    case "main":
      return null;
    case "pages": {
      const waiting = storyWaiting(book);
      return (
        <>
          <div data-story-row="wrap">
            <h2>{m.storyMorePagesTitle()}</h2>
            <span data-story-spacer="" />
            <PickSelect
              label={m.storyAddPage()}
              choices={STORY_PAGE_KINDS.filter((kind) => kind !== "scene" && kind !== "cast").map(
                (kind) => ({ value: kind, label: kindWord(kind) }),
              )}
              onPick={(kind) => onAdd(kind as StoryPageKind)}
            />
          </div>
          {book.pages.length > 0 ? (
            <p role="status" data-story-waiting="">
              {waiting
                ? `${m.storyWaiting({ count: waiting })} · ${m.storyOnlyApproved()}`
                : m.storyAllApproved()}
            </p>
          ) : null}
          <StoryWorld book={book} cards={cards} onOpen={page} />
        </>
      );
    }
  }
}

/** Pages AI suggests that nobody has made yet. */
function NewPages({ book, onOpen }: { book: StoryBook; onOpen: (id: string) => void }) {
  const fresh = book.suggestions.filter(({ pageId }) => pageId === undefined);
  if (fresh.length === 0) return null;
  return (
    <section aria-label={m.storySuggestions()}>
      <h3>{m.storySuggestions()}</h3>
      {fresh.map(({ id, change }) => (
        <button
          key={id}
          type="button"
          className="gm-work-row"
          data-story-item={id}
          onClick={() => onOpen(id)}
        >
          <i className="gm-lamp" data-tone="need" />
          <b>{m.storyNewTitle({ title: change.title ?? "" })}</b>
          <time>{m.storyRowOpen()}</time>
        </button>
      ))}
    </section>
  );
}
