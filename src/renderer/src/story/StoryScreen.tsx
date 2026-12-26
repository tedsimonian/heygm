import * as m from "@shared/i18n/messages.generated";
import { storyCards } from "@shared/story/card";
import { storyProblems } from "@shared/story/checks";
import {
  emptyContent,
  type StoryBook,
  type StoryPageKind,
  type StoryShelf,
  type StoryWriterView,
  storyWaiting,
} from "@shared/story/types";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../design";
import { OutlineEditor } from "./OutlineEditor";
import { PageEditor, type PageEditorHandle } from "./PageEditor";
import { PageHelp } from "./PageHelp";
import { PageList, type StoryPlace } from "./PageList";
import { StoryNames } from "./StoryNames";
import { SuggestionCard } from "./SuggestionCard";
import { startStory } from "./startStory";
import { kindWord } from "./storyWords";
import "./story.css";

/** The project whose story was open last, kept while the window runs. */
let lastProject: string | null = null;

/**
 * The story of a game (docs/story.md): its pages on the left, the one open in
 * the middle, and help with it on the right. The person writes and approves;
 * AI only suggests.
 */
export function StoryScreen() {
  const [shelf, setShelf] = useState<StoryShelf | null>(null);
  const [writer, setWriter] = useState<StoryWriterView | null>(null);
  const [projectId, setProjectId] = useState<string | null>(lastProject);
  const [book, setBook] = useState<StoryBook | null>(null);
  const [place, setPlace] = useState<StoryPlace | null>(null);
  const [find, setFind] = useState("");
  const [removed, setRemoved] = useState<{ id: string; title: string } | null>(null);
  const editor = useRef<PageEditorHandle>(null);
  const main = useRef<HTMLDivElement>(null);
  const [landing, setLanding] = useState<string | null>(null);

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

  if (!shelf) return <div data-story-screen="" />;
  if (!chosen) {
    return (
      <div data-story-screen="">
        <div data-story-empty="">
          <h2>{m.storyEmptyTitle()}</h2>
          <p>{m.storyNoProject()}</p>
        </div>
      </div>
    );
  }

  const open = (next: StoryPlace) => {
    setPlace(next);
    main.current?.scrollTo({ top: 0 });
  };
  const add = async (kind: StoryPageKind) => {
    const title = m.storyUntitled({ kind: kindWord(kind) });
    const answer = await window.heygm.story.savePage({
      projectId: chosen,
      draft: emptyContent(kind, title),
    });
    if (!answer.saved) return;
    await read();
    setFind("");
    open({ at: "page", id: answer.id });
    setLanding(answer.id);
  };
  const waiting = shown ? storyWaiting(shown) : 0;

  return (
    <div data-story-screen="">
      <div data-story-bar="">
        {shelf.books.length > 1 ? (
          <select
            data-story-select=""
            aria-label={m.storyProject()}
            value={chosen}
            onChange={(event) => {
              lastProject = event.target.value;
              setProjectId(event.target.value);
              setPlace(null);
            }}
          >
            {shelf.books.map((held) => (
              <option key={held.projectId} value={held.projectId}>
                {held.projectName}
              </option>
            ))}
          </select>
        ) : (
          <strong>{shelf.books[0]?.projectName}</strong>
        )}
        <span role="status" data-story-waiting="">
          {waiting ? m.storyWaiting({ count: waiting }) : ""}
        </span>
        {removed ? (
          <span role="status" data-story-row="">
            {m.storyRemoved({ name: removed.title })}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void window.heygm.story.remove({ pageId: removed.id, removed: false });
                open({ at: "page", id: removed.id });
                setRemoved(null);
              }}
            >
              {m.storyUndo()}
            </Button>
          </span>
        ) : null}
      </div>
      {shown ? (
        <div data-story-columns="">
          <PageList
            book={shown}
            place={place}
            find={find}
            onFind={setFind}
            onPlace={open}
            onAdd={(kind) => void add(kind)}
          />
          <div data-story-main="" ref={main}>
            {page && cards ? (
              <StoryNames cards={cards} pageId={page.id} onOpen={(id) => open({ at: "page", id })}>
                <PageEditor
                  key={page.id}
                  handle={editor}
                  book={shown}
                  page={page}
                  onRemove={() => {
                    void window.heygm.story.remove({ pageId: page.id, removed: true });
                    setRemoved({ id: page.id, title: page.draft.title });
                    setPlace(null);
                  }}
                >
                  <PageHelp
                    key={page.id}
                    book={shown}
                    page={page}
                    writer={writer}
                    problems={problems.filter(({ pageId }) => pageId === page.id)}
                    namedIn={[...(cards.names.get(page.id) ?? [])]}
                    saveFirst={async () => (await editor.current?.flush()) ?? null}
                  />
                </PageEditor>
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
                  setPlace(use && pageId ? { at: "page", id: pageId } : null);
                }}
              />
            ) : place?.at === "outline" ? (
              <OutlineEditor
                key={chosen}
                book={shown}
                problems={problems.filter(({ pageId }) => pageId === undefined)}
              />
            ) : (
              <div data-story-empty="">
                <h2>{m.storyEmptyTitle()}</h2>
                <p>{m.storyEmptyBody()}</p>
                {shown.pages.length === 0 ? (
                  <Button
                    variant="primary"
                    data-story-start=""
                    onClick={() =>
                      void startStory(chosen, shown).then(async (first) => {
                        await read();
                        if (first) open({ at: "page", id: first });
                      })
                    }
                  >
                    {m.storyStart()}
                  </Button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
