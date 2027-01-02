import * as m from "@shared/i18n/messages.generated";
import { nameIndex, namesThatBegin, unknownNames } from "@shared/story/mentions";
import type { StoryStop } from "@shared/story/parts";
import {
  emptyContent,
  STORY_PARTS,
  type StoryContent,
  type StoryPageKind,
  type StoryPartId,
} from "@shared/story/types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button, TextArea } from "../design";
import { chapterOf, useDesk, withFirstChapters } from "./desk";
import { KIND_OF_PART, KindMark, type StoryKind } from "./Kind";
import { Flag, Knob } from "./Knob";
import { heldIn } from "./pagesOf";
import { choicesIn, cut, partAbout, partWord, stopWord } from "./partWords";
import { changeOutline } from "./saves";
import { kindWord } from "./storyWords";
import { useTyped } from "./typed";

/** The first screens of a story: which parts it has, and where to begin (docs/story.md, "Starting"). */

type Way = "chapters" | "open" | "items" | "mix";
export const WAYS: Record<Way, readonly StoryPartId[]> = {
  chapters: ["chapters", "people", "places"],
  open: ["quests", "lore", "lines", "people", "places"],
  items: ["items", "people"],
  // A mix is picked by hand, from the two nearly every game has.
  mix: ["people", "places"],
};

function Title({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2>{title}</h2>
      <p data-story-lead="">{children}</p>
    </div>
  );
}

/** A big choice: a small drawing of it, its name and one line about it. */
function WayCard({
  title,
  about,
  drawing,
  kind,
  onPick,
  ...rest
}: {
  title: string;
  about: string;
  drawing?: ReactNode;
  kind?: StoryKind;
  onPick: () => void;
  "data-story-tells"?: string;
  "data-story-begin"?: string;
}) {
  return (
    <button type="button" data-story-big="" data-story-kind={kind} {...rest} onClick={onPick}>
      {drawing ? (
        <span data-story-drawing="" aria-hidden="true">
          {drawing}
        </span>
      ) : null}
      <span>
        <b>
          {kind && !drawing ? <KindMark kind={kind} /> : null}
          {title}
        </b>
        <small>{about}</small>
      </span>
    </button>
  );
}

/** Small drawings in the app's own shapes: HeyGM has no picture of a game it has not seen. */
const DRAWN: Record<Way, ReactNode> = {
  chapters: (
    <span data-story-drawn="line">
      <i>1</i>
      <i>2</i>
      <i>
        <Flag />
      </i>
    </span>
  ),
  open: (
    <span data-story-drawn="world">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  ),
  items: (
    <span data-story-drawn="item">
      <i />
      <i />
      <i />
    </span>
  ),
  mix: (
    <span data-story-drawn="mix">
      <i />
      <i />
      <i />
      <i />
    </span>
  ),
};

/** "How does your game tell its story?" */
export function Choose({ onWay, onNone }: { onWay: (way: Way) => void; onNone: () => void }) {
  const { book } = useDesk();
  const held = book.pages.length;
  return (
    <section data-story-stack="loose" data-story-choose-way="" aria-label={m.storyWays()}>
      <Title title={m.storyWays()}>{m.storyWaysHint()}</Title>
      <div data-story-bigs="four">
        <WayCard
          data-story-tells="chapters"
          kind="happens"
          title={m.storyWayChapters()}
          about={m.storyWayChaptersAbout()}
          drawing={DRAWN.chapters}
          onPick={() => onWay("chapters")}
        />
        <WayCard
          data-story-tells="open"
          kind="places"
          title={m.storyWayOpen()}
          about={m.storyWayOpenAbout()}
          drawing={DRAWN.open}
          onPick={() => onWay("open")}
        />
        <WayCard
          data-story-tells="items"
          kind="items"
          title={m.storyWayItems()}
          about={m.storyWayItemsAbout()}
          drawing={DRAWN.items}
          onPick={() => onWay("items")}
        />
        <WayCard
          data-story-tells="mix"
          title={m.storyWayMix()}
          about={m.storyWayMixAbout()}
          drawing={DRAWN.mix}
          onPick={() => onWay("mix")}
        />
      </div>
      {held > 0 ? <p data-story-hint="">{m.storyKeptSafe({ count: held })}</p> : null}
      <div>
        <Button variant="secondary" data-story-none="" onClick={onNone}>
          {m.storyNoneNeeded()}
        </Button>
      </div>
    </section>
  );
}

/** A game without a story: nothing here waits for anybody. */
export function NoStory({ onChoose }: { onChoose: () => void }) {
  return (
    <section data-story-stack="loose" aria-label={m.storyNoneTitle()}>
      <Title title={m.storyNoneTitle()}>{m.storyNoneBody()}</Title>
      <div>
        <Button variant="secondary" data-story-choose-parts="" onClick={onChoose}>
          {m.storyNoneChoose()}
        </Button>
      </div>
    </section>
  );
}

/** "Which parts does your game need?" Each switch saves at once; a part put away keeps its words. */
export function Parts({ onDone }: { onDone: () => void }) {
  const desk = useDesk();
  // A switch moves at once, and a second press never undoes the first while it saves.
  const [on, setOn] = useState<readonly StoryPartId[]>(desk.parts);
  const turn = (part: StoryPartId) => {
    const next = STORY_PARTS.filter((one) => (one === part ? !on.includes(one) : on.includes(one)));
    setOn(next);
    void desk.changeBook((outline) => {
      const named = { ...outline, parts: [...next] };
      return next.includes("chapters") ? withFirstChapters(named) : named;
    });
  };
  return (
    <section data-story-stack="loose" data-story-parts="" aria-label={m.storyPartsTitle()}>
      <Title title={m.storyPartsTitle()}>{m.storyPartsBody()}</Title>
      <div data-story-part-list="">
        {STORY_PARTS.map((part) => {
          const count = heldIn(desk, part);
          const checked = on.includes(part);
          return (
            <button
              key={part}
              type="button"
              role="switch"
              aria-checked={checked}
              data-story-part={part}
              data-story-kind={KIND_OF_PART[part]}
              onClick={() => turn(part)}
            >
              <i data-story-switch="" aria-hidden="true" />
              <span>
                <b>
                  <KindMark kind={KIND_OF_PART[part]} />
                  {partWord(part)}
                </b>
                <small>{partAbout(part)}</small>
                {count > 0 ? (
                  <small data-story-held="">
                    {checked ? m.storyPartHolds({ count }) : m.storyPartKeeps({ count })}
                  </small>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>
      <div>
        <Button variant="primary" size="lg" data-story-parts-done="" onClick={onDone}>
          {m.storyPartsDone()}
        </Button>
      </div>
    </section>
  );
}

/** "Where do you want to begin?": anywhere on the line, or with whoever or wherever is in mind. */
export function Begin({
  onPaste,
  onDeal,
  onChoose,
}: {
  onPaste: () => void;
  onDeal: () => void;
  onChoose: () => void;
}) {
  const { ask, line, parts } = useDesk();
  const chapters = parts.includes("chapters");
  const title = (stop: StoryStop) => (stop.at === "middle" ? m.storyTheMiddle() : stopWord(stop));
  const about = {
    beginning: m.storyBeginFirst(),
    middle: m.storyBeginMiddle(),
    end: m.storyBeginEnd(),
  };
  return (
    <section data-story-stack="loose" data-story-beginning="" aria-label={m.storyBegin()}>
      <Title title={m.storyBegin()}>{chapters ? m.storyBeginLine() : m.storyBeginAnywhere()}</Title>
      {chapters ? (
        <div data-story-rail="start">
          {line.map((stop, i) => (
            <div key={stop.chapter?.id ?? "end"} data-story-stop={stop.at}>
              <Knob stop={stop} />
              <WayCard
                data-story-begin={stop.at}
                kind="happens"
                title={title(stop)}
                about={about[stop.at]}
                onPick={() => ask({ type: "event", stop: i })}
              />
            </div>
          ))}
        </div>
      ) : null}
      {chapters ? <h3>{m.storyBeginOther()}</h3> : null}
      <div data-story-bigs="">
        {parts.includes("people") ? (
          <WayCard
            data-story-begin="person"
            kind="people"
            title={m.storyBeginPerson()}
            about={m.storyBeginPersonAbout()}
            onPick={() => ask({ type: "person" })}
          />
        ) : null}
        {parts.includes("places") ? (
          <WayCard
            data-story-begin="place"
            kind="places"
            title={m.storyBeginPlace()}
            about={m.storyBeginPlaceAbout()}
            onPick={() => ask({ type: "place" })}
          />
        ) : null}
        {parts.includes("lore") ? (
          <WayCard
            data-story-begin="lore"
            kind="lore"
            title={m.storyBeginLore()}
            about={m.storyBeginLoreAbout()}
            onPick={() => ask({ type: "lore" })}
          />
        ) : null}
      </div>
      <div data-story-row="wrap">
        <Button variant="secondary" data-story-paste="" onClick={onPaste}>
          {m.storyBeginText()}
        </Button>
        <Button variant="secondary" data-story-deal="" onClick={onDeal}>
          {m.storyBeginNothing()}
        </Button>
        <Button variant="ghost" onClick={onChoose}>
          {m.storyBackPlain()}
        </Button>
      </div>
    </section>
  );
}

const DEALT = ["who", "where", "trouble"] as const;
type Dealt = (typeof DEALT)[number];
const IDEAS: Record<Dealt, { kind: StoryKind; title: () => string; ideas: () => string }> = {
  who: { kind: "people", title: m.storyBeginPerson, ideas: m.storyDealWho },
  where: { kind: "places", title: m.storyBeginPlace, ideas: m.storyDealWhere },
  trouble: { kind: "happens", title: m.storyDealHappens, ideas: m.storyDealTrouble },
};

/** Three ideas that never met, for somebody who has none yet. No AI and no cost. */
export function Deal({ onBack, onUse }: { onBack: () => void; onUse: () => void }) {
  const { book, parts, line } = useDesk();
  const [cards, setCards] = useState<Record<Dealt, number>>({ who: 0, where: 0, trouble: 0 });
  const [kept, setKept] = useState<readonly Dealt[]>([]);
  const [busy, setBusy] = useState(false);
  const idea = (card: Dealt) => {
    const ideas = choicesIn(IDEAS[card].ideas());
    return ideas[cards[card] % ideas.length] ?? "";
  };
  const deal = () =>
    setCards(
      Object.fromEntries(
        DEALT.map((card, i) => [card, kept.includes(card) ? cards[card] : cards[card] + 1 + i]),
      ) as Record<Dealt, number>,
    );
  const use = async () => {
    setBusy(true);
    try {
      const { projectId } = book;
      const make = async (
        kind: StoryPageKind,
        title: string,
        links: StoryContent["links"] = [],
      ) => {
        const draft = { ...emptyContent(kind, title), links };
        const answer = await window.heygm.story.savePage({ projectId, draft });
        return answer.saved ? answer.id : null;
      };
      const ids = [
        parts.includes("people") ? await make("character", idea("who")) : null,
        parts.includes("places") ? await make("place", idea("where")) : null,
      ].filter((id) => id !== null);
      const [first] = line;
      if (parts.includes("chapters") || parts.includes("quests")) {
        const links = ids.map((to) => ({ to, label: "" }));
        const scene = await make("scene", idea("trouble"), links);
        if (scene && first && parts.includes("chapters")) {
          const chapterId = await chapterOf(projectId, first);
          await changeOutline(projectId, (outline) => ({
            ...outline,
            chapters: outline.chapters.map((chapter) =>
              chapter.id === chapterId
                ? { ...chapter, scenes: [...chapter.scenes, scene] }
                : chapter,
            ),
          }));
        }
      }
      onUse();
    } finally {
      setBusy(false);
    }
  };
  return (
    <section data-story-stack="loose" data-story-dealt="" aria-label={m.storyDealTitle()}>
      <Title title={m.storyDealTitle()}>{m.storyDealBody()}</Title>
      <div data-story-bigs="" data-card-row="">
        {DEALT.map((card) => (
          <article
            key={card}
            data-story-idea=""
            data-story-kind={IDEAS[card].kind}
            data-kept={kept.includes(card) || undefined}
          >
            <h3>
              <KindMark kind={IDEAS[card].kind} />
              {IDEAS[card].title()}
            </h3>
            <p key={cards[card]} data-story-come="">
              {idea(card)}
            </p>
            <div data-card-foot="">
              <Button
                size="sm"
                variant="secondary"
                data-story-kind={IDEAS[card].kind}
                aria-pressed={kept.includes(card)}
                onClick={() =>
                  setKept(
                    kept.includes(card) ? kept.filter((one) => one !== card) : [...kept, card],
                  )
                }
              >
                {kept.includes(card) ? m.storyDealKept() : m.storyKeepIt()}
              </Button>
            </div>
          </article>
        ))}
      </div>
      <div data-story-row="wrap">
        <Button variant="primary" size="lg" pending={busy} onClick={() => void use()}>
          {m.storyDealUse()}
        </Button>
        <Button variant="secondary" size="lg" onClick={deal}>
          {m.storyDealAgain()}
        </Button>
        <Button variant="ghost" size="lg" onClick={onBack}>
          {m.storyBackPlain()}
        </Button>
      </div>
    </section>
  );
}

/** The kinds a name found in a text can be; a name that is none of them is left out. */
const FOUND_KINDS = ["character", "place", "item"] as const;
type FoundKind = (typeof FOUND_KINDS)[number] | "none";
/** A text of more parts than this is one page, never a page for each part. */
const MOST_PARTS = 12;
// i18n-exempt: words to compare with, never shown
const BEFORE_A_PLACE = /\b(at|in|into|near|under|inside|from|to)\s+(the\s+)?$/i;

const paragraphs = (text: string): string[] =>
  text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter((part) => part !== "");

/** Names a text holds, each once, with the kind it most likely is; the person says for sure. */
function namesFound(text: string): { name: string; kind: FoundKind }[] {
  const found = new Map<string, FoundKind>();
  for (const { from, quote } of unknownNames(text, nameIndex([]))) {
    if (found.has(quote)) continue;
    found.set(quote, BEFORE_A_PLACE.test(text.slice(0, from)) ? "place" : "character");
  }
  const words = new Set([...found.keys()].flatMap((name) => name.split(" ")));
  for (const name of namesThatBegin(text)) if (!words.has(name)) found.set(name, "character");
  return [...found].map(([name, kind]) => ({ name, kind }));
}

/**
 * A text written elsewhere (docs/story.md, "Starting"). It stays whole on
 * the one page for the story; names and parts the person wants get pages.
 */
export function Paste({ onBack, onUse }: { onBack: () => void; onUse: () => void }) {
  const { book, parts, line } = useDesk();
  const { projectId } = book;
  const [text, setText] = useTyped(`paste:${projectId}`);
  const [found, setFound] = useState<{ name: string; kind: FoundKind }[] | null>(null);
  const [split, setSplit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (found) list.current?.querySelector<HTMLElement>("select, button")?.focus();
  }, [found]);
  const pieces = paragraphs(text);
  const splits =
    (parts.includes("chapters") || parts.includes("quests")) &&
    pieces.length > 1 &&
    pieces.length <= MOST_PARTS;
  const use = async () => {
    setBusy(true);
    setFailed(false);
    try {
      const { story } = window.heygm;
      const make = async (draft: StoryContent): Promise<string> => {
        const answer = await story.savePage({ projectId, draft });
        // i18n-exempt: caught below, never shown
        if (!answer.saved) throw new Error("the page did not land");
        return answer.id;
      };
      const main = await make({ ...emptyContent("lore", m.storyMainTitle()), body: text });
      for (const { name, kind } of found ?? [])
        if (kind !== "none") await make(emptyContent(kind, name));
      const scenes: string[] = [];
      if (splits && split)
        for (const body of pieces) {
          const title = cut(body.split(/(?<=[.!?。！？])\s*/)[0] ?? body, 48);
          scenes.push(await make({ ...emptyContent("scene", title), body }));
        }
      const inLine = parts.includes("chapters") && scenes.length > 0;
      const stops = line.length;
      const ids = inLine ? await Promise.all(line.map((stop) => chapterOf(projectId, stop))) : [];
      await changeOutline(projectId, (outline) => ({
        ...outline,
        main: outline.main ?? main,
        chapters: outline.chapters.map((chapter) => {
          const at = ids.indexOf(chapter.id);
          // The first part begins the story, the last ends it, and the rest is its middle.
          const ours = scenes.filter((_, i) => {
            const last = i === scenes.length - 1;
            return at === (i === 0 ? 0 : last ? stops - 1 : Math.min(1, stops - 1));
          });
          return at === -1 ? chapter : { ...chapter, scenes: [...chapter.scenes, ...ours] };
        }),
      }));
      setText("");
      onUse();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section data-story-stack="loose" data-story-pasted="" aria-label={m.storyPasteTitle()}>
      <Title title={m.storyPasteTitle()}>{m.storyPasteBody()}</Title>
      <TextArea
        autoFocus
        data-story-paste-text=""
        rows={found ? 5 : 10}
        aria-label={m.storyPasteTitle()}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setFound(null);
        }}
      />
      {found ? (
        <div ref={list} data-story-stack="">
          <h3>{found.length > 0 ? m.storyPasteFound() : m.storyPasteNothing()}</h3>
          <div data-story-found-names="">
            {found.map(({ name, kind }, at) => (
              <label key={name}>
                <b>{name}</b>
                <select
                  data-story-select=""
                  value={kind}
                  onChange={(event) => {
                    const next = event.target.value as FoundKind;
                    setFound(found.map((one, i) => (i === at ? { ...one, kind: next } : one)));
                  }}
                >
                  {FOUND_KINDS.map((one) => (
                    <option key={one} value={one}>
                      {kindWord(one)}
                    </option>
                  ))}
                  <option value="none">{m.storyNotName()}</option>
                </select>
              </label>
            ))}
          </div>
          {splits ? (
            <label data-story-tick="">
              <input
                type="checkbox"
                checked={split}
                onChange={(event) => setSplit(event.target.checked)}
              />
              {m.storyPasteSplit({ count: pieces.length })}
            </label>
          ) : null}
        </div>
      ) : null}
      {failed ? <p role="alert">{m.storySaveFailed()}</p> : null}
      <div data-story-row="wrap">
        {found ? (
          <Button variant="primary" size="lg" pending={busy} onClick={() => void use()}>
            {m.storyPasteUse()}
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            disabled={text.trim() === ""}
            onClick={() => setFound(namesFound(text))}
          >
            {m.storyPasteFind()}
          </Button>
        )}
        <Button variant="ghost" size="lg" onClick={onBack}>
          {m.storyBackPlain()}
        </Button>
      </div>
    </section>
  );
}

export type { Way };
