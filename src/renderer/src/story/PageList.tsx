import * as m from "@shared/i18n/messages.generated";
import {
  STORY_PAGE_KINDS,
  type StoryBook,
  type StoryPage,
  type StoryPageKind,
  storyPageState,
} from "@shared/story/types";
import { foldForSearch, Input, StatusDot } from "../design";
import { PickSelect } from "./fields";
import { kindWord, stateWord } from "./storyWords";

/** What the middle of the Story screen shows: a page, a suggested new page, or the chapters. */
export type StoryPlace =
  | { at: "page"; id: string }
  | { at: "suggestion"; id: string }
  | { at: "outline" };

const samePlace = (a: StoryPlace | null, b: StoryPlace) => JSON.stringify(a) === JSON.stringify(b);

function holds(page: StoryPage, words: string): boolean {
  const { title, aliases, body } = page.draft;
  return foldForSearch([title, ...aliases, body].join("\n")).includes(foldForSearch(words));
}

/** Every page of the story, grouped by what it is about, the scenes in their chapters' order. */
export function PageList({
  book,
  place,
  find,
  onFind,
  onPlace,
  onAdd,
}: {
  book: StoryBook;
  place: StoryPlace | null;
  find: string;
  onFind: (words: string) => void;
  onPlace: (place: StoryPlace) => void;
  onAdd: (kind: StoryPageKind) => void;
}) {
  const waiting = new Set(book.suggestions.flatMap(({ pageId }) => pageId ?? []));
  const pages = find.trim() === "" ? book.pages : book.pages.filter((page) => holds(page, find));
  const row = (to: StoryPlace, title: string, page?: StoryPage) => (
    <button
      key={JSON.stringify(to)}
      type="button"
      data-story-item={"id" in to ? to.id : to.at}
      aria-current={samePlace(place, to) ? "true" : undefined}
      onClick={() => onPlace(to)}
    >
      <span>{title}</span>
      {page && page.draft.kind !== "note" ? (
        <PageDot page={page} asked={waiting.has(page.id)} />
      ) : null}
    </button>
  );
  const pageRow = (page: StoryPage) => row({ at: "page", id: page.id }, page.draft.title, page);
  const group = (key: string, title: string, held: readonly StoryPage[]) =>
    held.length === 0 ? null : (
      <section key={key} aria-label={title}>
        <h3>{title}</h3>
        {held.map(pageRow)}
      </section>
    );
  const scenes = new Map(pages.filter((p) => p.draft.kind === "scene").map((p) => [p.id, p]));
  const chapters = book.outline.chapters.map((chapter) => ({
    ...chapter,
    pages: chapter.scenes.flatMap((id) => scenes.get(id) ?? []),
  }));
  for (const chapter of chapters) for (const { id } of chapter.pages) scenes.delete(id);
  const fresh = book.suggestions.filter(({ pageId }) => pageId === undefined);

  return (
    <nav data-story-list="" aria-label={m.storyPagesSection()}>
      <Input
        type="search"
        aria-label={m.storyFind()}
        placeholder={m.storyFind()}
        value={find}
        onChange={(event) => onFind(event.target.value)}
      />
      <PickSelect
        label={m.storyAddPage()}
        choices={STORY_PAGE_KINDS.map((kind) => ({ value: kind, label: kindWord(kind) }))}
        onPick={(kind) => onAdd(kind as StoryPageKind)}
      />
      {fresh.length && find.trim() === "" ? (
        <section aria-label={m.storySuggestions()}>
          <h3>{m.storySuggestions()}</h3>
          {fresh.map(({ id, change }) =>
            row({ at: "suggestion", id }, m.storyNewTitle({ title: change.title ?? "" })),
          )}
        </section>
      ) : null}
      {pages.length === 0 && find.trim() !== "" ? (
        <p data-story-hint="">{m.storyMissing({ words: find })}</p>
      ) : null}
      {STORY_PAGE_KINDS.filter((kind) => kind !== "scene" && kind !== "note").map((kind) =>
        group(
          kind,
          kindWord(kind),
          pages.filter((page) => page.draft.kind === kind),
        ),
      )}
      {find.trim() === "" ? <section>{row({ at: "outline" }, m.storyOutline())}</section> : null}
      {chapters.map((chapter) =>
        group(chapter.id, chapter.title || m.storyChapterTitle(), chapter.pages),
      )}
      {group("loose", m.storyScenesLoose(), [...scenes.values()])}
      {group(
        "note",
        kindWord("note"),
        pages.filter((page) => page.draft.kind === "note"),
      )}
    </nav>
  );
}

function PageDot({ page, asked }: { page: StoryPage; asked: boolean }) {
  const state = storyPageState(page);
  if (asked) return <StatusDot tone="busy" label={m.storySuggestion()} />;
  if (state === "approved") return <StatusDot tone="ok" label={stateWord(state)} />;
  return <StatusDot tone={state === "changed" ? "warn" : "ring"} label={stateWord(state)} />;
}
