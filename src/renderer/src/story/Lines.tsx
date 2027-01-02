import * as m from "@shared/i18n/messages.generated";
import type { StoryProblem } from "@shared/story/checks";
import { initialState, parseCondition, variablesRead } from "@shared/story/expr";
import { linesNow } from "@shared/story/lines";
import { storyStage } from "@shared/story/parts";
import type {
  StoryBook,
  StoryLine,
  StoryPage,
  StoryPageKind,
  StoryState,
  StoryValue,
  StoryVariable,
} from "@shared/story/types";
import { useContext, useState } from "react";
import { Button, Input } from "../design";
import { GlyphButton, PickSelect } from "./fields";
import { landInNew } from "./landInNew";
import { PageProblems } from "./PageHelp";
import { changePicked, PagePick, type PickedPage, picked } from "./PagePick";
import { PutInGame } from "./PutInGame";
import { NamedTextArea, PageButton } from "./StoryNames";
import {
  ApprovePage,
  changeOutline,
  SavesContext,
  SaveTrouble,
  saveAll,
  usePageDraft,
} from "./saves";
import { PageState } from "./storyParts";
import { whenWords } from "./storyWords";

const SPEAKERS: readonly StoryPageKind[] = ["character", "group"];
const NEW_WHEN = "new-when";

/** What a line can wait for: each yes-or-no thing the game remembers, and each word of a list. */
const whensOf = (variables: readonly StoryVariable[]): string[] =>
  variables.flatMap((variable) =>
    variable.type === "boolean"
      ? [variable.id]
      : variable.type === "enum"
        ? variable.values.map((value) => `${variable.id} == ${value}`)
        : [],
  );

/** A name a condition can read, made from the person's own words, that no other has. */
export function whenId(words: string, variables: readonly StoryVariable[]): string {
  const base =
    words
      .normalize("NFKD")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^[_0-9]+|_+$/g, "")
      .slice(0, 40) || "when";
  // The words of a condition's own language can name nothing.
  const free = (id: string) =>
    !variables.some((held) => held.id === id) &&
    !["and", "or", "not", "true", "false"].includes(id);
  if (free(base)) return base;
  let n = 2;
  while (!free(`${base}_${n}`)) n++;
  return `${base}_${n}`;
}

/** Who says what, and when (docs/story.md, "Lines"), with a place to try it. */
export function Lines({
  book,
  problems,
  onRemembers,
}: {
  book: StoryBook;
  problems: readonly StoryProblem[];
  /** Opens the list of what the game remembers. */
  onRemembers: () => void;
}) {
  const saves = useContext(SavesContext);
  const [adding, setAdding] = useState(false);
  const [page, setPage] = useState<PickedPage>({ id: "" });
  const [said, setSaid] = useState<Said | null>(null);
  const speakers = book.pages.filter(({ draft }) => draft.lines.length > 0);
  const add = async () => {
    const added = await changePicked(saves, book.projectId, page, (draft) => ({
      ...draft,
      lines: [...draft.lines, { text: "", when: [] }],
    }));
    if (!added) return;
    setAdding(false);
    setPage({ id: "" });
  };
  return (
    <div data-story-halves="">
      <section data-story-stack="" aria-label={m.storyLinesTitle()}>
        <div>
          <h3>{m.storyLinesTitle()}</h3>
          <p data-story-hint="">{m.storyLinesHint()}</p>
        </div>
        {speakers.length === 0 && !adding ? <p data-story-hint="">{m.storyLinesEmpty()}</p> : null}
        {speakers.map((speaker) => (
          <Speaker
            key={speaker.id}
            book={book}
            page={speaker}
            said={said?.pageId === speaker.id ? said.lines : []}
            problems={problems.filter(({ pageId }) => pageId === speaker.id)}
          />
        ))}
        {adding ? (
          <div data-story-box="">
            <PagePick
              label={m.storyWhoTalks()}
              kinds={SPEAKERS}
              book={{
                ...book,
                pages: book.pages.filter(({ draft }) => draft.lines.length === 0),
              }}
              page={page}
              onPage={setPage}
            />
            <div data-story-row="wrap">
              <Button
                size="sm"
                variant="primary"
                disabled={!picked(page)}
                onClick={() => landInNew(add, "[data-story-speaker] textarea")}
              >
                {m.storyAddIt()}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
                {m.storyCancel()}
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <Button variant="secondary" data-story-add-speaker="" onClick={() => setAdding(true)}>
              {m.storySpeakerAdd()}
            </Button>
          </div>
        )}
      </section>
      {speakers.length ? (
        <TryIt
          book={book}
          speakers={speakers}
          said={said}
          onSaid={setSaid}
          onRemembers={onRemembers}
        />
      ) : null}
    </div>
  );
}

function Speaker({
  book,
  page,
  said,
  problems,
}: {
  book: StoryBook;
  page: StoryPage;
  /** The lines that just won, to be lit. */
  said: readonly StoryLine[];
  problems: readonly StoryProblem[];
}) {
  const { value, set, trouble, keepMine, adopt, flush } = usePageDraft(book.projectId, page);
  const { lines } = value;
  const now = { ...page, draft: value };
  const waits = lines.find(({ text }) => storyStage(book, now, text) === "ready");
  const change = (at: number, part: Partial<StoryLine>) =>
    set({ lines: lines.map((held, i) => (i === at ? { ...held, ...part } : held)) });
  const won = (line: StoryLine) =>
    said.some(({ text, when }) => text === line.text && when.join() === line.when.join());
  return (
    <article data-story-box="" data-story-speaker={page.id}>
      <div data-story-row="wrap">
        <PageButton id={page.id} title={value.title} />
        <span data-story-spacer="" />
        <PageState page={now} asked={false} />
        <ApprovePage page={now} flush={flush} size="sm" />
      </div>
      <SaveTrouble trouble={trouble} onKeep={() => void keepMine()} onTake={adopt} />
      {lines.map((line, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a line is its place in the list; its words change as they are typed
        <div key={at} data-story-said="" data-story-won={won(line) || undefined}>
          <div data-story-row="">
            <NamedTextArea
              line
              aria-label={m.storyLineWords({ name: value.title })}
              placeholder={m.storyLineExample()}
              value={line.text}
              onWords={(text) => change(at, { text })}
            />
            <GlyphButton
              glyph="remove"
              label={m.storyRemoveNamed({ name: line.text || m.storyLineNew() })}
              onClick={() => set({ lines: lines.filter((_, i) => i !== at) })}
            />
          </div>
          <Whens book={book} line={line} onWhen={(when) => change(at, { when })} />
        </div>
      ))}
      <div>
        <Button
          size="sm"
          variant="ghost"
          aria-label={m.storyLineAddFor({ name: value.title })}
          onClick={() => landInNew(() => set({ lines: [...lines, { text: "", when: [] }] }))}
        >
          {m.storyLineAdd()}
        </Button>
      </div>
      {waits ? <PutInGame page={now} line={waits.text} quiet /> : null}
      <PageProblems book={book} page={page} problems={problems} />
    </article>
  );
}

function Whens({
  book,
  line,
  onWhen,
}: {
  book: StoryBook;
  line: StoryLine;
  onWhen: (when: string[]) => void;
}) {
  const { variables } = book.outline;
  const [making, setMaking] = useState(false);
  const [words, setWords] = useState("");
  const make = async () => {
    const description = words.trim();
    if (description === "") return;
    let id = "";
    const saved = await changeOutline(book.projectId, (outline) => {
      const held = outline.variables.find(
        (one) =>
          one.type === "boolean" && one.description.toLowerCase() === description.toLowerCase(),
      );
      id = held?.id ?? whenId(description, outline.variables);
      return held
        ? outline
        : {
            ...outline,
            variables: [...outline.variables, { type: "boolean", id, description, initial: false }],
          };
    });
    if (!saved) return;
    if (!line.when.includes(id)) onWhen([...line.when, id]);
    setMaking(false);
    setWords("");
  };
  return (
    <div data-story-when="">
      <span>{line.when.length ? m.storyLineWhen() : m.storyLineAnyTime()}</span>
      {line.when.map((when) => {
        const name = whenWords(when, variables);
        return (
          <button
            key={when}
            type="button"
            data-story-tag=""
            aria-label={m.storyRemoveNamed({ name })}
            onClick={() => onWhen(line.when.filter((held) => held !== when))}
          >
            {name} <span aria-hidden="true">×</span>
          </button>
        );
      })}
      {making ? (
        <div data-story-row="wrap">
          <Input
            autoFocus
            aria-label={m.storyWhenNewWords()}
            placeholder={m.storyWhenNewExample()}
            value={words}
            style={{ width: "auto", flex: "1 1 180px" }}
            onChange={(event) => setWords(event.target.value)}
            onSend={() => void make()}
          />
          <Button
            size="sm"
            variant="secondary"
            disabled={words.trim() === ""}
            onClick={() => void make()}
          >
            {m.storyAdd()}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setMaking(false)}>
            {m.storyCancel()}
          </Button>
        </div>
      ) : (
        <PickSelect
          label={m.storyWhenAdd()}
          choices={[
            ...whensOf(variables)
              .filter((when) => !line.when.includes(when))
              .map((when) => ({ value: when, label: whenWords(when, variables) })),
            { value: NEW_WHEN, label: m.storyWhenNew() },
          ]}
          onPick={(when) => (when === NEW_WHEN ? setMaking(true) : onWhen([...line.when, when]))}
        />
      )}
    </div>
  );
}

type Said = { pageId: string; name: string; lines: StoryLine[] };

/** Says what a person in the game would say, with what is going on ticked by hand. */
function TryIt({
  book,
  speakers,
  said,
  onSaid,
  onRemembers,
}: {
  book: StoryBook;
  speakers: readonly StoryPage[];
  said: Said | null;
  onSaid: (said: Said | null) => void;
  onRemembers: () => void;
}) {
  const saves = useContext(SavesContext);
  const { variables } = book.outline;
  const [ticked, setTicked] = useState<StoryState>({});
  const [chosen, setChosen] = useState("");
  const speaker = speakers.find(({ id }) => id === chosen) ?? speakers[0];
  const read = new Set<string>();
  for (const { draft } of speakers)
    for (const condition of draft.lines.flatMap(({ when }) => when)) {
      const parsed = parseCondition(condition);
      if (parsed.ok) variablesRead(parsed.ast, variables, read);
    }
  const state = { ...initialState(variables), ...ticked };
  const tick = (id: string, value: StoryValue) => {
    setTicked({ ...ticked, [id]: value });
    onSaid(null);
  };
  const say = async () => {
    if (!speaker || !(await saveAll(saves))) return;
    const { pages } = await window.heygm.story.book(book.projectId);
    const page = pages.find(({ id }) => id === speaker.id);
    if (!page) return;
    onSaid({ pageId: page.id, name: page.draft.title, lines: linesNow(page.draft.lines, state) });
  };
  const [first] = said?.lines ?? [];
  return (
    <section data-story-stack="" data-story-try="" aria-label={m.storyTry()}>
      <div>
        <h3>{m.storyTry()}</h3>
        <p data-story-hint="">{read.size ? m.storyTryHint() : m.storyTryPlain()}</p>
      </div>
      {variables
        .filter(({ id }) => read.has(id))
        .map((variable) => {
          const name = variable.description.trim() || variable.id;
          const value = state[variable.id];
          return variable.type === "boolean" ? (
            <label key={variable.id} data-story-tick="">
              <input
                type="checkbox"
                checked={value === true}
                onChange={(event) => tick(variable.id, event.target.checked)}
              />
              {name}
            </label>
          ) : (
            <div key={variable.id} data-story-tick="">
              <span>{name}</span>
              {variable.type === "enum" ? (
                <select
                  data-story-select=""
                  aria-label={name}
                  value={String(value)}
                  onChange={(event) => tick(variable.id, event.target.value)}
                >
                  {variable.values.map((one) => (
                    <option key={one}>{one}</option>
                  ))}
                </select>
              ) : (
                <Input
                  type="number"
                  aria-label={name}
                  value={String(value)}
                  style={{ width: 96 }}
                  onChange={(event) => tick(variable.id, Number(event.target.value) || 0)}
                />
              )}
            </div>
          );
        })}
      {speakers.length > 1 ? (
        <select
          data-story-select=""
          aria-label={m.storyWhoTalks()}
          value={speaker?.id}
          onChange={(event) => {
            setChosen(event.target.value);
            onSaid(null);
          }}
        >
          {speakers.map(({ id, draft }) => (
            <option key={id} value={id}>
              {draft.title}
            </option>
          ))}
        </select>
      ) : null}
      <div>
        <Button variant="primary" data-story-say="" onClick={() => void say()}>
          {m.storySay()}
        </Button>
      </div>
      <div role="status" data-story-stack="tight" data-story-answer="">
        {said && first ? (
          <>
            {said.lines.map(({ text }) => (
              <div key={text} data-story-speech="">
                <b>{said.name}</b>
                {text}
              </div>
            ))}
            <p data-story-hint="">
              {said.lines.length > 1 ? `${m.storySaidAny()} ` : ""}
              {first.when.length
                ? m.storySaidWhy({ count: first.when.length })
                : m.storySaidEveryday()}
            </p>
          </>
        ) : said ? (
          <div data-story-box="">
            <b>{m.storySilence()}</b>
            <p>{m.storySilenceWhy()}</p>
          </div>
        ) : null}
      </div>
      <div>
        <Button size="sm" variant="ghost" onClick={onRemembers}>
          {m.storyRemembersEdit()}
        </Button>
      </div>
    </section>
  );
}
