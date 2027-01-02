import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { itemWords, placedLast, type StoryStage, storyStage } from "@shared/story/parts";
import type { StoryPage } from "@shared/story/types";
import { useEffect, useRef, useState } from "react";
import { type Desk, useDesk } from "./desk";
import { kindOfPage } from "./Kind";
import { linesOf, pagesOf, scenesOf } from "./pagesOf";
import { stageTone, stageWord } from "./partWords";
import { PageState } from "./storyParts";

/** Pictures already read from the game's own files, by project and path; null where there is none. */
const pictures = new Map<string, Promise<string | null>>();

function useGamePicture(projectId: string, path: string | undefined): string | null {
  const [shown, setShown] = useState<{ path: string; data: string | null } | null>(null);
  useEffect(() => {
    if (!path) return;
    const key = `${projectId} ${path}`;
    const held =
      pictures.get(key) ?? window.heygm.game.editorPicture(projectId, path).catch(() => null);
    pictures.set(key, held);
    let here = true;
    void held.then((data) => here && setShown({ path, data }));
    return () => {
      here = false;
    };
  }, [projectId, path]);
  return shown && shown.path === path ? shown.data : null;
}

/** The first letter that counts of a name: "The Pier" is P. */
const letterOf = (name: string): string =>
  ([...name.trim().replace(/^(the|an?) /i, "")][0] ?? "?").toUpperCase();

/**
 * A page's picture from the person's own game, where a helper named one, or
 * else the first letter of its name. A scene borrows the picture of where it is.
 */
export function Pic({ pages, name }: { pages: readonly StoryPage[]; name?: string }) {
  const { book } = useDesk();
  const path = pages
    .map(({ id }) => placedLast(book, id)?.picture)
    .find((picture) => picture !== undefined);
  const data = useGamePicture(book.projectId, path);
  // Drawn under a name of its own, it wears the color of what it stands in.
  const kind = name === undefined ? kindOfPage(pages[0]?.draft.kind) : undefined;
  return data ? (
    <img data-story-pic="" alt="" src={data} />
  ) : (
    <i data-story-pic="letter" data-story-kind={kind} aria-hidden="true">
      {letterOf(name ?? pages[0]?.draft.title ?? "")}
    </i>
  );
}

export const Lamp = ({ stage }: { stage: StoryStage }) => (
  <i className="gm-lamp" data-tone={stageTone(stage)} />
);

export function Stage({ stage }: { stage: StoryStage }) {
  return (
    <span data-story-stage={stage}>
      <Lamp stage={stage} />
      {stageWord(stage)}
    </span>
  );
}

/** One line under a card's name: who and where it is about, or its own words. */
function aboutWords(page: StoryPage, ties: ReturnType<ReturnType<typeof useDesk>["ties"]>): string {
  const { draft } = page;
  switch (draft.kind) {
    case "character":
    case "group":
      return draft.want ? m.storyWants({ what: draft.want }) : draft.body;
    case "place":
      return draft.rule || draft.body;
    case "item":
      return itemWords(draft);
    case "scene":
      return (
        [...ties.who, ...ties.where].map((other) => other.draft.title).join(", ") ||
        (draft.scene?.synopsis ?? "")
      );
    default:
      return draft.body;
  }
}

/** Whether a card is the one pointed at, one of its own, or neither. */
export type Tied = "me" | "tie" | undefined;

/** A piece of the story as a card: its picture, its name, what it is about and how far it is. */
export function PieceCard({
  page,
  tied,
  onPoint,
}: {
  page: StoryPage;
  tied: Tied;
  onPoint: (pageId: string | null) => void;
}) {
  const desk = useDesk();
  const ties = desk.ties(page);
  const { kind } = page.draft;
  const isPiece = kind === "scene" || kind === "lore" || kind === "item";
  const about = aboutWords(page, ties);
  const asked = desk.book.suggestions.some(({ pageId }) => pageId === page.id);
  return (
    <button
      type="button"
      data-story-piece-card={kind}
      data-story-item={page.id}
      data-story-kind={kindOfPage(kind)}
      data-tied={tied}
      data-fresh={desk.fresh === page.id || undefined}
      onClick={() => desk.card(page.id)}
      onMouseEnter={() => onPoint(page.id)}
      onMouseLeave={() => onPoint(null)}
      onFocus={(event) => event.currentTarget.matches(":focus-visible") && onPoint(page.id)}
      onBlur={() => onPoint(null)}
    >
      <Pic pages={kind === "scene" ? [page, ...ties.where, ...ties.who] : [page]} />
      <span>
        <b>{page.draft.title}</b>
        <small>{about || m.storyTellMore()}</small>
        {isPiece ? <Stage stage={storyStage(desk.book, page)} /> : null}
        {asked || !isPiece ? <WaitsState page={page} asked={asked} /> : null}
      </span>
    </button>
  );
}

/** Who and where are not put in the game themselves, so they say only when they wait for the person. */
function WaitsState({ page, asked }: { page: StoryPage; asked: boolean }) {
  return asked || !page.approved ? <PageState page={page} asked={asked} /> : null;
}

/** One thing somebody says, as a card that opens who says what. */
export function LineCard({
  speaker,
  text,
  when,
  tied,
  onPoint,
}: {
  speaker: StoryPage;
  text: string;
  when: string;
  tied: Tied;
  onPoint: (pageId: string | null) => void;
}) {
  const desk = useDesk();
  return (
    <button
      type="button"
      data-story-piece-card="line"
      data-story-kind="people"
      data-tied={tied}
      onClick={() => desk.tool("lines")}
      onMouseEnter={() => onPoint(speaker.id)}
      onMouseLeave={() => onPoint(null)}
    >
      <Pic pages={[speaker]} />
      <span>
        <b>{text ? m.storyQuoted({ words: text }) : m.storyLineNew()}</b>
        <small>{[speaker.draft.title, when].filter(Boolean).join(" · ")}</small>
        <Stage stage={storyStage(desk.book, speaker, text)} />
      </span>
    </button>
  );
}

/** How much of the story is in the game. Its lamp blinks once when that rises. */
export function GameCount({ desk }: { desk: Desk }) {
  const { book } = desk;
  const stages = [
    ...[...scenesOf(desk), ...pagesOf(desk, "lore"), ...pagesOf(desk, "items")].map((page) =>
      storyStage(book, page),
    ),
    ...linesOf(desk).map(({ speaker, text }) => storyStage(book, speaker, text)),
  ];
  const count = stages.filter((stage) => stage === "in").length;
  const before = useRef({ project: book.projectId, count });
  const rose = before.current.project === book.projectId && count > before.current.count;
  useEffect(() => {
    before.current = { project: book.projectId, count };
  }, [book.projectId, count]);
  if (stages.length === 0) return null;
  return (
    <span data-story-count="" role="status">
      <i
        key={count}
        className="gm-lamp"
        data-tone={count ? "done" : undefined}
        data-rose={rose || undefined}
      />
      {m.storyGameCount({ count: formatNumber(count), all: formatNumber(stages.length) })}
    </span>
  );
}
