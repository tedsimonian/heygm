import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import {
  STORY_TASTERS,
  type StoryModelRef,
  type StoryTasted,
  type StoryWriterView,
} from "@shared/story/types";
import { useEffect, useRef, useState } from "react";
import { Button, TextArea } from "../design";
import { focusWithRing } from "../design/focus";
import { openWriterSettings } from "./openStory";
import { failureWords } from "./storyWords";
import { momentBox, useTyped } from "./typed";

const keyOf = ({ provider, id }: StoryModelRef) => JSON.stringify([provider, id]);

/** Who is ticked at first: the model that writes now, then one from each other company. */
function firstTasters({ using, models }: StoryWriterView): string[] {
  const ordered = using ? [using, ...models] : models;
  const companies = new Map<string, string>();
  for (const model of ordered)
    if (!companies.has(model.provider)) companies.set(model.provider, keyOf(model));
  const picked = [...companies.values(), ...ordered.map(keyOf)];
  return [...new Set(picked)].slice(0, Math.max(STORY_TASTERS.least, Math.min(companies.size, 3)));
}

/**
 * A blind test for the writing model (docs/story.md, "The writing model"):
 * several models write the same moment, and their names show only after the
 * person has picked a text.
 */
export function Taste({
  projectId,
  pageId,
  writer,
  onPicked,
  onDone,
}: {
  projectId: string;
  /** The page it was opened from, whose own moment it keeps. */
  pageId?: string | undefined;
  writer: StoryWriterView | null;
  onPicked: (view: StoryWriterView) => void;
  onDone: () => void;
}) {
  const [moment, setMoment] = useTyped(momentBox(pageId ?? projectId), m.storyTasteExample());
  const [ticked, setTicked] = useState<string[] | null>(null);
  const [tasted, setTasted] = useState<StoryTasted | null>(null);
  const [liked, setLiked] = useState<StoryModelRef | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null);

  // Every press here takes its own button away, so focus goes to what comes next.
  const step = liked ? "liked" : tasted ? "tasted" : "asking";
  const last = useRef(step);
  useEffect(() => {
    if (step === last.current) return;
    last.current = step;
    const next = box.current?.querySelector<HTMLElement>("[data-story-taste-next]");
    if (next) focusWithRing(next);
  }, [step]);

  if (!writer) return null;
  const { models } = writer;
  const nameOf = (model: StoryModelRef) =>
    models.find((held) => keyOf(held) === keyOf(model))?.name ?? model.id;
  const chosen = ticked ?? firstTasters(writer);
  const asked = models.filter((model) => chosen.includes(keyOf(model)));
  const full = asked.length >= STORY_TASTERS.most;

  const taste = async () => {
    if (busy || asked.length < STORY_TASTERS.least || moment.trim() === "") return;
    setBusy(true);
    setFailed(null);
    try {
      setTasted(
        await window.heygm.story.taste({
          projectId,
          moment,
          models: asked.map(({ provider, id }) => ({ provider, id })),
        }),
      );
    } catch {
      setFailed(failureWords("provider"));
    } finally {
      setBusy(false);
    }
  };
  const like = async (model: StoryModelRef) => {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    try {
      onPicked(await window.heygm.story.setWriter(model));
      setLiked(model);
    } catch {
      setFailed(m.storyWriterSaveFailed());
    } finally {
      setBusy(false);
    }
  };
  const again = () => {
    setTasted(null);
    setLiked(null);
    setFailed(null);
  };

  return (
    <section ref={box} data-story-stack="" data-story-taste={step} aria-label={m.storyTasteTitle()}>
      <div>
        <h2>{m.storyTasteTitle()}</h2>
        <p data-story-hint="">{m.storyTasteBody()}</p>
      </div>
      {tasted ? (
        <>
          {tasted.texts.length > 1 ? (
            <div data-story-taste-list="">
              {tasted.texts.map(({ model, text }, index) => {
                const mine = liked && keyOf(liked) === keyOf(model);
                const label = m.storyTasteText({ number: formatNumber(index + 1) });
                return (
                  <article
                    key={keyOf(model)}
                    data-story-taste-text={mine ? "mine" : ""}
                    aria-label={label}
                  >
                    <h3>{liked ? nameOf(model) : label}</h3>
                    <p>{text}</p>
                    {liked ? (
                      mine ? (
                        <span data-story-state="approved">
                          <i className="fm-lamp" data-tone="done" />
                          {m.storyTasteYours()}
                        </span>
                      ) : null
                    ) : (
                      <Button
                        variant="secondary"
                        aria-label={`${m.storyTasteLike()}: ${label}`}
                        disabled={busy}
                        {...(index === 0 ? { "data-story-taste-next": "" } : {})}
                        onClick={() => void like(model)}
                      >
                        {m.storyTasteLike()}
                      </Button>
                    )}
                  </article>
                );
              })}
            </div>
          ) : null}
          <div role="status" data-story-stack="">
            {liked ? <p>{m.storyTastePicked({ model: nameOf(liked) })}</p> : null}
            {tasted.missing.map(({ model, failed: why }) => (
              <p key={keyOf(model)} data-story-failed="">
                {m.storyTasteMissing({ model: nameOf(model), why: failureWords(why) })}
              </p>
            ))}
            {tasted.texts.length === 1 ? <p>{m.storyTasteOne()}</p> : null}
          </div>
          {liked ? <p data-story-hint="">{m.storyTasteOnce()}</p> : null}
          <div data-story-row="wrap">
            {liked ? (
              <Button variant="primary" data-story-taste-next="" onClick={onDone}>
                {m.storyDone()}
              </Button>
            ) : null}
            <Button
              variant="ghost"
              disabled={busy}
              {...(tasted.texts.length < 2 ? { "data-story-taste-next": "" } : {})}
              onClick={again}
            >
              {liked || tasted.texts.length < 2 ? m.storyTasteAgain() : m.storyTasteNone()}
            </Button>
          </div>
        </>
      ) : models.length < STORY_TASTERS.least ? (
        <>
          <p>{m.storyTasteFew()}</p>
          <div>
            <Button variant="secondary" onClick={openWriterSettings}>
              {m.commandSettingsOpen()}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div data-story-field="">
            <h3>{m.storyTasteMoment()}</h3>
            <TextArea
              aria-label={m.storyTasteMoment()}
              data-story-taste-next=""
              rows={3}
              value={moment}
              onFocus={(event) => {
                // The example is there to be typed over.
                if (moment === m.storyTasteExample()) event.target.select();
              }}
              onChange={(event) => setMoment(event.target.value)}
              onSend={() => void taste()}
            />
          </div>
          <fieldset data-story-tasters="">
            <legend>{m.storyTasteWho()}</legend>
            <p data-story-hint="">
              {m.storyTasteTick({
                least: formatNumber(STORY_TASTERS.least),
                most: formatNumber(STORY_TASTERS.most),
              })}
            </p>
            <div data-story-way-list="">
              {models.map((model) => {
                const key = keyOf(model);
                const on = chosen.includes(key);
                return (
                  <label key={key} data-story-way="">
                    <input
                      type="checkbox"
                      checked={on}
                      disabled={busy || (full && !on)}
                      onChange={() =>
                        setTicked(on ? chosen.filter((one) => one !== key) : [...chosen, key])
                      }
                    />
                    <span>
                      <b>{model.name}</b>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <div>
            <Button
              variant="primary"
              pending={busy}
              disabled={busy || moment.trim() === "" || asked.length < STORY_TASTERS.least}
              onClick={() => void taste()}
            >
              {m.storyTasteGo()}
            </Button>
          </div>
          <p data-story-hint="">{m.storyTasteCost()}</p>
        </>
      )}
      <div role="alert">{failed ? <p data-story-failed="">{failed}</p> : null}</div>
    </section>
  );
}
