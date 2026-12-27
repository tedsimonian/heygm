import * as m from "@shared/i18n/messages.generated";
import { openingWords, type StoryCards } from "@shared/story/card";
import { STORY_PAGE_KINDS, type StoryBook } from "@shared/story/types";
import { useState } from "react";
import { Button } from "../design";
import { NamedText } from "./StoryNames";
import { PageState, pageLamp } from "./storyParts";
import { kindWord } from "./storyWords";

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
  const asked = new Set(book.suggestions.flatMap(({ pageId }) => pageId ?? []));
  const groups = STORY_PAGE_KINDS.filter((kind) => kind !== "scene").map((kind) => ({
    kind,
    pages: book.pages.filter(({ draft }) => draft.kind === kind),
  }));
  if (groups.every(({ pages }) => pages.length === 0))
    return <p data-story-hint="">{m.storyWorldEmpty()}</p>;
  return (
    <div data-story-world="">
      {groups.map(({ kind, pages }) =>
        pages.length === 0 ? null : (
          <section key={kind} aria-label={kindWord(kind)}>
            <h3>{kindWord(kind)}</h3>
            {pages.map((page) => {
              const on = dug === page.id;
              const scenes = (cards.card(page.id)?.namedIn ?? [])
                .filter(({ id }) => book.pages.find((held) => held.id === id)?.draft.scene)
                .map(({ title }) => title);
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
                        <p data-story-hint="">{scenes.join(", ") || m.storyInNoScene()}</p>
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
          </section>
        ),
      )}
    </div>
  );
}
