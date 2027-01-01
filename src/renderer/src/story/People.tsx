import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import {
  inHundred,
  makeStrangers,
  type Stranger,
  strangerParts,
  tellStranger,
} from "@shared/story/cast";
import {
  EMPTY_CAST,
  emptyContent,
  STORY_LIMITS,
  type StoryBook,
  type StoryCast,
  type StoryCastRule,
  type StoryPage,
} from "@shared/story/types";
import { useState } from "react";
import { Button, Input, Switch } from "../design";
import { Field, GlyphButton, LinesField } from "./fields";
import { landInNew } from "./landInNew";
import { NamedText, PageButton } from "./StoryNames";
import { ApprovePage, SaveTrouble, usePageDraft } from "./saves";
import { startCast } from "./startCast";
import { PageState } from "./storyParts";

/** How many strangers one press makes. */
const SHOWN = 3;
/** How often a choice the person adds comes, until they move its slider. */
const OFTEN = 50;

/** People the game makes up, from the person's own parts and rules, with no AI (docs/story.md, "Made-up people"). */
export function People({ book }: { book: StoryBook }) {
  const casts = book.pages.filter(({ draft }) => draft.kind === "cast");
  const [chosen, setChosen] = useState("");
  const page = casts.find(({ id }) => id === chosen) ?? casts[0];
  const make = async (draft: StoryPage["draft"]) => {
    const answer = await window.heygm.story.savePage({ projectId: book.projectId, draft });
    if (answer.saved) setChosen(answer.id);
  };
  const empty = () => make(emptyContent("cast", m.storyCastUntitled()));
  if (!page)
    return (
      <div data-story-empty="">
        <h2>{m.storyPeopleTitle()}</h2>
        <p>{m.storyPeopleBody()}</p>
        <div data-story-row="wrap">
          <Button variant="primary" data-story-town="" onClick={() => void make(startCast())}>
            {m.storyPeopleTown()}
          </Button>
          <Button variant="ghost" onClick={() => void empty()}>
            {m.storyPeopleBlank()}
          </Button>
        </div>
      </div>
    );
  return (
    <div data-story-stack="">
      <div data-story-row="wrap">
        {casts.length > 1 ? (
          <select
            data-story-select=""
            aria-label={m.storyKindCast()}
            value={page.id}
            onChange={(event) => setChosen(event.target.value)}
          >
            {casts.map(({ id, draft }) => (
              <option key={id} value={id}>
                {draft.title}
              </option>
            ))}
          </select>
        ) : null}
        <Button size="sm" variant="ghost" onClick={() => void empty()}>
          {m.storyPeopleMore()}
        </Button>
      </div>
      <Cast key={page.id} book={book} page={page} />
    </div>
  );
}

/** One cast: who it makes, and the parts and rules it makes them from. */
export function Cast({
  book,
  page,
  onRemove,
}: {
  book: StoryBook;
  page: StoryPage;
  onRemove?: () => void;
}) {
  const { value, set, epoch, trouble, keepMine, adopt, flush } = usePageDraft(book.projectId, page);
  const cast = value.cast ?? EMPTY_CAST;
  const setCast = (part: Partial<StoryCast>) => set({ cast: { ...cast, ...part } });
  const titles = new Map(book.pages.map(({ id, draft }) => [id, draft.title]));
  // One whose page was taken out is nobody any more.
  const kept = cast.kept.filter(({ pageId }) => titles.has(pageId));
  const [strangers, setStrangers] = useState(() => makeStrangers(cast, SHOWN, kept));
  const [asked, setAsked] = useState(false);
  const [failed, setFailed] = useState(false);
  const ready = cast.parts.some(({ choices }) => choices.some(({ often }) => often > 0));
  const now = { ...page, draft: value };

  const keep = async (one: Stranger) => {
    const answer = await window.heygm.story.savePage({
      projectId: book.projectId,
      draft: {
        ...emptyContent("character", one.name || m.storyPeopleNoName()),
        body: tellStranger(cast, one),
      },
    });
    setFailed(!answer.saved);
    if (!answer.saved) return;
    setCast({ kept: [...cast.kept, { ...one, pageId: answer.id }] });
    setStrangers(strangers.filter((held) => held !== one));
    setAsked(false);
  };

  return (
    <div data-story-halves="" data-story-cast={page.id}>
      <section data-story-stack="" aria-label={value.title}>
        <div data-story-row="wrap">
          <Input
            size="lg"
            aria-label={m.storyPageTitle()}
            data-story-title=""
            value={value.title}
            style={{ flex: "1 1 220px", width: "auto" }}
            onChange={(event) => set({ title: event.target.value })}
          />
          <PageState page={now} asked={false} />
        </div>
        <SaveTrouble trouble={trouble} onKeep={() => void keepMine()} onTake={adopt} />
        <div data-story-row="wrap">
          <Button
            variant="primary"
            data-story-roll=""
            disabled={!ready}
            onClick={() => {
              setStrangers(makeStrangers(cast, SHOWN, kept));
              setAsked(true);
            }}
          >
            {m.storyPeopleMake()}
          </Button>
          <ApprovePage page={now} flush={flush} disabled={!ready} size="sm" />
          <span data-story-hint="">{m.storyPeopleFree()}</span>
        </div>
        <div role="status" data-story-stack="" data-story-strangers="">
          {ready && asked && strangers.length === 0 ? (
            <p data-story-hint="">{m.storyPeopleNobody()}</p>
          ) : null}
          {ready
            ? strangers.map((one, at) => (
                <article
                  // biome-ignore lint/suspicious/noArrayIndexKey: two strangers can be alike, and a card holds nothing of its own
                  key={at}
                  data-story-box=""
                  data-story-stranger=""
                >
                  <b>{one.name || m.storyPeopleNoName()}</b>
                  <p>
                    <NamedText text={tellStranger(cast, one)} />
                  </p>
                  <span data-story-hint="">{strangerParts(cast, one).join(", ")}</span>
                  <div>
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={m.storyPeopleKeepNamed({ name: one.name })}
                      onClick={() => void keep(one)}
                    >
                      {m.storyPeopleKeep()}
                    </Button>
                  </div>
                </article>
              ))
            : null}
        </div>
        {failed ? <p role="alert">{m.storySaveFailed()}</p> : null}
        {kept.length ? (
          <section data-story-stack="tight" aria-label={m.storyPeopleKept()}>
            <h3>{m.storyPeopleKept()}</h3>
            <p data-story-hint="">{m.storyPeopleKeptHint()}</p>
            <div data-story-row="wrap">
              {kept.map(({ pageId }) => (
                <PageButton key={pageId} id={pageId} title={titles.get(pageId) ?? ""} />
              ))}
            </div>
          </section>
        ) : null}
        <p data-story-state-line="">{m.storyPeopleGame()}</p>
        {onRemove ? (
          <div>
            <Button variant="ghost" data-story-remove="" onClick={onRemove}>
              {m.storyRemoveNamed({ name: value.title })}
            </Button>
          </div>
        ) : null}
      </section>
      <div data-story-stack="" key={epoch}>
        <Rules cast={cast} onRules={(rules) => setCast({ rules })} />
        <Parts cast={cast} onParts={(parts) => setCast({ parts })} />
        <Field title={m.storyCastNames()} hint={m.storyCastNamesHint()}>
          {(ids) => (
            <LinesField {...ids} lines={cast.names} onLines={(names) => setCast({ names })} />
          )}
        </Field>
        <Field
          title={m.storyCastTell()}
          hint={m.storyCastTellHint({ example: `{${cast.parts[0]?.name ?? m.storyCastJob()}}` })}
        >
          {(ids) => (
            <Input
              {...ids}
              value={cast.say}
              onChange={(event) => setCast({ say: event.target.value })}
            />
          )}
        </Field>
      </div>
    </div>
  );
}

function Rules({ cast, onRules }: { cast: StoryCast; onRules: (rules: StoryCastRule[]) => void }) {
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<StoryCastRule["kind"]>("with");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const words = new Map(
    cast.parts.flatMap(({ choices }) => choices.map(({ id, text }) => [id, text] as const)),
  );
  const tell = (rule: StoryCastRule) => {
    const [first, second] = [words.get(rule.a) ?? "", words.get(rule.b) ?? ""];
    if (rule.kind === "once") return m.storyRuleOnce({ first });
    return rule.kind === "with"
      ? m.storyRuleWith({ first, second })
      : m.storyRuleNever({ first, second });
  };
  // A rule about a choice that was taken out says nothing any more.
  const rules = cast.rules.filter(
    (rule) => words.has(rule.a) && (rule.kind === "once" || words.has(rule.b)),
  );
  const partOf = (choice: string) =>
    cast.parts.find(({ choices }) => choices.some(({ id }) => id === choice))?.id;
  const ready = a !== "" && (kind === "once" || (b !== "" && partOf(a) !== partOf(b)));
  const pick = (label: string, value: string, onPick: (id: string) => void, not?: string) => (
    <select
      data-story-select=""
      aria-label={label}
      value={value}
      onChange={(event) => onPick(event.target.value)}
    >
      <option value="">{label}</option>
      {cast.parts
        .filter(({ id }) => id !== not)
        .map(({ id, name, choices }) => (
          <optgroup key={id} label={name}>
            {choices.map((choice) => (
              <option key={choice.id} value={choice.id}>
                {choice.text}
              </option>
            ))}
          </optgroup>
        ))}
    </select>
  );
  const add = () => {
    onRules([
      ...rules,
      { id: crypto.randomUUID(), kind, a, b: kind === "once" ? "" : b, on: true },
    ]);
    setAdding(false);
    setA("");
    setB("");
  };
  return (
    <section data-story-stack="" data-story-rules="" aria-label={m.storyRules()}>
      <div>
        <h3>{m.storyRules()}</h3>
        <p data-story-hint="">{m.storyRulesHint()}</p>
      </div>
      {rules.map((rule) => {
        const name = tell(rule);
        return (
          <div key={rule.id} data-story-row="">
            <span data-story-linked="">{name}</span>
            <Switch
              aria-label={name}
              checked={rule.on}
              onChange={(on) =>
                onRules(rules.map((held) => (held.id === rule.id ? { ...held, on } : held)))
              }
            />
            <GlyphButton
              glyph="remove"
              label={m.storyRemoveNamed({ name })}
              onClick={() => onRules(rules.filter(({ id }) => id !== rule.id))}
            />
          </div>
        );
      })}
      {adding ? (
        <div data-story-box="">
          <select
            data-story-select=""
            aria-label={m.storyRuleKind()}
            value={kind}
            onChange={(event) => setKind(event.target.value as StoryCastRule["kind"])}
          >
            <option value="with">{m.storyRuleKindWith()}</option>
            <option value="never">{m.storyRuleKindNever()}</option>
            <option value="once">{m.storyRuleKindOnce()}</option>
          </select>
          {pick(m.storyRuleFirst(), a, (id) => {
            setA(id);
            if (partOf(id) === partOf(b)) setB("");
          })}
          {kind === "once" ? null : pick(m.storyRuleSecond(), b, setB, partOf(a))}
          <div data-story-row="wrap">
            <Button size="sm" variant="primary" disabled={!ready} onClick={add}>
              {m.storyAddIt()}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
              {m.storyCancel()}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <Button
            size="sm"
            variant="secondary"
            data-story-add-rule=""
            disabled={words.size === 0 || rules.length >= STORY_LIMITS.castRules}
            onClick={() => setAdding(true)}
          >
            {m.storyRuleAdd()}
          </Button>
        </div>
      )}
    </section>
  );
}

function Parts({
  cast: { parts },
  onParts,
}: {
  cast: StoryCast;
  onParts: (parts: StoryCast["parts"]) => void;
}) {
  type Part = StoryCast["parts"][number];
  const change = (id: string, part: Partial<Part>) =>
    onParts(parts.map((held) => (held.id === id ? { ...held, ...part } : held)));
  return (
    <section data-story-stack="" aria-label={m.storyParts()}>
      <div>
        <h3>{m.storyParts()}</h3>
        <p data-story-hint="">{m.storyPartsHint()}</p>
      </div>
      {parts.map((part) => (
        <div key={part.id} data-story-box="" data-story-cast-part={part.id}>
          <div data-story-row="">
            <Input
              aria-label={m.storyPartName()}
              placeholder={m.storyPartName()}
              value={part.name}
              onChange={(event) => change(part.id, { name: event.target.value })}
            />
            <GlyphButton
              glyph="remove"
              label={m.storyRemoveNamed({ name: part.name || m.storyPartName() })}
              onClick={() => onParts(parts.filter(({ id }) => id !== part.id))}
            />
          </div>
          {part.choices.map((choice) => {
            const set = (next: Partial<typeof choice>) =>
              change(part.id, {
                choices: part.choices.map((held) =>
                  held.id === choice.id ? { ...held, ...next } : held,
                ),
              });
            const comes = m.storyOften({
              count: formatNumber(inHundred(part.choices, choice.often)),
            });
            return (
              <div key={choice.id} data-story-odds="">
                <Input
                  aria-label={m.storyPartChoice({ part: part.name })}
                  value={choice.text}
                  onChange={(event) => set({ text: event.target.value })}
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  aria-label={m.storyOftenOf({ name: choice.text })}
                  aria-valuetext={comes}
                  value={choice.often}
                  onChange={(event) => set({ often: Number(event.target.value) })}
                />
                <output>{comes}</output>
                <GlyphButton
                  glyph="remove"
                  label={m.storyRemoveNamed({ name: choice.text })}
                  onClick={() =>
                    change(part.id, {
                      choices: part.choices.filter(({ id }) => id !== choice.id),
                    })
                  }
                />
              </div>
            );
          })}
          <AddChoice
            part={part.name}
            onAdd={(text) =>
              change(part.id, {
                choices: [...part.choices, { id: crypto.randomUUID(), text, often: OFTEN }],
              })
            }
          />
        </div>
      ))}
      <div>
        <Button
          size="sm"
          variant="secondary"
          data-story-add-part=""
          disabled={parts.length >= STORY_LIMITS.parts}
          onClick={() =>
            landInNew(() => onParts([...parts, { id: crypto.randomUUID(), name: "", choices: [] }]))
          }
        >
          {m.storyPartAdd()}
        </Button>
      </div>
    </section>
  );
}

function AddChoice({ part, onAdd }: { part: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState("");
  const add = () => {
    if (text.trim() === "") return;
    onAdd(text.trim());
    setText("");
  };
  return (
    <div data-story-row="">
      <Input
        aria-label={m.storyPartOwn({ part })}
        placeholder={m.storyPartOwnShort()}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onSend={add}
      />
      <Button
        size="sm"
        variant="ghost"
        aria-label={`${m.storyAdd()}: ${part}`}
        disabled={text.trim() === ""}
        onClick={add}
      >
        {m.storyAdd()}
      </Button>
    </div>
  );
}
