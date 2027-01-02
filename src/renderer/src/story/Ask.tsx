import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { sceneIn, tiedTo, withItemWords } from "@shared/story/parts";
import {
  EMPTY_SCENE,
  emptyContent,
  type StoryContent,
  type StoryPageKind,
} from "@shared/story/types";
import { useContext, useEffect, useRef, useState } from "react";
import { Button, Input, TextArea } from "../design";
import { chapterOf, useDesk } from "./desk";
import { KIND_OF_ASK, KindMark } from "./Kind";
import { whenId } from "./Lines";
import { Pic } from "./Pieces";
import { pagesOf } from "./pagesOf";
import { choicesIn, stopAsks, stopWord } from "./partWords";
import { changeOutline, changePage, SavesContext } from "./saves";

/**
 * A new piece of the story, asked one question at a time with its page
 * filling in beside them (docs/story.md, "Questions"). The page is saved
 * from its first answer on, so leaving half way keeps what was said.
 */

export type AskType = "person" | "place" | "event" | "lore" | "line" | "item";
export type AskStart = {
  type: AskType;
  /** The stop on the story line it goes to, by its place in the line; `quest` is outside it. */
  stop?: number | "quest";
  who?: string[];
  where?: string;
  /** The page that gets what is made here as its person or its place. */
  joins?: string;
};

/** A question's words, some with the name of who or where it is about. */
type Words = (values: { name: string }) => string;
type Key = "name" | "body" | "want" | "block" | "rule" | "leadsTo" | "words" | "when";
type Step =
  | {
      key: Key;
      ask: Words;
      hint: Words;
      label: () => string;
      examples: () => string;
      short?: true;
    }
  | { pick: "who" | "where" | "stop"; ask: Words; hint: Words; label: () => string };

const KINDS: Record<AskType, StoryPageKind> = {
  person: "character",
  place: "place",
  event: "scene",
  lore: "lore",
  line: "character",
  item: "item",
};
export const PEOPLE: readonly StoryPageKind[] = ["character", "group"];
export const PLACES: readonly StoryPageKind[] = ["place"];

const STEPS: Record<AskType, readonly Step[]> = {
  person: [
    {
      key: "name",
      ask: m.storyAskWho,
      hint: m.storyAskWhoHint,
      label: m.storyPageTitle,
      examples: m.storyAskWhoExamples,
      short: true,
    },
    {
      key: "body",
      ask: m.storyAskIs,
      hint: m.storyAskIsHint,
      label: m.storySheetWho,
      examples: m.storyAskIsExamples,
    },
    {
      key: "want",
      ask: m.storyAskWant,
      hint: m.storyAskWantHint,
      label: m.storySheetWants,
      examples: m.storyAskWantExamples,
    },
    {
      key: "block",
      ask: m.storyAskBlock,
      hint: m.storyAskBlockHint,
      label: m.storySheetBlock,
      examples: m.storyAskBlockExamples,
    },
  ],
  place: [
    {
      key: "name",
      ask: m.storyAskPlace,
      hint: m.storyAskPlaceHint,
      label: m.storyPageTitle,
      examples: m.storyAskPlaceExamples,
      short: true,
    },
    {
      key: "body",
      ask: m.storyAskLike,
      hint: m.storyAskLikeHint,
      label: m.storySheetLike,
      examples: m.storyAskLikeExamples,
    },
    {
      key: "rule",
      ask: m.storyAskRule,
      hint: m.storyAskRuleHint,
      label: m.storySheetRule,
      examples: m.storyAskRuleExamples,
    },
  ],
  event: [
    {
      key: "name",
      ask: m.storyAskEvent,
      hint: m.storyAskEventHint,
      label: m.storySynopsis,
      examples: m.storyAskEventExamples,
      short: true,
    },
    { pick: "who", ask: m.storyAskThere, hint: m.storyAskThereHint, label: m.storySheetThere },
    { pick: "where", ask: m.storyAskWhere, hint: m.storyAskWhereHint, label: m.storySheetWhere },
    { pick: "stop", ask: m.storyAskWhen, hint: m.storyAskWhenHint, label: m.storyLineWhen },
    {
      key: "leadsTo",
      ask: m.storyAskLeads,
      hint: m.storyAskLeadsHint,
      label: m.storyLeadsTo,
      examples: m.storyAskLeadsExamples,
    },
  ],
  lore: [
    {
      key: "name",
      ask: m.storyAskLore,
      hint: m.storyAskLoreHint,
      label: m.storyPageTitle,
      examples: m.storyAskLoreExamples,
      short: true,
    },
    {
      key: "body",
      ask: m.storyAskSays,
      hint: m.storyAskSaysHint,
      label: m.storySheetSays,
      examples: m.storyAskSaysExamples,
    },
    { pick: "where", ask: m.storyAskFound, hint: m.storyAskWhereHint, label: m.storySheetWhere },
  ],
  line: [
    {
      key: "words",
      ask: m.storySay,
      hint: m.storyAskLineHint,
      label: m.storySheetSays,
      examples: m.storyAskLineExamples,
      short: true,
    },
    { pick: "who", ask: m.storyWhoTalks, hint: m.storyAskSpeakerHint, label: m.storyWhoTalks },
    {
      key: "when",
      ask: m.storyAskSaidWhen,
      hint: m.storyAskSaidWhenHint,
      label: m.storyLineWhen,
      examples: m.storyAskSaidWhenExamples,
    },
  ],
  item: [
    {
      key: "name",
      ask: m.storyAskItem,
      hint: m.storyAskItemHint,
      label: m.storyPageTitle,
      examples: m.storyAskItemExamples,
      short: true,
    },
    {
      key: "words",
      ask: m.storyAskItemWords,
      hint: m.storyAskItemWordsHint,
      label: m.storySheetSays,
      examples: m.storyAskItemWordsExamples,
    },
    { pick: "who", ask: m.storyAskOwner, hint: m.storyAskOwnerHint, label: m.storySheetOwner },
  ],
};

export type Answers = Partial<Record<Key, string>> & {
  who: string[];
  where: string | null;
  stop: number | "quest" | null;
};

/** The page with every answer given so far put in. */
function answered(draft: StoryContent, type: AskType, answers: Answers, desk: StoryContentPages) {
  const said = (key: Key) => answers[key]?.trim();
  let next: StoryContent = {
    ...draft,
    title: said("name") || draft.title,
    body: said("body") ?? draft.body,
    want: said("want") ?? draft.want,
    block: said("block") ?? draft.block,
    rule: said("rule") ?? draft.rule,
  };
  if (type === "item") next = withItemWords(next, said("words") ?? "");
  if (type === "event")
    next = { ...next, scene: { ...(next.scene ?? EMPTY_SCENE), leadsTo: said("leadsTo") ?? "" } };
  if (type === "event" || type === "item") next = tiedTo(next, desk, PEOPLE, answers.who);
  if (type === "event" || type === "lore")
    next = tiedTo(next, desk, PLACES, answers.where ? [answers.where] : []);
  return next;
}
type StoryContentPages = Parameters<typeof tiedTo>[1];

export function Ask({
  start,
  onDone,
}: {
  start: AskStart;
  /** The page that was made, or null when nothing was said. */
  onDone: (made: { id: string; type: AskType } | null) => void;
}) {
  const desk = useDesk();
  const saves = useContext(SavesContext);
  const { book, line, parts } = desk;
  const { type } = start;
  const [answers, setAnswers] = useState<Answers>({
    who: start.who ?? [],
    where: start.where ?? null,
    stop: start.stop ?? (parts.includes("chapters") ? null : "quest"),
  });
  const steps = STEPS[type].filter((step) => {
    if (!("pick" in step)) return true;
    if (step.pick === "stop") return start.stop === undefined && parts.includes("chapters");
    // Somebody has to say a line, also in a game that keeps no people.
    return step.pick === "who"
      ? type === "line" || parts.includes("people")
      : parts.includes("places");
  });
  const [at, setAt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [fresh, setFresh] = useState("");
  const made = useRef<string | null>(null);
  /** Where a line stands on its speaker's page, once it is there. */
  const lineAt = useRef<{ pageId: string; at: number } | null>(null);
  const queue = useRef<Promise<boolean>>(Promise.resolve(true));
  const field = useRef<HTMLElement>(null);
  const step = steps[at];

  // biome-ignore lint/correctness/useExhaustiveDependencies: each question takes the cursor as it comes
  useEffect(() => {
    field.current
      ?.querySelector<HTMLElement>("[data-story-answer-field], [data-story-choose] button")
      ?.focus();
  }, [at]);
  if (!step) return null;

  const keepLine = async (now: Answers): Promise<boolean> => {
    const [speaker] = now.who;
    const text = now.words?.trim() ?? "";
    if (!speaker || text === "") return true;
    const when = now.when?.trim() ?? "";
    let id = "";
    if (when)
      await changeOutline(book.projectId, (outline) => {
        const held = outline.variables.find(
          ({ type: kind, description }) => kind === "boolean" && description.trim() === when,
        );
        id = held?.id ?? whenId(when, outline.variables);
        return held
          ? outline
          : {
              ...outline,
              variables: [
                ...outline.variables,
                { type: "boolean", id, description: when, initial: false },
              ],
            };
      });
    const said = { text, when: id ? [id] : [] };
    const held = lineAt.current;
    if (held && held.pageId !== speaker)
      await changePage(saves, book.projectId, held.pageId, (draft) => ({
        ...draft,
        lines: draft.lines.filter((_, i) => i !== held.at),
      }));
    return changePage(saves, book.projectId, speaker, (draft) => {
      const place = held?.pageId === speaker ? held.at : draft.lines.length;
      lineAt.current = { pageId: speaker, at: place };
      made.current = speaker;
      return {
        ...draft,
        lines: [...draft.lines.slice(0, place), said, ...draft.lines.slice(place + 1)],
      };
    });
  };
  const keepPage = async (now: Answers): Promise<boolean> => {
    const pages = book.pages;
    if (made.current)
      return changePage(saves, book.projectId, made.current, (draft) =>
        answered(draft, type, now, pages),
      );
    const title = now.name?.trim();
    if (!title) return true;
    const draft = answered(emptyContent(KINDS[type], title), type, now, pages);
    const answer = await window.heygm.story.savePage({ projectId: book.projectId, draft });
    if (!answer.saved) return false;
    made.current = answer.id;
    const { joins } = start;
    if (joins)
      await changePage(saves, book.projectId, joins, (other) => ({
        ...other,
        links: [...other.links, { to: answer.id, label: "" }],
      }));
    return true;
  };
  const keepStop = async (now: Answers): Promise<boolean> => {
    const id = made.current;
    if (type !== "event" || !id) return true;
    // Said nowhere, it goes to the first chapter with nothing in it.
    const open = line.findIndex(({ scenes }) => scenes.length === 0);
    const where = now.stop ?? (open === -1 ? line.length - 1 : open);
    const stop = where === "quest" ? null : line[where];
    const chapterId = stop ? await chapterOf(book.projectId, stop) : null;
    return changeOutline(book.projectId, (outline) => sceneIn(outline, id, chapterId));
  };
  const keep = (now: Answers): Promise<boolean> => {
    const save = () =>
      (type === "line" ? keepLine(now) : keepPage(now)).then((ok) => ok && keepStop(now));
    queue.current = queue.current.then(save, save).catch(() => false);
    void queue.current.then((ok) => setFailed(!ok));
    return queue.current;
  };

  const finish = async (now: Answers) => {
    if (!(await keep(now))) return;
    onDone(made.current ? { id: made.current, type } : null);
  };
  const last = at === steps.length - 1;
  const go = (now: Answers) => {
    setAnswers(now);
    if (last) return void finish(now);
    void keep(now);
    setAt(at + 1);
  };
  const addFresh = async (): Promise<Answers | null> => {
    const title = fresh.trim();
    if (title === "" || !("pick" in step) || step.pick === "stop") return null;
    const kind = step.pick === "who" ? "character" : "place";
    const answer = await window.heygm.story.savePage({
      projectId: book.projectId,
      draft: emptyContent(kind, title),
    });
    if (!answer.saved) {
      setFailed(true);
      return null;
    }
    setFresh("");
    const now: Answers =
      kind === "place"
        ? { ...answers, where: answer.id }
        : { ...answers, who: type === "line" ? [answer.id] : [...answers.who, answer.id] };
    setAnswers(now);
    return now;
  };
  const isPick = "pick" in step;
  const value = isPick ? "" : (answers[step.key] ?? "");
  // The first question makes the page, and a line needs somebody to say it.
  const needed =
    at === 0
      ? value.trim() === ""
      : type === "line" && isPick && answers.who.length + fresh.trim().length === 0;
  const next = async () => {
    if (needed) return;
    go((isPick && fresh.trim() !== "" ? await addFresh() : null) ?? answers);
  };
  const skip = () => go(isPick ? answers : { ...answers, [step.key]: "" });
  const back = () => {
    if (at > 0) setAt(at - 1);
    else onDone(null);
  };

  const name = answers.name?.trim() || m.storyThisPerson();
  // The question of an event depends on where in the story it stands.
  const stop = typeof answers.stop === "number" ? line[answers.stop] : undefined;
  const about = type === "event" && at === 0 && stop ? stopAsks(stop) : null;
  const question = about ?? step.ask({ name });
  return (
    <div data-story-ask-form="" data-story-kind={KIND_OF_ASK[type]} key={type}>
      <section ref={field} data-story-question="" key={at} aria-label={question}>
        <div
          data-story-dots=""
          role="img"
          aria-label={m.storyQuestionOf({
            number: formatNumber(at + 1),
            count: formatNumber(steps.length),
          })}
        >
          {steps.map((one, i) => (
            <i key={one.label()} data-at={i < at ? "done" : i === at ? "now" : undefined} />
          ))}
        </div>
        <div>
          <h2>
            <KindMark kind={KIND_OF_ASK[type]} />
            {question}
          </h2>
          <p data-story-lead="">{step.hint({ name })}</p>
        </div>
        {isPick ? (
          <Picks
            step={step.pick}
            one={type === "line"}
            answers={answers}
            onAnswers={setAnswers}
            fresh={fresh}
            onFresh={setFresh}
            onAdd={() => void addFresh()}
            onNext={() => void next()}
          />
        ) : (
          <>
            {step.short ? (
              <Input
                size="lg"
                data-story-answer-field=""
                aria-label={question}
                value={value}
                onChange={(event) => setAnswers({ ...answers, [step.key]: event.target.value })}
                onSend={() => void next()}
              />
            ) : (
              <TextArea
                data-story-answer-field=""
                aria-label={question}
                rows={3}
                value={value}
                onChange={(event) => setAnswers({ ...answers, [step.key]: event.target.value })}
                onSend={() => void next()}
              />
            )}
            <div data-story-row="wrap">
              <span data-story-hint="">{m.storyForExample()}</span>
              {choicesIn(step.examples()).map((example) => (
                <Button
                  key={example}
                  size="sm"
                  variant="secondary"
                  data-story-example=""
                  data-story-kind={KIND_OF_ASK[type]}
                  onClick={() => {
                    setAnswers({ ...answers, [step.key]: example });
                    field.current?.querySelector<HTMLElement>("[data-story-answer-field]")?.focus();
                  }}
                >
                  {example}
                </Button>
              ))}
            </div>
          </>
        )}
        {failed ? <p role="alert">{m.storySaveFailed()}</p> : null}
        <div data-story-row="wrap">
          <Button variant="primary" size="lg" disabled={needed} onClick={() => void next()}>
            {last ? m.storyDone() : m.storyNext()}
          </Button>
          {at > 0 && !(type === "line" && isPick) ? (
            <Button variant="secondary" size="lg" onClick={skip}>
              {m.storySkip()}
            </Button>
          ) : null}
          <Button variant="ghost" size="lg" onClick={back}>
            {at > 0 ? m.storyBackPlain() : m.storyCancel()}
          </Button>
        </div>
        {at > 0 && !last && !needed ? (
          <div>
            <Button variant="ghost" data-story-enough="" onClick={() => void finish(answers)}>
              {m.storyEnough()}
            </Button>
          </div>
        ) : null}
      </section>
      <Sheet type={type} steps={steps} answers={answers} />
    </div>
  );
}

/** The page as it fills in, beside the questions. */
function Sheet({
  type,
  steps,
  answers,
}: {
  type: AskType;
  steps: readonly Step[];
  answers: Answers;
}) {
  const { book, line } = useDesk();
  const held = (ids: readonly string[]) => book.pages.filter(({ id }) => ids.includes(id));
  const where = answers.where ? held([answers.where]) : [];
  const who = held(answers.who);
  const words = (step: Step): string => {
    if (!("pick" in step)) return answers[step.key]?.trim() ?? "";
    if (step.pick === "who") return who.map(({ draft }) => draft.title).join(", ");
    if (step.pick === "where") return where.map(({ draft }) => draft.title).join(", ");
    if (answers.stop === "quest") return m.storyAnyTimeQuest();
    const stop = answers.stop === null ? undefined : line[answers.stop];
    return stop ? stopWord(stop) : "";
  };
  return (
    <aside data-story-sheet="" aria-label={m.storySheet()}>
      <Pic
        pages={type === "line" ? who : type === "event" ? [...where, ...who] : where}
        name={(type === "line" ? who[0]?.draft.title : answers.name) ?? ""}
      />
      <dl>
        {steps.map((step) => {
          const said = words(step);
          return (
            <div key={step.label()} data-filled={said !== "" || undefined}>
              <dt>{step.label()}</dt>
              <dd>{said || <i data-story-blank="" />}</dd>
            </div>
          );
        })}
      </dl>
    </aside>
  );
}

/** People, places or stops to press, and a field for somebody new. */
function Picks({
  step,
  one,
  answers,
  onAnswers,
  fresh,
  onFresh,
  onAdd,
  onNext,
}: {
  step: "who" | "where" | "stop";
  /** Only one can be picked. */
  one: boolean;
  answers: Answers;
  onAnswers: (answers: Answers) => void;
  fresh: string;
  onFresh: (name: string) => void;
  onAdd: () => void;
  onNext: () => void;
}) {
  const desk = useDesk();
  const { line, parts } = desk;
  if (step === "stop")
    return (
      <div data-story-choose="">
        {line.map((stop, i) => (
          <button
            key={stop.chapter?.id ?? "end"}
            type="button"
            aria-pressed={answers.stop === i}
            onClick={() => onAnswers({ ...answers, stop: i })}
          >
            <span>
              {stopWord(stop)}
              <small>{stop.chapter?.title || stopAsks(stop)}</small>
            </span>
          </button>
        ))}
        {parts.includes("quests") ? (
          <button
            type="button"
            aria-pressed={answers.stop === "quest"}
            onClick={() => onAnswers({ ...answers, stop: "quest" })}
          >
            <span>
              {m.storyPartQuest()}
              <small>{m.storyAnyTimeQuest()}</small>
            </span>
          </button>
        ) : null}
      </div>
    );
  const label = step === "who" ? m.storySomebodyNew() : m.storyPlaceNew();
  const pages =
    step === "who"
      ? desk.book.pages.filter(({ draft }) => PEOPLE.includes(draft.kind))
      : pagesOf(desk, "places");
  const on = (id: string) => (step === "who" ? answers.who.includes(id) : answers.where === id);
  const press = (id: string) => {
    if (step === "where") return onAnswers({ ...answers, where: on(id) ? null : id });
    const rest = one ? [] : answers.who.filter((held) => held !== id);
    onAnswers({
      ...answers,
      who: on(id) ? answers.who.filter((held) => held !== id) : [...rest, id],
    });
  };
  return (
    <>
      {pages.length > 0 ? (
        <div data-story-choose="">
          {pages.map((page) => (
            <button
              key={page.id}
              type="button"
              aria-pressed={on(page.id)}
              onClick={() => press(page.id)}
            >
              <Pic pages={[page]} />
              {page.draft.title}
            </button>
          ))}
        </div>
      ) : null}
      <div data-story-row="">
        <Input
          data-story-answer-field={pages.length === 0 ? "" : undefined}
          data-story-fresh=""
          aria-label={label}
          placeholder={label}
          value={fresh}
          onChange={(event) => onFresh(event.target.value)}
          onSend={() => (fresh.trim() === "" ? onNext() : onAdd())}
        />
        <Button variant="secondary" disabled={fresh.trim() === ""} onClick={onAdd}>
          {m.storyAdd()}
        </Button>
      </div>
    </>
  );
}
