import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { StoryProblem } from "@shared/story/checks";
import {
  type StoryBook,
  type StoryChapter,
  type StoryOutline,
  type StoryVariable,
  storyOutlineSchema,
} from "@shared/story/types";
import { Button, Input } from "../design";
import { Field, GlyphButton, PickSelect } from "./fields";
import { problemWords } from "./storyWords";
import { useAutosave } from "./useAutosave";

function swapped<T>(list: readonly T[], at: number, by: 1 | -1): T[] {
  const next = [...list];
  const [moved] = next.splice(at, 1);
  if (moved !== undefined) next.splice(at + by, 0, moved);
  return next;
}

/** A name a condition can use: letters, digits and underscores, never starting with a digit. */
const asName = (typed: string) =>
  typed
    .replace(/[^A-Za-z0-9_]+/g, "_")
    .replace(/^[0-9]+/, "")
    .slice(0, 60);

/** The book's own shape: its chapters and their scenes in order, and what the game remembers. */
export function OutlineEditor({
  book,
  problems,
}: {
  book: StoryBook;
  problems: readonly StoryProblem[];
}) {
  const { projectId, pages } = book;
  const { value, epoch, trouble, change, adopt, keepMine } = useAutosave(
    { value: book.outline, revision: book.revision },
    async (outline: StoryOutline, revision) => {
      // A row still being named waits here with its words until it has a name.
      const variables = outline.variables.filter(({ id }) => id !== "");
      const parsed = storyOutlineSchema.safeParse({ ...outline, variables });
      if (!parsed.success) throw parsed.error;
      const answer = await window.heygm.story.saveOutline({
        projectId,
        outline: parsed.data,
        revision,
      });
      return answer.saved ? { saved: true, revision: answer.revision } : { saved: false };
    },
  );
  const { chapters, variables } = value;
  const titles = new Map(
    pages.filter((page) => page.draft.scene).map((page) => [page.id, page.draft.title]),
  );
  const placed = new Set(chapters.flatMap((chapter) => chapter.scenes));
  const loose = [...titles].filter(([id]) => !placed.has(id));
  const setChapter = (at: number, part: Partial<StoryChapter>) =>
    change({
      ...value,
      chapters: chapters.map((held, i) => (i === at ? { ...held, ...part } : held)),
    });
  const setVariable = (at: number, next: StoryVariable) =>
    change({ ...value, variables: variables.map((held, i) => (i === at ? next : held)) });

  return (
    <article data-story-outline="">
      {trouble === "failed" ? <p role="alert">{m.storySaveFailed()}</p> : null}
      {trouble === "moved" ? (
        <div role="alert" data-story-row="">
          <span>{m.storyMoved()}</span>
          <Button size="sm" variant="secondary" onClick={() => void keepMine()}>
            {m.storyMovedKeep()}
          </Button>
          <Button size="sm" variant="ghost" onClick={adopt}>
            {m.storyMovedTake()}
          </Button>
        </div>
      ) : null}
      <div key={epoch} data-story-fields="">
        <Field title={m.storyChapters()} hint={m.storyChaptersHint()}>
          {() => (
            <>
              {chapters.map((chapter, at) => {
                const scenes = chapter.scenes.filter((id) => titles.has(id));
                const name =
                  chapter.title || m.storyChapterNumber({ number: formatNumber(at + 1) });
                return (
                  <section key={chapter.id} data-story-choice="" aria-label={name}>
                    <div data-story-row="">
                      <Input
                        aria-label={m.storyChapterTitle()}
                        placeholder={m.storyChapterTitle()}
                        value={chapter.title}
                        onChange={(event) => setChapter(at, { title: event.target.value })}
                      />
                      <Moves
                        name={name}
                        at={at}
                        of={chapters.length}
                        onMove={(by) => change({ ...value, chapters: swapped(chapters, at, by) })}
                        onRemove={() =>
                          change({ ...value, chapters: chapters.filter((_, i) => i !== at) })
                        }
                      />
                    </div>
                    {scenes.map((id, sceneAt) => (
                      <div key={id} data-story-row="" data-story-scene-row="">
                        <span data-story-linked="">{titles.get(id)}</span>
                        <Moves
                          name={titles.get(id) ?? ""}
                          at={sceneAt}
                          of={scenes.length}
                          onMove={(by) => setChapter(at, { scenes: swapped(scenes, sceneAt, by) })}
                          onRemove={() =>
                            setChapter(at, { scenes: scenes.filter((held) => held !== id) })
                          }
                        />
                      </div>
                    ))}
                    <div>
                      <PickSelect
                        label={m.storyAddScene()}
                        choices={loose.map(([id, label]) => ({ value: id, label }))}
                        onPick={(id) => setChapter(at, { scenes: [...scenes, id] })}
                      />
                    </div>
                  </section>
                );
              })}
              <div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    change({
                      ...value,
                      chapters: [
                        ...chapters,
                        { id: `chapter-${crypto.randomUUID()}`, title: "", scenes: [] },
                      ],
                    })
                  }
                >
                  {m.storyAddChapter()}
                </Button>
              </div>
            </>
          )}
        </Field>
        <Field title={m.storyVariables()} hint={m.storyVariablesHint()}>
          {() => (
            <>
              {variables.map((variable, at) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: its name is what is being typed
                <div key={at} data-story-choice="">
                  <VariableRow
                    variable={variable}
                    onChange={(next) => setVariable(at, next)}
                    onRemove={() =>
                      change({ ...value, variables: variables.filter((_, i) => i !== at) })
                    }
                  />
                </div>
              ))}
              <div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    change({
                      ...value,
                      variables: [
                        ...variables,
                        { type: "number", id: "", description: "", initial: 0 },
                      ],
                    })
                  }
                >
                  {m.storyAddVariable()}
                </Button>
              </div>
            </>
          )}
        </Field>
      </div>
      {problems.length ? (
        <section data-story-problems="">
          <h3>{m.storyProblems()}</h3>
          <ul>
            {problems.map((problem) => {
              const words = problemWords(problem);
              return <li key={words}>{words}</li>;
            })}
          </ul>
        </section>
      ) : null}
    </article>
  );
}

function Moves({
  name,
  at,
  of,
  onMove,
  onRemove,
}: {
  name: string;
  at: number;
  of: number;
  onMove: (by: 1 | -1) => void;
  onRemove: () => void;
}) {
  return (
    <>
      <GlyphButton
        glyph="up"
        label={m.storyMoveUp({ name })}
        disabled={at === 0}
        onClick={() => onMove(-1)}
      />
      <GlyphButton
        glyph="down"
        label={m.storyMoveDown({ name })}
        disabled={at === of - 1}
        onClick={() => onMove(1)}
      />
      <GlyphButton glyph="remove" label={m.storyRemoveNamed({ name })} onClick={onRemove} />
    </>
  );
}

function VariableRow({
  variable,
  onChange,
  onRemove,
}: {
  variable: StoryVariable;
  onChange: (variable: StoryVariable) => void;
  onRemove: () => void;
}) {
  const { id, description } = variable;
  const as = (type: string): StoryVariable => {
    if (type === "boolean") return { type, id, description, initial: false };
    // i18n-exempt: two starting names a condition can use, for the person to type over
    if (type === "enum")
      return { type, id, description, values: ["calm", "tense"], initial: "calm" };
    return { type: "number", id, description, initial: 0 };
  };
  return (
    <>
      <div data-story-row="">
        <Input
          mono
          aria-label={m.storyVariableName()}
          placeholder={m.storyVariableName()}
          value={id}
          onChange={(event) => onChange({ ...variable, id: asName(event.target.value) })}
        />
        <select
          data-story-select=""
          aria-label={m.storyVariables()}
          value={variable.type}
          onChange={(event) => onChange(as(event.target.value))}
        >
          <option value="number">{m.storyVariableKindNumber()}</option>
          <option value="boolean">{m.storyVariableKindBoolean()}</option>
          <option value="enum">{m.storyVariableKindEnum()}</option>
        </select>
        <GlyphButton
          glyph="remove"
          label={m.storyRemoveNamed({ name: id || m.storyVariableName() })}
          onClick={onRemove}
        />
      </div>
      <div data-story-row="">
        <span data-story-hint="">{m.storyVariableStart()}</span>
        {variable.type === "number" ? (
          <Input
            mono
            type="number"
            aria-label={m.storyVariableStart()}
            value={String(variable.initial)}
            onChange={(event) =>
              onChange({ ...variable, initial: Number(event.target.value) || 0 })
            }
          />
        ) : (
          <select
            data-story-select=""
            aria-label={m.storyVariableStart()}
            value={String(variable.initial)}
            onChange={(event) =>
              onChange(
                variable.type === "boolean"
                  ? { ...variable, initial: event.target.value === "true" }
                  : { ...variable, initial: event.target.value },
              )
            }
          >
            {(variable.type === "boolean" ? ["true", "false"] : variable.values).map((choice) => (
              <option key={choice} value={choice}>
                {variable.type === "enum" ? choice : choice === "true" ? m.storyYes() : m.storyNo()}
              </option>
            ))}
          </select>
        )}
        <Input
          aria-label={m.storyVariableAbout()}
          placeholder={m.storyVariableAbout()}
          value={description}
          onChange={(event) => onChange({ ...variable, description: event.target.value })}
        />
      </div>
      {variable.type === "enum" ? (
        <Input
          mono
          aria-label={m.storyVariableValues()}
          placeholder={m.storyVariableValues()}
          defaultValue={variable.values.join(", ")}
          onChange={(event) => {
            const values = [
              ...new Set(event.target.value.split(",").map((word) => asName(word.trim()))),
            ].filter((word) => word !== "");
            const [first] = values;
            if (first === undefined) return;
            const initial = values.includes(variable.initial) ? variable.initial : first;
            onChange({ ...variable, values, initial });
          }}
        />
      ) : null}
    </>
  );
}
