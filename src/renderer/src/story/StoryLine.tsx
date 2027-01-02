import * as m from "@shared/i18n/messages.generated";
import { heldTogether, leadsTo, type StoryStop } from "@shared/story/parts";
import type { StoryChapter } from "@shared/story/types";
import { useContext, useEffect, useRef } from "react";
import { Button } from "../design";
import { newChapter, useDesk } from "./desk";
import { KindMark } from "./Kind";
import { Knob } from "./Knob";
import { PieceCard, type Tied } from "./Pieces";
import { stopAsks, stopWord } from "./partWords";
import { changeOutline, SavesContext } from "./saves";
import { useAutosave } from "./useAutosave";

/**
 * The story from its beginning to its end (docs/story.md, "Plan"): a stop
 * for each chapter, what happens there, and what it leads to. The line is
 * filled as far as the story holds together.
 */
export function StoryLine({
  tied,
  onPoint,
}: {
  tied: (pageId: string) => Tied;
  onPoint: (pageId: string | null) => void;
}) {
  const { line, ask, card, changeBook } = useDesk();
  const held = heldTogether(line);
  /** How far it held when it was drawn last, so only what is new grows. */
  const before = useRef(held);
  useEffect(() => {
    before.current = held;
  }, [held]);
  const hasEnd = line.at(-1)?.chapter !== null;
  const rail = useRef<HTMLDivElement>(null);
  const adding = useRef(false);
  const add = async () => {
    // A double press makes one chapter.
    if (adding.current) return;
    adding.current = true;
    const chapter = newChapter();
    await changeBook((outline) => ({
      ...outline,
      chapters: [
        ...outline.chapters.filter(({ end }) => !end),
        chapter,
        ...outline.chapters.filter(({ end }) => end),
      ],
    })).finally(() => {
      adding.current = false;
    });
    requestAnimationFrame(() => {
      const name = rail.current?.querySelector<HTMLElement>(
        `[data-story-chapter-name="${chapter.id}"]`,
      );
      name?.focus({ preventScroll: true });
      name?.scrollIntoView({ block: "nearest", inline: "nearest" });
    });
  };
  return (
    <>
      <div data-story-rail="" ref={rail}>
        {line.map((stop, i) => {
          const { chapter, at, scenes } = stop;
          const last = scenes.at(-1);
          const bridge = last ? leadsTo(last.draft) : "";
          const isLast = at === "end";
          const joined = i < held - 1;
          return (
            <article
              key={chapter?.id ?? "end"}
              data-story-stop={at}
              data-story-kind="happens"
              data-story-chapter={chapter?.id ?? "end"}
              data-held={i < held || undefined}
              data-joined={joined || undefined}
              data-grows={(joined && i >= before.current - 1) || undefined}
              aria-label={stopWord(stop)}
            >
              <Knob stop={stop} held={i < held} />
              <p data-story-stop-name="">
                {at === "beginning" ? m.storyStopFirst({ stop: stopWord(stop) }) : stopWord(stop)}
              </p>
              {chapter ? <ChapterName key={chapter.id} stop={stop} chapter={chapter} /> : null}
              {scenes.map((scene, n) => (
                <div key={scene.id} data-story-stack="tight">
                  {isLast && n > 0 ? <p data-story-hint="">{m.storyOrEnds()}</p> : null}
                  <PieceCard page={scene} tied={tied(scene.id)} onPoint={onPoint} />
                </div>
              ))}
              {last ? (
                <button
                  type="button"
                  data-story-plus="small"
                  onClick={() => ask({ type: "event", stop: i })}
                >
                  <KindMark kind="happens" />
                  {isLast ? m.storyAddEnding() : m.storyAddHappens()}
                </button>
              ) : (
                <button
                  type="button"
                  data-story-plus="tall"
                  onClick={() => ask({ type: "event", stop: i })}
                >
                  <span>{stopAsks(stop)}</span>
                  <b>
                    {at === "beginning"
                      ? m.storyWriteBeginning()
                      : at === "end"
                        ? m.storyWriteEnd()
                        : m.storyWriteChapter()}
                  </b>
                </button>
              )}
              {chapter && !last && at === "middle" && line.length > 3 ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    void changeBook((outline) => ({
                      ...outline,
                      chapters: outline.chapters.filter(({ id }) => id !== chapter.id),
                    }))
                  }
                >
                  {m.storyRemoveChapter()}
                </Button>
              ) : null}
              {chapter && !hasEnd && i === line.length - 2 && last ? (
                <Button
                  size="sm"
                  variant="ghost"
                  data-story-is-end=""
                  onClick={() =>
                    void changeBook((outline) => ({
                      ...outline,
                      chapters: outline.chapters.map((one) =>
                        one.id === chapter.id ? { ...one, end: true } : one,
                      ),
                    }))
                  }
                >
                  {m.storyThisIsEnd()}
                </Button>
              ) : null}
              {last && !isLast ? (
                <button
                  type="button"
                  data-story-bridge={bridge ? "" : "open"}
                  onClick={() => card(last.id)}
                >
                  <small>{bridge ? m.storyLeadsTo() : m.storyNotConnected()}</small>
                  {bridge || m.storyAskLeads()}
                </button>
              ) : null}
            </article>
          );
        })}
      </div>
      <div>
        <Button
          variant="secondary"
          data-story-add-chapter=""
          data-story-kind="happens"
          onClick={() => void add()}
        >
          {m.storyAddBeforeEnd()}
        </Button>
      </div>
    </>
  );
}

/** A chapter's name, typed in its place on the line. */
function ChapterName({ stop, chapter }: { stop: StoryStop; chapter: StoryChapter }) {
  const { book } = useDesk();
  const saves = useContext(SavesContext);
  const { id } = chapter;
  const { value, change, flush } = useAutosave(
    { value: chapter.title, revision: book.revision },
    async (title: string, revision) => {
      const saved = await changeOutline(book.projectId, (outline) => ({
        ...outline,
        chapters: outline.chapters.map((one) => (one.id === id ? { ...one, title } : one)),
      }));
      return saved ? { saved, revision } : { saved };
    },
  );
  useEffect(() => {
    saves.add(flush);
    return () => {
      saves.delete(flush);
    };
  }, [saves, flush]);
  const label = m.storyNameOf({ stop: stopWord(stop) });
  return (
    <input
      data-story-chapter-name={id}
      aria-label={label}
      placeholder={m.storyNameIt()}
      maxLength={200}
      value={value}
      onChange={(event) => change(event.target.value)}
      onBlur={() => void flush()}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
      }}
    />
  );
}
