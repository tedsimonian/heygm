import * as m from "@shared/i18n/messages.generated";
import type { StoryBook, StoryChoice, StoryScene } from "@shared/story/types";
import { Button, Input } from "../design";
import { Field, GlyphButton, LinesField } from "./fields";
import { landInNew } from "./landInNew";
import { NamedTextArea } from "./StoryNames";

type SceneEdit = {
  book: StoryBook;
  pageId: string;
  scene: StoryScene;
  onScene: (scene: StoryScene) => void;
};

/** What only a scene has: what happens, step by step, when it plays, what it changes and the player's choices. */
export function SceneFields({ book, pageId, scene, onScene }: SceneEdit) {
  const set = (part: Partial<StoryScene>) => onScene({ ...scene, ...part });
  const remembers = remembersAny(book, scene);
  return (
    <>
      <Field title={m.storySynopsis()}>
        {(ids) => (
          <NamedTextArea
            {...ids}
            rows={3}
            value={scene.synopsis}
            onWords={(synopsis) => set({ synopsis })}
          />
        )}
      </Field>
      <Field title={m.storyBeats()} hint={m.storyBeatsHint()}>
        {(ids) => <LinesField {...ids} lines={scene.beats} onLines={(beats) => set({ beats })} />}
      </Field>
      {remembers ? (
        <>
          <Field title={m.storyWhen()} hint={m.storyWhenHint()}>
            {(ids) => (
              <Input
                {...ids}
                mono
                value={scene.condition}
                onChange={(event) => set({ condition: event.target.value })}
              />
            )}
          </Field>
          <Field title={m.storyEffects()} hint={m.storyEffectsHint()}>
            {(ids) => (
              <LinesField
                {...ids}
                mono
                lines={scene.effects}
                onLines={(effects) => set({ effects })}
              />
            )}
          </Field>
        </>
      ) : null}
      <Field title={m.storyLeadsTo()}>
        {(ids) => (
          <NamedTextArea
            {...ids}
            rows={2}
            value={scene.leadsTo}
            onWords={(leadsTo) => set({ leadsTo })}
          />
        )}
      </Field>
      <SceneChoices book={book} pageId={pageId} scene={scene} onScene={onScene} />
    </>
  );
}

export const newChoice: StoryChoice = {
  label: "",
  to: "",
  condition: "",
  effects: [],
  noticed: "",
};

/** Conditions and changes name what the game remembers, so they wait until it remembers something. */
const remembersAny = (book: StoryBook, scene: StoryScene): boolean =>
  book.outline.variables.length > 0 || scene.condition !== "" || scene.effects.length > 0;

/** What players can choose, and where each choice goes. */
export function SceneChoices({ book, pageId, scene, onScene }: SceneEdit) {
  const set = (part: Partial<StoryScene>) => onScene({ ...scene, ...part });
  const { choices } = scene;
  const change = (at: number, part: Partial<StoryChoice>) =>
    set({ choices: choices.map((choice, i) => (i === at ? { ...choice, ...part } : choice)) });
  const scenes = book.pages.filter((page) => page.draft.kind === "scene" && page.id !== pageId);
  const remembers = remembersAny(book, scene);
  return (
    <Field title={m.storyChoices()}>
      {() => (
        <>
          {choices.map((choice, at) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a choice is its place in the list; its words change as they are typed
            <div key={at} data-story-choice="">
              <div data-story-row="">
                <Input
                  aria-label={m.storyChoiceLabel()}
                  placeholder={m.storyChoiceLabel()}
                  value={choice.label}
                  onChange={(event) => change(at, { label: event.target.value })}
                />
                <select
                  data-story-select=""
                  aria-label={m.storyChoiceTo()}
                  value={choice.to}
                  onChange={(event) => change(at, { to: event.target.value })}
                >
                  <option value="">{m.storyChoiceTo()}</option>
                  {scenes.map((page) => (
                    <option key={page.id} value={page.id}>
                      {page.draft.title}
                    </option>
                  ))}
                </select>
                <GlyphButton
                  glyph="remove"
                  label={m.storyRemoveNamed({ name: choice.label || m.storyChoices() })}
                  onClick={() => set({ choices: choices.filter((_, i) => i !== at) })}
                />
              </div>
              <Input
                aria-label={m.storyChoiceNoticed()}
                placeholder={m.storyChoiceNoticed()}
                value={choice.noticed}
                onChange={(event) => change(at, { noticed: event.target.value })}
              />
              {remembers ? (
                <div data-story-row="">
                  <Input
                    mono
                    aria-label={m.storyChoiceWhen()}
                    placeholder={m.storyChoiceWhen()}
                    value={choice.condition}
                    onChange={(event) => change(at, { condition: event.target.value })}
                  />
                  <Input
                    mono
                    aria-label={m.storyChoiceEffects()}
                    placeholder={m.storyChoiceEffects()}
                    value={choice.effects[0] ?? ""}
                    onChange={(event) =>
                      change(at, { effects: event.target.value ? [event.target.value] : [] })
                    }
                  />
                </div>
              ) : null}
            </div>
          ))}
          <div>
            <Button
              size="sm"
              variant="secondary"
              data-story-kind="happens"
              onClick={() =>
                landInNew(() =>
                  set({
                    choices: [...choices, newChoice],
                  }),
                )
              }
            >
              {m.storyAddChoice()}
            </Button>
          </div>
        </>
      )}
    </Field>
  );
}
