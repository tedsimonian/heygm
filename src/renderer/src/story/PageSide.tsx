import * as m from "@shared/i18n/messages.generated";
import type { StoryCard } from "@shared/story/card";
import type { StoryBook, StoryContent, StoryPage, StoryWriterView } from "@shared/story/types";
import { useState } from "react";
import { Button, Input } from "../design";
import { HOLDS_FINDS, Pieces } from "./Finds";
import { GlyphButton, PickSelect } from "./fields";
import { FoundPieces, MustStayTrue } from "./Keep";
import { landInNew } from "./landInNew";
import { NamedText, PageButton } from "./StoryNames";

type Side = {
  book: StoryBook;
  page: StoryPage;
  value: StoryContent;
  set: (part: Partial<StoryContent>) => void;
  editing: boolean;
};

/** What stands beside a page's words: what must stay true, what a player finds, and what it is connected to. */
export function PageSide({
  card,
  writer,
  main,
  ...side
}: Side & {
  card: StoryCard | undefined;
  writer: StoryWriterView | null;
  /** The page that holds the whole story: what it found for other pages is answered here too. */
  main: boolean;
}) {
  const { kind } = side.value;
  return (
    <aside data-story-side="">
      <MustStayTrue {...side} writer={writer} />
      {main ? <FoundPieces book={side.book} /> : null}
      {!main && (kind === "secret" || HOLDS_FINDS.includes(kind)) ? <CanFind {...side} /> : null}
      <Connected {...side} card={card} />
    </aside>
  );
}

/** What a player finds on this page, or for a secret, the pieces of it all over the game. */
function CanFind({ book, page, value, set }: Side) {
  const pieces = book.pages.flatMap(({ id, draft }) =>
    draft.clues
      .filter(({ tells }) => tells === page.id)
      .map(({ text }, at) => ({ key: `${id} ${at}`, id, title: draft.title, text })),
  );
  if (value.kind === "secret")
    return (
      <section data-story-stack="" aria-label={m.storyFindsTitle()}>
        <h3>{m.storyFindsTitle()}</h3>
        {pieces.length ? null : <p data-story-hint="">{m.storyTruthHidden()}</p>}
        {pieces.map(({ key, id, title, text }) => (
          <div key={key} data-story-piece="">
            <p>
              <NamedText text={text} />
            </p>
            <div>
              <PageButton id={id} title={title} />
            </div>
          </div>
        ))}
      </section>
    );
  const waits = value.clues.some(({ text }) => text === "");
  return (
    <section data-story-stack="" data-story-can-find="" aria-label={m.storyCanFind()}>
      <div>
        <h3>{m.storyCanFind()}</h3>
        <p data-story-hint="">{m.storyCanFindHint()}</p>
      </div>
      <Pieces book={book} clues={value.clues} onClues={(clues) => set({ clues })} />
      <div>
        <Button
          size="sm"
          variant="secondary"
          disabled={waits}
          onClick={() =>
            landInNew(() => set({ clues: [...value.clues, { text: "", tells: "", wrong: false }] }))
          }
        >
          {m.storyFindAdd()}
        </Button>
      </div>
    </section>
  );
}

/** How many connections show before "Show more". */
const FEW = 5;

/** The pages this one stands beside in a sentence, and the ones the person connected by hand. */
function Connected({
  book,
  page,
  value: { links },
  set,
  editing,
  card,
}: Side & { card: StoryCard | undefined }) {
  const [more, setMore] = useState(false);
  const titles = new Map(book.pages.map(({ id, draft }) => [id, draft.title]));
  const free = book.pages.filter(
    ({ id, draft }) =>
      id !== page.id && draft.kind !== "note" && !links.some(({ to }) => to === id),
  );
  const beside = card?.beside ?? [];
  const from = card?.from ?? [];
  return (
    <section data-story-stack="" aria-label={m.storyCardConnected()}>
      <div>
        <h3>{m.storyCardConnected()}</h3>
        <p data-story-hint="">{m.storyConnectedHint()}</p>
      </div>
      {links.map((link) => {
        const held = titles.get(link.to);
        const name = held ?? m.storyProblemLinkGone();
        return (
          <div key={link.to} data-story-row="wrap">
            {held === undefined ? (
              <span data-story-hint="">{name}</span>
            ) : (
              <PageButton id={link.to} title={name} />
            )}
            {editing ? (
              <Input
                aria-label={m.storyConnectHow()}
                placeholder={m.storyConnectHow()}
                value={link.label}
                style={{ flex: "1 1 140px", width: "auto" }}
                onChange={(event) =>
                  set({
                    links: links.map((one) =>
                      one.to === link.to ? { ...one, label: event.target.value } : one,
                    ),
                  })
                }
              />
            ) : (
              <span data-story-linked="">{link.label}</span>
            )}
            {editing || held === undefined ? (
              <GlyphButton
                glyph="remove"
                label={m.storyRemoveNamed({ name })}
                onClick={() => set({ links: links.filter(({ to }) => to !== link.to) })}
              />
            ) : null}
          </div>
        );
      })}
      {from.map(({ id, title, label }) => (
        <div key={`from ${id}`} data-story-row="wrap">
          <PageButton id={id} title={title} />
          <span data-story-linked="">{label}</span>
        </div>
      ))}
      {(more ? beside : beside.slice(0, FEW)).map(({ id, title, words }) => (
        <div key={`beside ${id}`} data-story-beside="">
          <PageButton id={id} title={title} />
          <span data-story-hint="">{m.storyConnectedWhy({ words })}</span>
        </div>
      ))}
      {beside.length > FEW ? (
        <div>
          <Button size="sm" variant="ghost" aria-expanded={more} onClick={() => setMore(!more)}>
            {more ? m.storyCardLess() : m.storyCardMore()}
          </Button>
        </div>
      ) : null}
      {editing ? (
        <div>
          <PickSelect
            label={m.storyConnect()}
            choices={free.map(({ id, draft }) => ({ value: id, label: draft.title }))}
            onPick={(to) => set({ links: [...links, { to, label: "" }] })}
          />
        </div>
      ) : links.length + from.length + beside.length === 0 ? (
        <p data-story-hint="">{m.storyConnectedNone()}</p>
      ) : null}
    </section>
  );
}
