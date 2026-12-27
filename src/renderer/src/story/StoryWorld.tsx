import { currentLanguage } from "@shared/i18n/current";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { openingWords, type StoryCards } from "@shared/story/card";
import { STORY_PAGE_KINDS, type StoryBook } from "@shared/story/types";
import { useState } from "react";
import { Button } from "../design";
import { NamedText } from "./StoryNames";
import { chapterStrips } from "./sceneMoves";
import { PageState, pageLamp } from "./storyParts";
import { kindWord } from "./storyWords";

/** How many of a kind, and how many scenes of one page, show before the person asks for more. */
const FIRST = 6;
const FIRST_SCENES = 5;

/** Everything in the story that is not a scene: who, where, and the rules, one short list each. */
export function StoryWorld({
  book,
  cards,
  onOpen,
}: {
  book: StoryBook;
  cards: StoryCards;
  onOpen: (pageId: string) => void;
}) {
  const [dug, setDug] = useState<string | null>(null);
  /** The kinds shown whole. */
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  const inOrder = chapterStrips(book).flatMap(({ scenes }) => scenes);
  const byName = new Intl.Collator(currentLanguage(), { numeric: true });
  const asked = new Set(book.suggestions.flatMap(({ pageId }) => pageId ?? []));
  const groups = STORY_PAGE_KINDS.filter((kind) => kind !== "scene").map((kind) => ({
    kind,
    pages: book.pages
      .filter(({ draft }) => draft.kind === kind)
      .sort((a, b) => byName.compare(a.draft.title, b.draft.title)),
  }));
  if (groups.every(({ pages }) => pages.length === 0))
    return <p data-story-hint="">{m.storyWorldEmpty()}</p>;
  return (
    <div data-story-world="">
      {groups.map(({ kind, pages }) =>
        pages.length === 0 ? null : (
          <section key={kind} aria-label={kindWord(kind)}>
            <h3>{kindWord(kind)}</h3>
            {(whole.has(kind) ? pages : pages.slice(0, FIRST)).map((page) => {
              const on = dug === page.id;
              const named = new Set(cards.card(page.id)?.namedIn.map(({ id }) => id));
              const scenes = on ? inOrder.filter(({ id }) => named.has(id)) : [];
              return (
                <div key={page.id}>
                  <button
                    type="button"
                    className="fm-work-row"
                    data-story-item={page.id}
                    aria-expanded={on}
                    onClick={() => setDug(on ? null : page.id)}
                  >
                    <i className="fm-lamp" data-tone={pageLamp(page, asked.has(page.id))} />
                    <b>{page.draft.title}</b>
                    <time>{on ? m.storyRowClose() : m.storyRowOpen()}</time>
                  </button>
                  {on ? (
                    <div data-story-dig="">
                      <PageState page={page} asked={asked.has(page.id)} />
                      <p>
                        <NamedText text={openingWords(page.draft.body) || m.storyCardEmpty()} />
                      </p>
                      {kind === "note" ? null : (
                        <div data-story-scenes="">
                          <span data-story-hint="">
                            {scenes.length ? m.storyAppearsIn() : m.storyInNoScene()}
                          </span>
                          {scenes.slice(0, FIRST_SCENES).map(({ id, draft }) => (
                            <Button key={id} size="sm" variant="ghost" onClick={() => onOpen(id)}>
                              {draft.title}
                            </Button>
                          ))}
                          {scenes.length > FIRST_SCENES ? (
                            <span data-story-hint="">+{scenes.length - FIRST_SCENES}</span>
                          ) : null}
                        </div>
                      )}
                      <div>
                        <Button
                          size="sm"
                          variant="secondary"
                          data-story-open-page=""
                          onClick={() => onOpen(page.id)}
                        >
                          {m.storyOpenPage()}
                        </Button>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
            {pages.length > FIRST && !whole.has(kind) ? (
              <div>
                <Button
                  size="sm"
                  variant="ghost"
                  data-story-more-pages={kind}
                  onClick={(event) => {
                    const section = event.currentTarget.closest("section");
                    setWhole(new Set([...whole, kind]));
                    // The button is gone; the first new row is where the person goes on.
                    requestAnimationFrame(() =>
                      section?.querySelectorAll<HTMLElement>("[data-story-item]")[FIRST]?.focus(),
                    );
                  }}
                >
                  {m.shellWorkMore({ count: formatNumber(pages.length - FIRST) })}
                </Button>
              </div>
            ) : null}
          </section>
        ),
      )}
    </div>
  );
}
