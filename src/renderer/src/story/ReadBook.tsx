import * as m from "@shared/i18n/messages.generated";
import { hasWords, itemWords, leadsTo } from "@shared/story/parts";
import { scriptLines, speakerOf } from "@shared/story/script";
import type { StoryPage, StoryPartId } from "@shared/story/types";
import { type ReactNode, useRef } from "react";
import { Button } from "../design";
import { useDesk } from "./desk";
import { linesOf, pagesOf, questsOf, stopsOf } from "./pagesOf";
import { partWord, stopAsks, stopWord } from "./partWords";
import { NamedText } from "./StoryNames";
import { whenWords } from "./storyWords";

type Part = { key: string; title: string; above?: string; body: ReactNode };

/** The whole story the way a book is read, from the beginning to the end and then each part (docs/story.md, "Read"). */
export function ReadBook() {
  const desk = useDesk();
  const { book, ask, write } = desk;
  const paper = useRef<HTMLElement>(null);
  const names = new Set(
    book.pages.flatMap(({ draft }) => [draft.title, ...draft.aliases].map((n) => n.toLowerCase())),
  );
  const titles = (pages: readonly StoryPage[]) => pages.map(({ draft }) => draft.title).join(", ");

  const scene = (page: StoryPage) => {
    const { draft } = page;
    const { where } = desk.ties(page);
    const choices = draft.scene?.choices.filter(({ label }) => label.trim() !== "") ?? [];
    return (
      <div key={page.id} data-story-stack="">
        <h3>{draft.title}</h3>
        {where.length > 0 ? <p data-story-hint="">{titles(where)}</p> : null}
        {draft.scene?.synopsis ? (
          <p data-story-hint="">
            <NamedText text={draft.scene.synopsis} self={page.id} />
          </p>
        ) : null}
        {scriptLines(draft.body, (name) => names.has(name.toLowerCase())).map((line, at) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a line is its place in the script
          <p key={at} data-story-spoken={speakerOf(line) ? "" : undefined}>
            {speakerOf(line) ? <b>{speakerOf(line)}</b> : null}
            <NamedText text={line.text} self={page.id} />
          </p>
        ))}
        {choices.length > 0 ? (
          <p>
            <b>{m.storyPlayerChooses()}</b> {choices.map(({ label }) => label).join(" / ")}
          </p>
        ) : null}
        {hasWords(draft) ? null : (
          <div data-story-gap="">
            {m.storyCardEmpty()}
            <Button size="sm" variant="secondary" onClick={() => write(page.id)}>
              {m.storyWriteIt()}
            </Button>
          </div>
        )}
      </div>
    );
  };
  const entry = (page: StoryPage, words: readonly string[]) => (
    <div key={page.id} data-story-stack="tight">
      <h3>{page.draft.title}</h3>
      {words.every((text) => text.trim() === "") ? (
        <p data-story-hint="">{m.storyCardEmpty()}</p>
      ) : (
        words
          .filter((text) => text.trim() !== "")
          .map((text) => (
            <p key={text}>
              <NamedText text={text} self={page.id} />
            </p>
          ))
      )}
    </div>
  );

  const parts: Part[] = stopsOf(desk).map((stop, i) => {
    const title = stop.chapter?.title;
    const last = stop.scenes.at(-1);
    const bridge = last && stop.at !== "end" ? leadsTo(last.draft) : "";
    return {
      key: stop.chapter?.id ?? "end",
      title: title || stopWord(stop),
      ...(title ? { above: stopWord(stop) } : {}),
      body: (
        <>
          {stop.scenes.map(scene)}
          {last ? null : (
            <div data-story-gap="">
              {stopAsks(stop)}
              <Button size="sm" variant="secondary" onClick={() => ask({ type: "event", stop: i })}>
                {stop.at === "end" ? m.storyWriteEnd() : m.storyWriteChapter()}
              </Button>
            </div>
          )}
          {bridge ? <p data-story-onward="">{bridge}</p> : null}
        </>
      ),
    };
  });
  const rest = (part: StoryPartId, held: readonly ReactNode[], title = partWord(part)) => {
    if (held.length > 0) parts.push({ key: part, title, body: held });
  };
  rest(
    "quests",
    questsOf(desk).map(scene),
    desk.parts.includes("quests") ? undefined : m.storyScenesLoose(),
  );
  rest(
    "lore",
    pagesOf(desk, "lore").map((page) => entry(page, [page.draft.body])),
  );
  rest(
    "lines",
    linesOf(desk).map(({ speaker, text, when }, at) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: two people can say the same words
      <p key={`${speaker.id} ${at}`} data-story-spoken="">
        <b>{speaker.draft.title}</b>
        <NamedText text={text} />
        {when.length > 0 ? (
          <small data-story-hint="">
            {when.map((one) => whenWords(one, book.outline.variables)).join(", ")}
          </small>
        ) : null}
      </p>
    )),
  );
  rest(
    "items",
    pagesOf(desk, "items").map((page) => entry(page, [itemWords(page.draft)])),
  );
  rest(
    "people",
    pagesOf(desk, "people").map((page) => {
      const { body, want, block } = page.draft;
      return entry(page, [body, want && m.storyWants({ what: want }), block]);
    }),
  );
  rest(
    "places",
    pagesOf(desk, "places").map((page) => entry(page, [page.draft.body, page.draft.rule])),
  );

  if (parts.length === 0)
    return (
      <section>
        <h2>{m.storyReadNothing()}</h2>
        <p data-story-lead="">{m.storyReadNothingAbout()}</p>
      </section>
    );
  return (
    <div data-story-book="">
      <nav data-story-toc="" aria-label={m.storyRead()}>
        {parts.map(({ key, title, above }, at) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              const to = paper.current?.querySelectorAll<HTMLElement>(":scope > section")[at];
              to?.focus({ preventScroll: true });
              to?.scrollIntoView({ block: "start" });
            }}
          >
            <span>
              {above ?? title}
              {above ? <small>{title}</small> : null}
            </span>
          </button>
        ))}
      </nav>
      <article ref={paper} data-story-paper="read" data-theme="light">
        {parts.map(({ key, title, above, body }) => (
          <section key={key} tabIndex={-1} aria-label={title} data-story-stack="loose">
            <div>
              {above ? <p data-story-hint="">{above}</p> : null}
              <h2>{title}</h2>
            </div>
            {body}
          </section>
        ))}
      </article>
    </div>
  );
}
