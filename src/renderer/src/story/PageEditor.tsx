import * as m from "@shared/i18n/messages.generated";
import {
  type StoryBook,
  type StoryContent,
  type StoryPage,
  type StoryScene,
  storyPageState,
} from "@shared/story/types";
import { type ReactNode, type Ref, useImperativeHandle, useState } from "react";
import { Badge, Button, Input, TextArea } from "../design";
import { Field, GlyphButton, LinesField, PickSelect } from "./fields";
import { SceneFields } from "./SceneFields";
import { kindWord, stateWord } from "./storyWords";
import { useAutosave } from "./useAutosave";

/** What the parts beside the editor ask of it: what is typed, saved first. */
export type PageEditorHandle = { flush: () => Promise<number | null> };

/** One page: what it says, saved as it is typed, and the click that approves it. */
export function PageEditor({
  book,
  page,
  onRemove,
  onOpen,
  handle,
  children,
}: {
  book: StoryBook;
  page: StoryPage;
  onRemove: () => void;
  onOpen: (pageId: string) => void;
  handle: Ref<PageEditorHandle>;
  children: ReactNode;
}) {
  const { projectId } = book;
  const { value, epoch, trouble, change, flush, adopt, keepMine } = useAutosave(
    { value: page.draft, revision: page.revision },
    async (draft: StoryContent, revision) => {
      // A name being typed over is empty for a moment; the page keeps one.
      const title = draft.title.trim() || m.storyUntitled({ kind: kindWord(draft.kind) });
      const answer = await window.heygm.story.savePage({
        projectId,
        page: { id: page.id, revision },
        draft: { ...draft, title },
      });
      return answer.saved ? { saved: true, revision: answer.revision } : { saved: false };
    },
  );
  useImperativeHandle(handle, () => ({ flush }), [flush]);
  const [approving, setApproving] = useState(false);
  const set = (part: Partial<StoryContent>) => change({ ...value, ...part });
  const state = storyPageState({ ...page, draft: value });
  const isNote = value.kind === "note";

  const approve = async () => {
    setApproving(true);
    try {
      const revision = await flush();
      if (revision !== null) await window.heygm.story.approve({ pageId: page.id, revision });
    } finally {
      setApproving(false);
    }
  };

  return (
    <article data-story-page={page.id}>
      <header data-story-page-head="">
        <Badge tone={isNote ? "outline" : state === "approved" ? "ok" : "warn"}>
          {isNote ? kindWord("note") : `${kindWord(value.kind)} · ${stateWord(state)}`}
        </Badge>
        <span data-story-spacer="" />
        <Button variant="ghost" size="sm" onClick={() => void flush().then(onRemove)}>
          {m.storyRemove()}
        </Button>
        {isNote ? null : (
          <Button
            variant="primary"
            size="sm"
            data-story-approve=""
            disabled={state === "approved"}
            pending={approving}
            onClick={() => void approve()}
          >
            {m.storyApprove()}
          </Button>
        )}
      </header>
      <p data-story-state-line="">
        {isNote
          ? m.storyNote()
          : state === "approved"
            ? m.storyApproved()
            : state === "changed"
              ? m.storyChanged()
              : m.storyDraft()}
      </p>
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
        <Input
          size="lg"
          aria-label={m.storyPageTitle()}
          data-story-title=""
          value={value.title}
          onChange={(event) => set({ title: event.target.value })}
        />
        {isNote || value.kind === "scene" || value.kind === "rules" ? null : (
          <Field title={m.storyAliases()} hint={m.storyAliasesHint()}>
            {(ids) => (
              <Input
                {...ids}
                defaultValue={value.aliases.join(", ")}
                onChange={(event) =>
                  set({
                    aliases: event.target.value
                      .split(",")
                      .map((name) => name.trim())
                      .filter((name) => name !== ""),
                  })
                }
              />
            )}
          </Field>
        )}
        {value.kind === "secret" ? (
          <Field title={m.storyRevealedIn()}>
            {(ids) => (
              <select
                {...ids}
                data-story-select=""
                value={value.revealedIn}
                onChange={(event) => set({ revealedIn: event.target.value })}
              >
                <option value="">{m.storyRevealedNever()}</option>
                {book.pages
                  .filter((other) => other.draft.kind === "scene")
                  .map((scene) => (
                    <option key={scene.id} value={scene.id}>
                      {scene.draft.title}
                    </option>
                  ))}
              </select>
            )}
          </Field>
        ) : null}
        {value.scene ? (
          <SceneFields
            book={book}
            pageId={page.id}
            scene={value.scene}
            onScene={(scene: StoryScene) => set({ scene })}
          />
        ) : null}
        <Field
          title={value.kind === "scene" ? m.storyScript() : m.storyBody()}
          {...(value.kind === "scene" ? { hint: m.storyScriptHint() } : {})}
        >
          {(ids) => (
            <TextArea
              {...ids}
              data-story-body=""
              rows={value.kind === "scene" ? 14 : 7}
              value={value.body}
              onChange={(event) => set({ body: event.target.value })}
            />
          )}
        </Field>
        {isNote ? null : <Facts value={value} set={set} />}
        {value.kind === "place" ? (
          <Field title={m.storyClues()} hint={m.storyCluesHint()}>
            {(ids) => (
              <LinesField {...ids} lines={value.clues} onLines={(clues) => set({ clues })} />
            )}
          </Field>
        ) : null}
        {isNote ? null : (
          <Links book={book} pageId={page.id} value={value} set={set} onOpen={onOpen} />
        )}
      </div>
      {children}
    </article>
  );
}

type Part = { value: StoryContent; set: (part: Partial<StoryContent>) => void };

function Facts({ value: { facts }, set }: Part) {
  const change = (at: number, part: Partial<(typeof facts)[number]>) =>
    set({ facts: facts.map((fact, i) => (i === at ? { ...fact, ...part } : fact)) });
  return (
    <Field title={m.storyFacts()} hint={m.storyFactsHint()}>
      {() => (
        <>
          {facts.map((fact, at) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: a fact is its place in the list; its words change as they are typed
            <div key={at} data-story-row="">
              <Input
                aria-label={m.storyFactText()}
                placeholder={m.storyFactText()}
                value={fact.text}
                onChange={(event) => change(at, { text: event.target.value })}
              />
              <select
                data-story-select=""
                aria-label={m.storyFacts()}
                value={fact.truth}
                onChange={(event) =>
                  change(at, { truth: event.target.value === "believed" ? "believed" : "true" })
                }
              >
                <option value="true">{m.storyTrue()}</option>
                <option value="believed">{m.storyBelieved()}</option>
              </select>
              <GlyphButton
                glyph="remove"
                label={m.storyRemoveNamed({ name: fact.text || m.storyFacts() })}
                onClick={() => set({ facts: facts.filter((_, i) => i !== at) })}
              />
            </div>
          ))}
          <div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => set({ facts: [...facts, { text: "", truth: "true" }] })}
            >
              {m.storyAddFact()}
            </Button>
          </div>
        </>
      )}
    </Field>
  );
}

function Links({
  book,
  pageId,
  value: { links },
  set,
  onOpen,
}: Part & { book: StoryBook; pageId: string; onOpen: (pageId: string) => void }) {
  const titles = new Map(book.pages.map((page) => [page.id, page.draft.title]));
  const free = book.pages.filter(
    (page) =>
      page.id !== pageId &&
      page.draft.kind !== "note" &&
      !links.some((link) => link.to === page.id),
  );
  return (
    <Field title={m.storyConnections()}>
      {() => (
        <>
          {links.map((link) => {
            const held = titles.get(link.to);
            const name = held ?? m.storyProblemLinkGone();
            return (
              <div key={link.to} data-story-row="">
                <Input
                  aria-label={m.storyConnectHow()}
                  placeholder={m.storyConnectHow()}
                  value={link.label}
                  onChange={(event) =>
                    set({
                      links: links.map((held) =>
                        held.to === link.to ? { ...held, label: event.target.value } : held,
                      ),
                    })
                  }
                />
                {held === undefined ? (
                  <span data-story-hint="">{name}</span>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => onOpen(link.to)}>
                    {name}
                  </Button>
                )}
                <GlyphButton
                  glyph="remove"
                  label={m.storyRemoveNamed({ name })}
                  onClick={() => set({ links: links.filter((held) => held.to !== link.to) })}
                />
              </div>
            );
          })}
          <div>
            <PickSelect
              label={m.storyConnect()}
              choices={free.map(({ id, draft }) => ({ value: id, label: draft.title }))}
              onPick={(to) => set({ links: [...links, { to, label: "" }] })}
            />
          </div>
        </>
      )}
    </Field>
  );
}
