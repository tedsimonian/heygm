import * as m from "@shared/i18n/messages.generated";
import { openingWords } from "@shared/story/card";
import type { StoryBook, StoryPage } from "@shared/story/types";
import { useEffect, useRef, useState } from "react";
import { Button } from "../design";
import { NamedGlance } from "./StoryNames";
import { chapterStrips, movedScene } from "./sceneMoves";
import { PageState } from "./storyParts";

/** The scenes in the order the player meets them, a strip for each chapter (docs/story.md, "The screen"). */
export function StoryBoard({
  book,
  ordering,
  onOpen,
  onOrder,
}: {
  book: StoryBook;
  /** The scenes show Earlier and Later in place of opening. */
  ordering: boolean;
  onOpen: (pageId: string) => void;
  onOrder: (outline: StoryBook["outline"]) => Promise<void>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const saving = useRef(false);
  const [moved, setMoved] = useState<{ id: string; by: 1 | -1 } | null>(null);
  const strips = chapterStrips(book);
  const asked = new Set(book.suggestions.flatMap(({ pageId }) => pageId ?? []));

  // A scene that crossed into another chapter is drawn anew, so the button pressed gets focus back.
  useEffect(() => {
    if (!moved) return;
    const { id, by } = moved;
    const card = root.current?.querySelector(`[data-story-item="${id}"]`);
    const buttons = [...(card?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    const wanted = by === -1 ? buttons[0] : buttons[1];
    (wanted?.disabled ? buttons.find((button) => !button.disabled) : wanted)?.focus();
  }, [moved]);

  const move = async (id: string, by: 1 | -1) => {
    const outline = movedScene(book, id, by);
    if (!outline || saving.current) return;
    saving.current = true;
    try {
      await onOrder(outline);
      setMoved({ id, by });
    } finally {
      saving.current = false;
    }
  };

  return (
    <div data-story-board="" ref={root}>
      {strips.map(({ id, title, scenes }) => (
        <section key={id ?? "loose"} data-story-chapter="" aria-label={title}>
          {id === null && strips.length === 1 ? null : <h3>{title}</h3>}
          {scenes.length === 0 ? <p data-story-hint="">{m.storyChapterEmpty()}</p> : null}
          <div data-story-strip="">
            {scenes.map((page) => {
              const face = <SceneFace book={book} page={page} asked={asked.has(page.id)} />;
              if (!ordering)
                return (
                  <button
                    key={page.id}
                    type="button"
                    data-story-item={page.id}
                    data-story-shot=""
                    onClick={() => onOpen(page.id)}
                  >
                    {face}
                  </button>
                );
              const name = page.draft.title;
              return (
                <div key={page.id} data-story-item={page.id} data-story-shot="">
                  {face}
                  <span data-story-row="">
                    {([-1, 1] as const).map((by) => (
                      <Button
                        key={by}
                        size="sm"
                        variant="secondary"
                        aria-label={
                          by === -1 ? m.storyMoveEarlier({ name }) : m.storyMoveLater({ name })
                        }
                        disabled={movedScene(book, page.id, by) === null}
                        onClick={() => void move(page.id, by)}
                      >
                        {by === -1 ? m.storyEarlier() : m.storyLater()}
                      </Button>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

function SceneFace({ book, page, asked }: { book: StoryBook; page: StoryPage; asked: boolean }) {
  const { draft } = page;
  const from = book.pages.flatMap(
    (other) => other.draft.scene?.choices.filter(({ to }) => to === page.id) ?? [],
  );
  const way = from.find(({ label }) => label !== "")?.label;
  return (
    <>
      <span data-story-shot-words="">
        <NamedGlance
          text={openingWords(draft.scene?.synopsis || draft.body) || m.storyCardEmpty()}
        />
      </span>
      {way ? <small>{m.storyFromChoice({ choice: way })}</small> : null}
      <b>{draft.title}</b>
      <PageState page={page} asked={asked} />
    </>
  );
}
