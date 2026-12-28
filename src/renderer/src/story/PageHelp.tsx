import * as m from "@shared/i18n/messages.generated";
import type { StoryProblem } from "@shared/story/checks";
import {
  pageText,
  type StoryBook,
  type StoryChecked,
  type StoryPage,
  type StoryWriterView,
  smallSuggestion,
} from "@shared/story/types";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Button, TextArea } from "../design";
import { openWriterSettings } from "./openStory";
import { PageButton } from "./StoryNames";
import { SuggestionCard } from "./SuggestionCard";
import { failureWords, problemWords } from "./storyWords";
import { useTyped, wishBox } from "./typed";

type Asking = {
  book: StoryBook;
  page: StoryPage;
  writer: StoryWriterView | null;
  /** Saves what is typed, so what is asked about is what is on the screen. */
  saveFirst: () => Promise<number | null>;
};

/** One question to the writing model at a time, with why it failed. */
export function useAsk(saveFirst: Asking["saveFirst"]) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const run = async <T extends object>(
    call: () => Promise<T | { failed: Parameters<typeof failureWords>[0] }>,
  ): Promise<T | null> => {
    setBusy(true);
    setFailed(null);
    try {
      if ((await saveFirst()) === null) return null;
      const answer = await call();
      if (!("failed" in answer)) return answer;
      setFailed(failureWords(answer.failed));
    } catch {
      setFailed(failureWords("provider"));
    } finally {
      setBusy(false);
    }
    return null;
  };
  return { busy, failed, run };
}

/** The button pressed is gone with its answer, so focus goes to what can be done with the page. */
export const focusPageActs = (): void =>
  document.querySelector<HTMLElement>("[data-story-edit]")?.focus();

/** What AI wrote for this page, waiting for the person's answer. */
export function PageSuggestions({ book, page, saveFirst }: Omit<Asking, "writer">) {
  return book.suggestions
    .filter((held) => held.pageId === page.id && smallSuggestion(held) === null)
    .map((suggestion) => (
      <SuggestionCard
        key={suggestion.id}
        suggestion={suggestion}
        draft={page.draft}
        onAnswer={async (use) => {
          if ((await saveFirst()) === null) return;
          await window.heygm.story.answerSuggestion({ suggestionId: suggestion.id, use });
          focusPageActs();
        }}
      />
    ));
}

/** Asks the writing model for new words. They come back as a suggestion. */
export function WriteHelp({
  book,
  page,
  writer,
  saveFirst,
  onTaste,
}: Asking & { onTaste: () => void }) {
  const [ask, setAsk] = useTyped(wishBox(page.id));
  const { busy, failed, run } = useAsk(saveFirst);
  const write = async () => {
    if (ask.trim() === "" || busy) return;
    const written = await run(() =>
      window.heygm.story.write(
        { projectId: book.projectId, pageId: page.id, ask },
        page.draft.title,
      ),
    );
    if (!written) return;
    setAsk("");
    // What came back is what the person asked for, so it is where they go on.
    requestAnimationFrame(() =>
      [...document.querySelectorAll<HTMLElement>("[data-story-suggestion]")].at(-1)?.focus(),
    );
  };
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.scrollIntoView({ block: "nearest" });
  }, []);
  return (
    <section ref={panel} data-story-panel="" aria-label={m.storyWriteHelp()}>
      <TextArea
        autoFocus
        aria-label={m.storyWhatChange()}
        data-story-ask=""
        rows={3}
        placeholder={m.storyAskPlaceholder()}
        value={ask}
        onChange={(event) => setAsk(event.target.value)}
        onSend={() => void write()}
      />
      <div data-story-row="wrap">
        <Button
          variant="secondary"
          pending={busy}
          disabled={ask.trim() === "" || busy || !writer?.using}
          onClick={() => void write()}
        >
          {m.storyWrite()}
        </Button>
        <Button
          variant="ghost"
          data-story-settings=""
          onClick={() =>
            void saveFirst().then((saved) => {
              if (saved === null) return;
              openWriterSettings();
            })
          }
        >
          {m.commandSettingsOpen()}
        </Button>
        <Button
          variant="ghost"
          data-story-taste-open=""
          onClick={() => void saveFirst().then((saved) => saved !== null && onTaste())}
        >
          {m.storyTasteOpen()}
        </Button>
      </div>
      <div data-story-hint="">
        {writer?.using
          ? m.storyWriterNow({ model: writer.using.name })
          : writer
            ? failureWords(writer.picked ? "model-gone" : "no-model")
            : null}
      </div>
      <Failed words={failed} />
    </section>
  );
}

export const Failed = ({ words }: { words: string | null }) => (
  <div role="status">{words ? <p data-story-failed="">{words}</p> : null}</div>
);

/** What fits a page only on request: clashes, what the game remembers, where it is named, and taking it out. */
export function PageMore({
  book,
  page,
  writer,
  saveFirst,
  namedIn,
  onRemove,
}: Asking & { namedIn: readonly string[]; onRemove: () => void }) {
  const titles = new Map(book.pages.map((held) => [held.id, held.draft.title]));
  const { scene, kind } = page.draft;
  const remembered = scene
    ? [...(scene.condition ? [`${m.storyWhen()}: ${scene.condition}`] : []), ...scene.effects]
    : [];
  const made = [
    ...new Map(
      book.uses.filter(({ pageId }) => pageId === page.id).map((use) => [use.taskId, use]),
    ).values(),
  ];
  return (
    <section data-story-panel="" aria-label={m.storyMore()}>
      {kind === "note" ? null : (
        <Clashes book={book} page={page} writer={writer} saveFirst={saveFirst} titles={titles} />
      )}
      {remembered.length ? (
        <Part title={m.storyRemembersAfter()}>
          {remembered.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Part>
      ) : null}
      {made.length ? (
        <Part title={m.storyMadeWith()}>
          <p>{made.map(({ taskTitle }) => taskTitle).join(", ")}</p>
        </Part>
      ) : null}
      {namedIn.length ? (
        <Part title={m.storyNamedIn()}>
          <div data-story-row="wrap">
            {namedIn.map((id) => (
              <PageButton key={id} id={id} title={titles.get(id) ?? ""} />
            ))}
          </div>
        </Part>
      ) : null}
      <div>
        <Button variant="ghost" data-story-remove="" onClick={onRemove}>
          {m.storyRemoveNamed({ name: page.draft.title })}
        </Button>
      </div>
    </section>
  );
}

const Part = ({ title, children }: { title: string; children: ReactNode }) => (
  <div data-story-field="">
    <h3>{title}</h3>
    {children}
  </div>
);

function Clashes({
  book,
  page,
  writer,
  saveFirst,
  titles,
}: Asking & { titles: ReadonlyMap<string, string> }) {
  const { story } = window.heygm;
  const { busy, failed, run } = useAsk(saveFirst);
  // "No clash found" would be untrue right after the person kept one on purpose.
  const [settled, setSettled] = useState(false);
  const [checked, setChecked] = useState<Extract<StoryChecked, { clashes: unknown }> | null>(null);
  return (
    <div data-story-field="">
      <div>
        <Button
          variant="secondary"
          pending={busy}
          disabled={busy || !writer?.using}
          onClick={() =>
            void run(() => story.check(page.id)).then((answer) => {
              if (!answer || !("clashes" in answer)) return;
              setSettled(false);
              setChecked(answer);
            })
          }
        >
          {m.storyCheck()}
        </Button>
      </div>
      <div data-story-hint="">{m.storyCheckAbout()}</div>
      <div role="status">
        {checked && checked.clashes.length === 0 && !settled ? (
          <p>
            {checked.compared === 0
              ? m.storyCheckNothing()
              : m.storyCheckClean({ count: checked.compared })}
          </p>
        ) : null}
      </div>
      <Failed words={failed} />
      {checked?.clashes.map((clash) => (
        <div key={clash.key} data-story-clash="">
          <p>{clash.message}</p>
          <div data-story-hint="">{m.storyClashThis()}</div>
          <div data-story-words="next">{clash.here}</div>
          <div data-story-hint="">
            {m.storyClashOther({ page: titles.get(clash.pageId) ?? "" })}
          </div>
          <div data-story-words="next">{clash.there}</div>
          <div>
            <Button
              variant="ghost"
              onClick={() => {
                void story.sayOnPurpose({
                  projectId: book.projectId,
                  said: { pageId: page.id, key: clash.key },
                });
                setSettled(true);
                setChecked({
                  ...checked,
                  clashes: checked.clashes.filter(({ key }) => key !== clash.key),
                });
              }}
            >
              {m.storyClashPurpose()}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

/** What does not fit yet, found with no AI, and work made with an older version. */
export function PageProblems({
  book,
  page,
  problems,
}: {
  book: StoryBook;
  page: StoryPage;
  problems: readonly StoryProblem[];
}) {
  // A page with no words says so by itself; what it lacks is not news yet.
  const lines = pageText(page.draft) === "" ? [] : problems.map(problemWords);
  const { approved } = page;
  const old = book.uses.filter(
    (use) => use.pageId === page.id && approved && use.version < approved.version,
  );
  if (lines.length + old.length === 0) return null;
  return (
    <section data-story-panel="" data-story-problems="">
      <h3>{m.storyProblems()}</h3>
      <ul>
        {lines.map((words) => (
          <li key={words}>{words}</li>
        ))}
        {old.map((use) => (
          <li key={use.taskId}>{m.storyUsedOld({ task: use.taskTitle })}</li>
        ))}
      </ul>
    </section>
  );
}
