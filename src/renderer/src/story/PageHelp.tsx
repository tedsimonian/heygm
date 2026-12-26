import * as m from "@shared/i18n/messages.generated";
import type { StoryProblem } from "@shared/story/checks";
import {
  pageText,
  type StoryBook,
  type StoryChecked,
  type StoryPage,
  type StoryWriterView,
} from "@shared/story/types";
import { useState } from "react";
import { Button, TextArea } from "../design";
import { NamesHere, PageButton } from "./StoryNames";
import { SuggestionCard } from "./SuggestionCard";
import { failureWords, problemWords } from "./storyWords";

/** Beside a page: suggestions, help with writing, clashes, things to fix and where else it is named. */
export function PageHelp({
  book,
  page,
  problems,
  namedIn,
  writer,
  saveFirst,
}: {
  book: StoryBook;
  page: StoryPage;
  problems: readonly StoryProblem[];
  namedIn: readonly string[];
  writer: StoryWriterView | null;
  /** Saves what is typed, so what is asked about is what is on the screen. */
  saveFirst: () => Promise<number | null>;
}) {
  const { story } = window.heygm;
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState<"write" | "check" | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [checked, setChecked] = useState<Extract<StoryChecked, { clashes: unknown }> | null>(null);
  const titles = new Map(book.pages.map((held) => [held.id, held.draft.title]));
  const suggestions = book.suggestions.filter(({ pageId }) => pageId === page.id);
  const old = book.uses.filter(
    (use) => use.pageId === page.id && page.approved && use.version < page.approved.version,
  );

  const run = async <T extends object>(
    what: "write" | "check",
    call: () => Promise<T | { failed: Parameters<typeof failureWords>[0] }>,
  ): Promise<T | null> => {
    setBusy(what);
    setFailed(null);
    try {
      if ((await saveFirst()) === null) return null;
      const answer = await call();
      if (!("failed" in answer)) return answer;
      setFailed(failureWords(answer.failed));
    } catch {
      setFailed(failureWords("provider"));
    } finally {
      setBusy(null);
    }
    return null;
  };
  const write = async () => {
    if (ask.trim() === "" || busy) return;
    const written = await run("write", () =>
      story.write({ projectId: book.projectId, pageId: page.id, ask }, page.draft.title),
    );
    if (written) setAsk("");
  };

  return (
    <aside data-story-help="" aria-label={m.storyWriteHelp()}>
      {suggestions.map((suggestion) => (
        <SuggestionCard
          key={suggestion.id}
          suggestion={suggestion}
          draft={page.draft}
          onAnswer={async (use) => {
            if ((await saveFirst()) === null) return;
            await story.answerSuggestion({ suggestionId: suggestion.id, use });
          }}
        />
      ))}
      {page.draft.kind === "note" ? null : (
        <>
          <section>
            <h3>{m.storyWriteHelp()}</h3>
            <TextArea
              aria-label={m.storyWriteHelp()}
              data-story-ask=""
              rows={4}
              placeholder={m.storyAskPlaceholder()}
              value={ask}
              onChange={(event) => setAsk(event.target.value)}
              onSend={() => void write()}
            />
            <div data-story-hint="">
              {writer?.using
                ? m.storyWriterNow({ model: writer.using.name })
                : writer
                  ? failureWords(writer.picked ? "model-gone" : "no-model")
                  : null}
            </div>
            <div>
              <Button
                size="sm"
                variant="secondary"
                pending={busy === "write"}
                disabled={ask.trim() === "" || busy !== null || !writer?.using}
                onClick={() => void write()}
              >
                {m.storyWrite()}
              </Button>
            </div>
          </section>
          <section>
            <div>
              <Button
                size="sm"
                variant="secondary"
                pending={busy === "check"}
                disabled={busy !== null || !writer?.using}
                onClick={() =>
                  void run("check", () => story.check(page.id)).then((answer) => {
                    if (answer && "clashes" in answer) setChecked(answer);
                  })
                }
              >
                {m.storyCheck()}
              </Button>
            </div>
            <div data-story-hint="">{m.storyCheckAbout()}</div>
            <div role="status">
              {failed ? <p data-story-failed="">{failed}</p> : null}
              {checked && checked.clashes.length === 0 ? (
                <p>
                  {checked.compared === 0
                    ? m.storyCheckNothing()
                    : m.storyCheckClean({ count: checked.compared })}
                </p>
              ) : null}
            </div>
            {checked?.clashes.map((clash) => (
              <div key={clash.key} data-story-clash="">
                <p>{clash.message}</p>
                <div data-story-hint="">{m.storyClashThis()}</div>
                <div data-story-words="next">{clash.here}</div>
                <div data-story-hint="">
                  {m.storyClashOther({ page: titles.get(clash.pageId) ?? "" })}
                </div>
                <div data-story-words="next">{clash.there}</div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    void story.sayOnPurpose({
                      projectId: book.projectId,
                      said: { pageId: page.id, key: clash.key },
                    });
                    setChecked({
                      ...checked,
                      clashes: checked.clashes.filter(({ key }) => key !== clash.key),
                    });
                  }}
                >
                  {m.storyClashPurpose()}
                </Button>
              </div>
            ))}
          </section>
        </>
      )}
      {problems.length || old.length ? (
        <section data-story-problems="">
          <h3>{m.storyProblems()}</h3>
          <ul>
            {problems.map((problem) => {
              const words = problemWords(problem);
              return <li key={words}>{words}</li>;
            })}
            {old.map((use) => (
              <li key={use.taskId}>{m.storyUsedOld({ task: use.taskTitle })}</li>
            ))}
          </ul>
        </section>
      ) : null}
      <NamesHere text={pageText(page.draft)} />
      {namedIn.length ? (
        <section>
          <h3>{m.storyNamedIn()}</h3>
          <div data-story-row="wrap">
            {namedIn.map((id) => (
              <PageButton key={id} id={id} title={titles.get(id) ?? ""} />
            ))}
          </div>
        </section>
      ) : null}
    </aside>
  );
}
