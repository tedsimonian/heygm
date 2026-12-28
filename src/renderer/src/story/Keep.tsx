import * as m from "@shared/i18n/messages.generated";
import {
  pageText,
  type StoryBook,
  type StoryContent,
  type StoryPage,
  type StorySuggestion,
  type StoryWriterView,
  smallSuggestion,
} from "@shared/story/types";
import { useContext, useRef, useState } from "react";
import { Button, Input } from "../design";
import { type LeavesFocusTo, useLeavesFocusTo } from "../design/focus";
import { GlyphButton } from "./fields";
import { Failed, useAsk } from "./PageHelp";
import { NamedText, NamedTextArea } from "./StoryNames";
import { SavesContext, saveAll } from "./saves";
import { failureWords } from "./storyWords";

/** What a person answers with one press: put it in, or not. Everything typed is saved first. */
function useAnswer() {
  const saves = useContext(SavesContext);
  const [busy, setBusy] = useState<string | null>(null);
  const answer = async (suggestionId: string, use: boolean) => {
    setBusy(suggestionId);
    try {
      if (await saveAll(saves)) await window.heygm.story.answerSuggestion({ suggestionId, use });
    } finally {
      setBusy(null);
    }
  };
  return { busy, answer };
}

/** An answered one goes, and the keyboard goes on to the next, or to what is left beside it. */
const besideFound: LeavesFocusTo = (gone) => {
  const left = [...(gone.closest("section")?.querySelectorAll<HTMLElement>("button") ?? [])].filter(
    (button) => !gone.contains(button),
  );
  return (
    left.find((button) => button.closest("[data-story-small]")) ??
    left[0] ??
    document.querySelector<HTMLElement>("[data-story-edit], [data-story-add-piece]")
  );
};

function Found({
  suggestion: { id },
  text,
  on,
  yes,
  busy,
  onAnswer,
}: {
  suggestion: StorySuggestion;
  text: string;
  /** The page it goes on, when that is not the open one. */
  on?: string | undefined;
  yes: string;
  busy: boolean;
  onAnswer: (use: boolean) => void;
}) {
  const box = useRef<HTMLElement>(null);
  useLeavesFocusTo(box, besideFound);
  return (
    <article ref={box} data-story-box="" data-story-small={id}>
      {on ? <span data-story-hint="">{m.storyFindOn({ page: on })}</span> : null}
      <p>
        <NamedText text={text} />
      </p>
      <div data-story-row="wrap">
        <Button
          size="sm"
          variant="secondary"
          aria-label={`${yes}: ${text}`}
          aria-disabled={busy}
          onClick={() => !busy && onAnswer(true)}
        >
          {yes}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-label={`${m.storyNotThis()}: ${text}`}
          aria-disabled={busy}
          onClick={() => !busy && onAnswer(false)}
        >
          {m.storyNotThis()}
        </Button>
      </div>
    </article>
  );
}

/** Small things from the person's own words that a player could find, each with a good spot. */
export function FoundPieces({ book }: { book: StoryBook }) {
  const { busy, answer } = useAnswer();
  const titles = new Map(book.pages.map(({ id, draft }) => [id, draft.title]));
  const found = book.suggestions.filter((held) => smallSuggestion(held) === "find");
  if (found.length === 0) return null;
  return (
    <section data-story-stack="" aria-label={m.storyBelongs()}>
      <div>
        <h3>{m.storyBelongs()}</h3>
        <p data-story-hint="">{m.storyBelongsHint()}</p>
      </div>
      {found.map((held) => (
        <Found
          key={held.id}
          suggestion={held}
          text={held.change.addClues?.[0]?.text ?? ""}
          on={titles.get(held.pageId ?? "")}
          yes={m.storyAddIt()}
          busy={busy !== null}
          onAnswer={(use) => void answer(held.id, use)}
        />
      ))}
    </section>
  );
}

/**
 * The statements every helper's work is checked against (docs/story.md,
 * "Must stay true"). HeyGM finds them in the person's own words when asked;
 * only a press keeps one.
 */
export function MustStayTrue({
  book,
  page,
  value,
  set,
  writer,
  editing,
}: {
  book: StoryBook;
  page: StoryPage;
  value: StoryContent;
  set: (part: Partial<StoryContent>) => void;
  writer: StoryWriterView | null;
  editing: boolean;
}) {
  const saves = useContext(SavesContext);
  const { busy, answer } = useAnswer();
  const [own, setOwn] = useState("");
  const [why, setWhy] = useState(false);
  const [none, setNone] = useState(false);
  const looking = useAsk(async () => ((await saveAll(saves)) ? 0 : null));
  const { facts } = value;
  const found = book.suggestions.filter(
    (held) => held.pageId === page.id && smallSuggestion(held) === "keep",
  );
  const words = pageText({ ...value, facts: [] }) !== "";
  const look = async () => {
    setNone(false);
    const sorted = await looking.run(() => window.heygm.story.sort(page.id));
    if (sorted) setNone(sorted.found === 0);
  };
  const keep = () => {
    const text = own.trim();
    if (text === "") return;
    set({ facts: [...facts, { text, truth: "true" }] });
    setOwn("");
  };
  return (
    <section data-story-stack="" data-story-keep="" aria-label={m.storyKeep()}>
      <div>
        <h3>{m.storyKeep()}</h3>
        <p data-story-hint="">{m.storyKeepHint()}</p>
      </div>
      {facts.map((fact, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a statement is its place in the list; its words change as they are typed
        <div key={at} data-story-kept="">
          <i className="fm-lamp" data-tone="done" />
          {editing ? (
            <NamedTextArea
              line
              aria-label={m.storyKeepWords()}
              value={fact.text}
              onWords={(text) =>
                set({ facts: facts.map((held, i) => (i === at ? { ...held, text } : held)) })
              }
            />
          ) : (
            <p>
              <NamedText text={fact.text} />
              {fact.truth === "believed" ? (
                <span data-story-hint=""> ({m.storyBelieved()})</span>
              ) : null}
            </p>
          )}
          <GlyphButton
            glyph="remove"
            label={m.storyRemoveNamed({ name: fact.text || m.storyKeep() })}
            onClick={() => set({ facts: facts.filter((_, i) => i !== at) })}
          />
        </div>
      ))}
      {found.map((held) => (
        <Found
          key={held.id}
          suggestion={held}
          text={held.change.addFacts?.[0]?.text ?? ""}
          yes={m.storyKeepIt()}
          busy={busy !== null}
          onAnswer={(use) => void answer(held.id, use)}
        />
      ))}
      {words ? (
        <div data-story-stack="tight">
          <div>
            <Button
              size="sm"
              variant="secondary"
              data-story-look=""
              pending={looking.busy}
              disabled={looking.busy || !writer?.using}
              onClick={() => void look()}
            >
              {m.storyKeepFind()}
            </Button>
          </div>
          <span data-story-hint="">
            {writer?.using
              ? m.storyKeepCost({ model: writer.using.name })
              : writer
                ? failureWords(writer.picked ? "model-gone" : "no-model")
                : null}
          </span>
          <Failed words={looking.failed} />
          <div role="status">{none ? <p data-story-hint="">{m.storyKeepNone()}</p> : null}</div>
        </div>
      ) : null}
      <div data-story-row="">
        <Input
          aria-label={m.storyKeepOwn()}
          placeholder={m.storyKeepOwn()}
          value={own}
          onChange={(event) => setOwn(event.target.value)}
          onSend={keep}
        />
        <Button
          size="sm"
          variant="ghost"
          disabled={own.trim() === ""}
          aria-label={m.storyKeepOwnAdd()}
          onClick={keep}
        >
          {m.storyAdd()}
        </Button>
      </div>
      <div>
        <Button size="sm" variant="ghost" aria-expanded={why} onClick={() => setWhy(!why)}>
          {m.storyKeepWhy()}
        </Button>
        {why ? (
          <div data-story-box="">
            <p>{m.storyKeepWhyExample()}</p>
            <p data-story-hint="">{m.storyKeepWhyThen()}</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
