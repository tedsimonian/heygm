import * as m from "@shared/i18n/messages.generated";
import type { StoryCards } from "@shared/story/card";
import { findMentions, unknownNames } from "@shared/story/mentions";
import { type StoryPageKind, storyPageState } from "@shared/story/types";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Badge, Button, TextArea, type TextAreaProps } from "../design";
import { useShownWord, type WordBox, WordCard } from "../design/core/WordCard";
import { kindWord, stateWord } from "./storyWords";

type Shown = {
  /** More than one only when one name belongs to two pages; none for a name with no page yet. */
  pageIds: readonly string[];
  /** The word as it is written. */
  quote?: string;
  box: WordBox;
  /** A word one or two letters off: what putting it right does. */
  fix?: (title: string) => void;
  /** What had focus when a key opened it. A card the pointer opened takes no focus. */
  opener?: HTMLElement;
};
type Names = {
  cards: StoryCards;
  pageId: string | undefined;
  point: (next: Shown) => void;
  leave: () => void;
  show: (next: Shown) => void;
  close: () => void;
  open: (pageId: string) => void;
  make: (name: string, kind: StoryPageKind) => void;
  notName: (word: string) => void;
};

/** A place in a text that names something: a page for sure, a page one or two letters off, or no page yet. */
type Word = {
  from: number;
  to: number;
  quote: string;
  pageIds: string[];
  sure: "yes" | "no" | "new";
};

/** Every story word in a text, in order. */
function wordsIn(text: string, cards: StoryCards, pageId: string | undefined): Word[] {
  return [
    ...findMentions(text, cards.index, pageId).map((word) => ({
      ...word,
      sure: word.sure ? ("yes" as const) : ("no" as const),
    })),
    ...unknownNames(text, cards.index).map((word) => ({
      ...word,
      pageIds: [],
      sure: "new" as const,
    })),
  ].sort((a, b) => a.from - b.from);
}

/** The kinds a name in the middle of a story is likely to be. */
const NEW_KINDS = ["character", "place", "item", "group"] as const;

const NamesContext = createContext<Names | null>(null);

function useNames(): Names {
  const names = useContext(NamesContext);
  if (!names) throw new Error("Story words are drawn inside StoryNames.");
  return names;
}

/**
 * The words of the story, live (docs/story.md, "Story words"): a name in the
 * text is underlined, and pointing at it, or pressing it in the list beside
 * the page, opens its card. One card shows at a time.
 */
export function StoryNames({
  cards,
  pageId,
  onOpen,
  onMake,
  onNotName,
  children,
}: {
  cards: StoryCards;
  /** The open page, whose own name is never marked in its own text. */
  pageId: string | undefined;
  onOpen: (pageId: string) => void;
  /** Makes a page for a name that has none, and leaves the person where they write. */
  onMake: (name: string, kind: StoryPageKind) => void;
  onNotName: (word: string) => void;
  children: ReactNode;
}) {
  const { shown, point, leave, stay, show, close } = useShownWord<Shown>();
  const open = useRef({ onOpen, onMake, onNotName });
  open.current = { onOpen, onMake, onNotName };
  // biome-ignore lint/correctness/useExhaustiveDependencies: another page on the screen closes the card of the last one
  useEffect(() => close(), [pageId, close]);

  const names = useMemo<Names>(
    () => ({
      cards,
      pageId,
      point,
      leave,
      show,
      close,
      open: (id) => {
        close();
        open.current.onOpen(id);
      },
      make: (name, kind) => {
        close();
        open.current.onMake(name, kind);
      },
      notName: (word) => {
        close();
        open.current.onNotName(word);
      },
    }),
    [cards, pageId, point, leave, show, close],
  );
  return (
    <NamesContext.Provider value={names}>
      {children}
      {shown ? (
        <Card key={shown.pageIds.join() || shown.quote} shown={shown} onStay={stay} />
      ) : null}
    </NamesContext.Provider>
  );
}

function Card({ shown, onStay }: { shown: Shown; onStay: () => void }) {
  const { cards, close, leave } = useNames();
  const [more, setMore] = useState(false);
  const held = shown.pageIds.flatMap((id) => cards.card(id) ?? []);
  if (held.length === 0 && !shown.quote) return null;
  const word = shown.quote?.replace(/['’]s$/, "");
  return (
    <WordCard
      label={held.map(({ page }) => page.draft.title).join(", ") || word}
      box={shown.box}
      opener={shown.opener}
      grown={more}
      onStay={onStay}
      onLeave={leave}
      onClose={close}
    >
      <div data-story-card="">
        {held.map((card) => (
          <CardPage
            key={card.page.id}
            card={card}
            more={more}
            onMore={() => setMore(!more)}
            fix={shown.fix}
          />
        ))}
        {word && held.length === 0 ? <NewName word={word} /> : null}
        {word && shown.fix ? <NotName word={word} /> : null}
      </div>
    </WordCard>
  );
}

/** A name nobody has written about yet: what it is makes its page. */
function NewName({ word }: { word: string }) {
  const { make } = useNames();
  return (
    <section data-story-new-name="">
      <strong>{m.storyNameNew({ name: word })}</strong>
      <p>{m.storyNameNewAsk()}</p>
      <div data-story-row="wrap">
        {NEW_KINDS.map((kind) => (
          <Button key={kind} size="sm" variant="secondary" onClick={() => make(word, kind)}>
            {kindWord(kind)}
          </Button>
        ))}
      </div>
      <NotName word={word} />
    </section>
  );
}

function NotName({ word }: { word: string }) {
  const { notName } = useNames();
  return (
    <div>
      <Button size="sm" variant="ghost" onClick={() => notName(word)}>
        {m.storyNotName()}
      </Button>
    </div>
  );
}

/** How many of the sentences that connect it a card shows before "Show more". */
const BESIDE = 3;

function CardPage({
  card: { page, opening, to, from, beside, first, namedIn },
  more,
  onMore,
  fix,
}: {
  card: NonNullable<ReturnType<StoryCards["card"]>>;
  more: boolean;
  onMore: () => void;
  fix: Shown["fix"];
}) {
  const { open, close } = useNames();
  const { draft } = page;
  const state = storyPageState(page);
  const go = (id: string, title: string) => (
    <button type="button" data-story-go="" onClick={() => open(id)}>
      {title}
    </button>
  );
  return (
    <section>
      {fix ? (
        <div data-story-row="">
          <span>{m.storyCardMeant({ name: draft.title })}</span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              fix(draft.title);
              close();
            }}
          >
            {m.storyCardFix()}
          </Button>
        </div>
      ) : null}
      <div data-story-row="wrap">
        <strong>{go(page.id, draft.title)}</strong>
        <Badge tone={draft.kind === "note" ? "outline" : state === "approved" ? "ok" : "warn"}>
          {draft.kind === "note"
            ? kindWord("note")
            : `${kindWord(draft.kind)} · ${stateWord(state)}`}
        </Badge>
      </div>
      {draft.aliases.length ? (
        <div data-story-hint="">{m.storyCardAlso({ names: draft.aliases.join(", ") })}</div>
      ) : null}
      <p data-story-card-words="">
        {(more ? draft.body || opening : opening) || m.storyCardEmpty()}
      </p>
      {more && draft.facts.length ? (
        <ul>
          {draft.facts.map((fact) => (
            <li key={fact.text}>
              {fact.text}
              {fact.truth === "believed" ? (
                <span data-story-hint=""> ({m.storyBelieved()})</span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {draft.kind === "note" ? null : (
        <div data-story-card-part="first">
          <span data-story-hint="">
            {draft.kind === "secret" ? m.storyRevealedIn() : m.storyCardFirst()}
          </span>
          {first ? (
            <span>
              {first.chapter ? `${first.chapter} · ` : null}
              {go(first.id, first.title)}
            </span>
          ) : (
            <span>{draft.kind === "secret" ? m.storyRevealedNever() : m.storyCardNowhere()}</span>
          )}
        </div>
      )}
      {to.length + from.length + beside.length ? (
        <div data-story-card-part="connected">
          <span data-story-hint="">{m.storyCardConnected()}</span>
          {/* The words sit between the two names they join: "lives in · Harbor" on Mara, "Mara · lives in" on Harbor. */}
          {to.map(({ id, title, label }) => (
            <span key={`to ${id}`}>
              {label ? `${label} · ` : null}
              {go(id, title)}
            </span>
          ))}
          {from.map(({ id, title, label }) => (
            <span key={`from ${id}`}>
              {go(id, title)}
              {label ? ` · ${label}` : null}
            </span>
          ))}
          {(more ? beside : beside.slice(0, BESIDE)).map(({ id, title, words }) => (
            <span key={`beside ${id}`}>
              {go(id, title)}: <q>{words}</q>
            </span>
          ))}
        </div>
      ) : null}
      {more && namedIn.length ? (
        <div data-story-card-part="named">
          <span data-story-hint="">{m.storyNamedIn()}</span>
          {namedIn.map(({ id, title }) => (
            <span key={id}>{go(id, title)}</span>
          ))}
        </div>
      ) : null}
      <div>
        <Button size="sm" variant="ghost" aria-expanded={more} onClick={onMore}>
          {more ? m.storyCardLess() : m.storyCardMore()}
        </Button>
      </div>
    </section>
  );
}

/** What pointing at a button with a page's name on it adds: that page's card. */
export function useCardOnPoint(pageId: string) {
  const { point, leave } = useNames();
  return {
    onMouseEnter: (event: React.MouseEvent<HTMLElement>) =>
      point({ pageIds: [pageId], box: event.currentTarget.getBoundingClientRect() }),
    onMouseLeave: leave,
  };
}

/** A button that goes to a page and, under the pointer, shows its card first. */
export function PageButton({ id, title }: { id: string; title: string }) {
  const { open } = useNames();
  return (
    <Button size="sm" variant="secondary" {...useCardOnPoint(id)} onClick={() => open(id)}>
      {title}
    </Button>
  );
}

/** Words to read, each story name in them a button that opens its card. */
export function NamedText({ text, self }: { text: string; self?: string }) {
  const { cards, pageId: open, show, point, leave } = useNames();
  /** The page these words are on, whose own name is no link there. */
  const pageId = self ?? open;
  const parts: ReactNode[] = [];
  let at = 0;
  for (const { from, to, quote, sure, pageIds } of wordsIn(text, cards, pageId)) {
    parts.push(text.slice(at, from));
    at = to;
    // A name spelled wrong is listed under "Things to fix", and Edit the words puts it right.
    if (sure === "no") {
      parts.push(
        <span key={from} data-story-typo="">
          {text.slice(from, to)}
        </span>,
      );
      continue;
    }
    parts.push(
      <button
        key={from}
        type="button"
        data-story-go=""
        data-story-name={pageIds[0] ?? ""}
        data-story-sure={sure}
        aria-haspopup="dialog"
        onMouseEnter={(event) =>
          point({ pageIds, quote, box: event.currentTarget.getBoundingClientRect() })
        }
        onMouseLeave={leave}
        onClick={(event) => {
          const opener = event.currentTarget;
          show({ pageIds, quote, box: opener.getBoundingClientRect(), opener });
        }}
      >
        {text.slice(from, to)}
      </button>,
    );
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

/** Words on a card that is itself one button: underlined, and a card under the pointer; the page behind it has the keys. */
export function NamedGlance({ text }: { text: string }) {
  const { cards, pageId, point, leave } = useNames();
  const parts: ReactNode[] = [];
  let at = 0;
  for (const { from, to, quote, sure, pageIds } of wordsIn(text, cards, pageId)) {
    if (sure === "no") continue;
    parts.push(
      text.slice(at, from),
      // biome-ignore lint/a11y/noStaticElementInteractions: resting on it only shows what the page behind the card says
      <span
        key={from}
        data-story-glance=""
        data-story-sure={sure}
        onMouseEnter={(event) =>
          point({ pageIds, quote, box: event.currentTarget.getBoundingClientRect() })
        }
        onMouseLeave={leave}
      >
        {text.slice(from, to)}
      </span>,
    );
    at = to;
  }
  parts.push(text.slice(at));
  return <>{parts}</>;
}

/** What the three underlines mean, beside a field that shows them. */
export function NamesKey() {
  return (
    <p data-story-key="">
      <span data-story-sure="yes">{m.storyKeyHasPage()}</span>
      <span data-story-sure="no">{m.storyKeyTypo()}</span>
      <span data-story-sure="new">{m.storyKeyNoPage()}</span>
    </p>
  );
}

/**
 * The story words of a field as buttons, so the keyboard reaches each card.
 * Only the ones that ask for something are listed: a typo, or no page yet.
 */
function NamesToSettle({
  text,
  words: found,
  onWords,
}: {
  text: string;
  words: Word[];
  onWords: (words: string) => void;
}) {
  const { show } = useNames();
  const seen = new Set<string>();
  const words = found.filter(
    ({ sure, quote }) => sure !== "yes" && !seen.has(quote) && seen.add(quote),
  );
  if (words.length === 0) return null;
  return (
    <div data-story-row="wrap" data-story-settle="">
      {words.map(({ from, to, quote, sure, pageIds }) => (
        <Button
          key={quote}
          size="sm"
          variant="secondary"
          aria-haspopup="dialog"
          onClick={(event) => {
            const opener = event.currentTarget;
            show({
              pageIds,
              quote,
              box: opener.getBoundingClientRect(),
              opener,
              ...(sure === "no"
                ? {
                    fix: (title: string) =>
                      onWords(text.slice(0, from) + corrected(quote, title) + text.slice(to)),
                  }
                : {}),
            });
          }}
        >
          {quote} · {sure === "no" ? m.storyTypoShort() : m.storyNoPageShort()}
        </Button>
      ))}
    </div>
  );
}

/** The styles that decide where each letter of a field stands. */
const LETTERS = [
  "font",
  "letterSpacing",
  "wordSpacing",
  "lineHeight",
  "textIndent",
  "textAlign",
  "direction",
  "tabSize",
  "paddingTop",
  "paddingRight",
  "paddingBottom",
  "paddingLeft",
] as const;

/** The possessive as typed survives a name put right: "Daila's" becomes "Dalia's". */
const corrected = (quote: string, title: string) => `${title}${/['’]s?$/.exec(quote)?.[0] ?? ""}`;

/**
 * A field whose story words are underlined. The words are drawn again, clear,
 * over the field with only their underlines showing, so typing, selecting
 * and undo stay the field's own.
 */
export function NamedTextArea({
  value,
  onWords,
  line = false,
  onEnter,
  ...rest
}: Omit<TextAreaProps, "value" | "onChange" | "ref"> & {
  value: string;
  /** One statement: Enter adds no line, and it grows as the words wrap. */
  line?: boolean;
  /** What Enter does in one statement, when it goes on to the next. */
  onEnter?: () => void;
  onWords: (words: string) => void;
}) {
  const { cards, pageId, point, leave, close, open } = useNames();
  const field = useRef<HTMLTextAreaElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const under = useRef<Word | null>(null);
  const mentions = useMemo(() => wordsIn(value, cards, pageId), [value, cards, pageId]);

  const follow = useCallback(() => {
    if (field.current && layer.current)
      layer.current.style.transform = `translateY(${-field.current.scrollTop}px)`;
  }, []);
  useLayoutEffect(() => {
    const from = field.current;
    const onto = layer.current;
    if (!from || !onto) return;
    const place = () => {
      const style = getComputedStyle(from);
      for (const name of LETTERS) onto.style[name] = style[name];
      // Inside the border and without the scroll bar, where the field lays out its own words.
      onto.style.left = `${from.clientLeft}px`;
      onto.style.top = `${from.clientTop}px`;
      onto.style.width = `${from.clientWidth}px`;
      follow();
    };
    place();
    const sizes = new ResizeObserver(place);
    sizes.observe(from);
    return () => sizes.disconnect();
  }, [follow]);
  // Words that bring a scroll bar make the lines narrower.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the words are what changes the bar
  useLayoutEffect(() => {
    if (field.current && layer.current)
      layer.current.style.width = `${field.current.clientWidth}px`;
    follow();
  }, [value, follow]);

  const wordAt = (x: number, y: number): { mention: Word; box: WordBox } | null => {
    const marks = layer.current?.querySelectorAll("mark") ?? [];
    for (const [at, mark] of [...marks].entries()) {
      for (const box of mark.getClientRects()) {
        const mention = mentions[at];
        if (mention && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)
          return { mention, box };
      }
    }
    return null;
  };
  const away = () => {
    if (under.current) leave();
    under.current = null;
  };

  const parts: ReactNode[] = [];
  let at = 0;
  for (const mention of mentions) {
    parts.push(
      value.slice(at, mention.from),
      <mark key={mention.from} data-story-sure={mention.sure}>
        {value.slice(mention.from, mention.to)}
      </mark>,
    );
    at = mention.to;
  }
  // A last empty line has height in the field, and here only with something on it.
  parts.push(`${value.slice(at)}\u200b`);

  return (
    <div data-story-named="">
      <div data-story-over="">
        <TextArea
          {...rest}
          ref={field}
          value={value}
          onChange={(event) => {
            under.current = null;
            close();
            onWords(line ? event.target.value.replace(/\s*\n\s*/g, " ") : event.target.value);
          }}
          {...(line
            ? {
                rows: 1,
                "data-story-line": "",
                onKeyDown: (event) => {
                  if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                  event.preventDefault();
                  onEnter?.();
                },
              }
            : {})}
          onScroll={follow}
          onMouseMove={(event) => {
            const found = event.buttons === 0 ? wordAt(event.clientX, event.clientY) : null;
            if (!found) return away();
            if (found.mention === under.current) return;
            under.current = found.mention;
            const { from, to, quote, sure, pageIds } = found.mention;
            point({
              pageIds,
              quote,
              box: found.box,
              ...(sure !== "no"
                ? {}
                : {
                    fix: (title: string) =>
                      onWords(value.slice(0, from) + corrected(quote, title) + value.slice(to)),
                  }),
            });
          }}
          onMouseLeave={away}
          onClick={(event) => {
            if (!event.ctrlKey && !event.metaKey) return;
            const [only, second] = wordAt(event.clientX, event.clientY)?.mention.pageIds ?? [];
            if (only && !second) open(only);
          }}
        />
        <div data-story-layer="" aria-hidden="true">
          <div ref={layer}>{parts}</div>
        </div>
      </div>
      <NamesToSettle text={value} words={mentions} onWords={onWords} />
    </div>
  );
}
