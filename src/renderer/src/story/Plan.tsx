import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { hasWords, heldTogether, storyStage } from "@shared/story/parts";
import type { StoryPage, StoryPartId } from "@shared/story/types";
import { type ReactNode, useState } from "react";
import { Button } from "../design";
import { type AskStart, type AskType, PEOPLE } from "./Ask";
import { type StoryToolId, useDesk } from "./desk";
import { KIND_OF_ASK, KIND_OF_PART, KindMark, kindOfPage, type StoryKind } from "./Kind";
import { type Next, nexts } from "./nexts";
import { LineCard, PieceCard, type Tied } from "./Pieces";
import { linesOf, pagesOf, questsOf } from "./pagesOf";
import { partAbout, partAdd, partWord } from "./partWords";
import { StoryLine } from "./StoryLine";
import { kindWord, whenWords } from "./storyWords";

/** How many people can be followed from a button; anybody can from their card. */
const FOLLOWED = 6;

/** The whole story on one page (docs/story.md, "Plan"): its line, what could come next, and a shelf for each part. */
export function Plan({ suggestions }: { suggestions: ReactNode }) {
  const desk = useDesk();
  const { book, parts, ties } = desk;
  const [pointed, setPointed] = useState<string | null>(null);
  const [followed, setFollowed] = useState<string | null>(null);
  const people = pagesOf(desk, "people");

  // Resting on a card keeps bright only what belongs to it, and following somebody keeps it that way.
  const held = (id: string | null) => book.pages.find((page) => page.id === id);
  const me = held(pointed) ?? held(followed);
  const near = new Set<string>();
  if (me) {
    const about = (page: StoryPage) => {
      const { who, where } = ties(page);
      return [...who, ...where].map(({ id }) => id);
    };
    if (me.draft.kind === "place" || PEOPLE.includes(me.draft.kind)) {
      for (const page of book.pages) {
        const ids = about(page);
        if (!ids.includes(me.id)) continue;
        near.add(page.id);
        for (const id of ids) near.add(id);
      }
    } else for (const id of about(me)) near.add(id);
  }
  const tied = (id: string): Tied =>
    me && near.size > 0 ? (id === me.id ? "me" : near.has(id) ? "tie" : undefined) : undefined;

  const chapters = parts.includes("chapters");
  const cards = (pages: readonly StoryPage[]) =>
    pages.map((page) => (
      <PieceCard key={page.id} page={page} tied={tied(page.id)} onPoint={setPointed} />
    ));
  const quests = questsOf(desk);
  const next = nexts(desk);
  return (
    <div data-story-stack="loose" data-story-plan="" data-pointed={near.size > 0 || undefined}>
      {suggestions}
      {chapters ? (
        <section data-story-stack="" aria-label={m.storyLineTitle()}>
          <div data-story-row="wrap">
            <h2>{m.storyLineTitle()}</h2>
            <p data-story-hint="" role="status">
              {progress(desk)}
            </p>
          </div>
          {people.length > 0 ? (
            <div data-story-row="wrap">
              <span data-story-hint="">{m.storyFollow()}</span>
              {people.slice(0, FOLLOWED).map(({ id, draft }) => (
                <Button
                  key={id}
                  size="sm"
                  variant="secondary"
                  data-story-follow=""
                  data-story-kind="people"
                  aria-pressed={followed === id}
                  onClick={() => setFollowed(followed === id ? null : id)}
                >
                  {draft.title}
                </Button>
              ))}
            </div>
          ) : null}
          <StoryLine tied={tied} onPoint={setPointed} />
        </section>
      ) : null}
      {next.length > 0 ? (
        <section data-story-nexts="" aria-label={m.storyNextTitle()}>
          <h3>{m.storyNextTitle()}</h3>
          <div>
            {next.map(({ key, ask: question, small, does }, i) => (
              <button
                key={key}
                type="button"
                data-story-next={i === 0 ? "first" : ""}
                data-story-kind={kindOfNext(does, held)}
                onClick={() => {
                  if ("ask" in does) desk.ask(does.ask);
                  else if ("card" in does) desk.card(does.card);
                  else desk.write(does.write);
                }}
              >
                <span>
                  {question}
                  <small>{small}</small>
                </span>
                <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true">
                  <path fill="currentColor" d="M6 1h2v2h2v2h1v2h-1v2H8v2H6V8H1V4h5z" />
                </svg>
              </button>
            ))}
          </div>
        </section>
      ) : null}
      <div data-story-shelves="">
        {parts.includes("quests") ? (
          <Shelf part="quests" start={{ type: "event", stop: "quest" }}>
            {cards(quests)}
          </Shelf>
        ) : quests.length > 0 ? (
          <section
            data-story-shelf="loose"
            data-story-kind="happens"
            aria-label={m.storyScenesLoose()}
          >
            <header>
              <h3>
                <KindMark kind="happens" />
                {m.storyScenesLoose()}
              </h3>
              <p data-story-hint="">{m.storyScenesLooseHint()}</p>
            </header>
            {cards(quests)}
          </section>
        ) : null}
        {parts.includes("lore") ? <Shelf part="lore">{cards(pagesOf(desk, "lore"))}</Shelf> : null}
        {parts.includes("lines") ? (
          <Shelf part="lines">
            {linesOf(desk).map(({ speaker, text, when }, at) => (
              <LineCard
                // biome-ignore lint/suspicious/noArrayIndexKey: two people can say the same words
                key={`${speaker.id} ${at}`}
                speaker={speaker}
                text={text}
                when={when.map((one) => whenWords(one, book.outline.variables)).join(", ")}
                tied={tied(speaker.id)}
                onPoint={setPointed}
              />
            ))}
          </Shelf>
        ) : null}
        {parts.includes("items") ? (
          <Shelf part="items">{cards(pagesOf(desk, "items"))}</Shelf>
        ) : null}
        {parts.includes("people") ? <Shelf part="people">{cards(people)}</Shelf> : null}
        {parts.includes("places") ? (
          <Shelf part="places">{cards(pagesOf(desk, "places"))}</Shelf>
        ) : null}
      </div>
      <MoreTools />
    </div>
  );
}

/** What a next step is about: what it asks for, or the page it opens. */
function kindOfNext(does: Next["does"], held: (id: string) => StoryPage | undefined) {
  if ("ask" in does) return KIND_OF_ASK[does.ask.type];
  return kindOfPage(held("card" in does ? does.card : does.write)?.draft.kind);
}

const ADDS: Record<Exclude<StoryPartId, "chapters" | "quests">, AskType> = {
  lore: "lore",
  lines: "line",
  items: "item",
  people: "person",
  places: "place",
};

function Shelf({
  part,
  start,
  children,
}: {
  part: Exclude<StoryPartId, "chapters">;
  start?: AskStart;
  children: ReactNode;
}) {
  const { ask } = useDesk();
  return (
    <section
      data-story-shelf={part}
      data-story-kind={KIND_OF_PART[part]}
      aria-label={partWord(part)}
    >
      <header>
        <h3>
          <KindMark kind={KIND_OF_PART[part]} />
          {partWord(part)}
        </h3>
        <p data-story-hint="">{partAbout(part)}</p>
      </header>
      {children}
      <button
        type="button"
        data-story-plus=""
        onClick={() => ask(start ?? { type: ADDS[part as keyof typeof ADDS] })}
      >
        <KindMark kind={KIND_OF_PART[part]} />
        {partAdd(part)}
      </button>
    </section>
  );
}

/** How far the story is, in one sentence. */
function progress({ line, book }: Pick<ReturnType<typeof useDesk>, "line" | "book">): string {
  const filled = line.filter(({ scenes }) => scenes.length > 0);
  if (filled.length === 0) return m.storyProgressNone();
  const all = formatNumber(line.length);
  if (filled.length < line.length)
    return m.storyProgressSome({ count: formatNumber(filled.length), all });
  if (heldTogether(line) < line.length) return m.storyProgressOpen();
  const every = (test: (page: StoryPage) => boolean) =>
    formatNumber(line.filter(({ scenes }) => scenes.every(test)).length);
  return m.storyProgressWhole({
    written: every(({ draft }) => hasWords(draft)),
    all,
    game: every((page) => storyStage(book, page) === "in"),
  });
}

/** Stays as the person left it while the window runs, so Back finds the tool it came from. */
let unfolded = false;

/** What the parts do not hold: secrets and their pieces, made-up people, the one long page and every other page. */
export function MoreTools() {
  const { book, tool } = useDesk();
  const count = (test: (page: StoryPage) => boolean) => book.pages.filter(test).length;
  const tools: {
    tool: StoryToolId;
    kind?: StoryKind;
    title: string;
    about: string;
    held: number;
  }[] = [
    {
      tool: "finds",
      kind: "lore",
      title: m.storyToolFinds(),
      about: m.storyMoreFinds(),
      held: count(({ draft }) => draft.kind === "secret"),
    },
    {
      tool: "people",
      kind: "people",
      title: kindWord("cast"),
      about: m.storyMorePeople(),
      held: count(({ draft }) => draft.kind === "cast"),
    },
    {
      tool: "main",
      kind: "happens",
      title: m.storyWriteTitle(),
      about: m.storyMoreMain(),
      held: count(({ id }) => id === book.outline.main),
    },
    {
      tool: "pages",
      title: m.storyMorePagesTitle(),
      about: m.storyMorePages(),
      held: count(({ draft }) => ["rules", "group", "term", "note"].includes(draft.kind)),
    },
    {
      tool: "outline",
      title: m.storyVariables(),
      about: m.storyMoreRemembers(),
      held: book.outline.variables.length,
    },
  ];
  return (
    <details
      data-story-more-tools=""
      open={unfolded}
      onToggle={(event) => {
        unfolded = event.currentTarget.open;
      }}
    >
      <summary>{m.storyMoreTools()}</summary>
      <div>
        {tools.map(({ tool: one, kind, title, about, held }) => (
          <button
            key={one}
            type="button"
            data-story-tool={one}
            data-story-kind={kind}
            onClick={() => tool(one)}
          >
            <b>
              {kind ? <KindMark kind={kind} /> : null}
              {title}
              {held > 0 ? <span data-story-held="">{formatNumber(held)}</span> : null}
            </b>
            <small>{about}</small>
          </button>
        ))}
      </div>
    </details>
  );
}
