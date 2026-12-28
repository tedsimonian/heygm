import * as m from "@shared/i18n/messages.generated";
import {
  pageText,
  type StoryBook,
  type StoryContent,
  type StoryPage,
  type StoryScene,
  storyPageState,
} from "@shared/story/types";
import { type ReactNode, type Ref, useImperativeHandle, useState } from "react";
import { Button, Input } from "../design";
import { Field, GlyphButton, LinesField, PickSelect } from "./fields";
import { focusPageActs } from "./PageHelp";
import { PageWords } from "./PageWords";
import { SceneFields } from "./SceneFields";
import { NamedTextArea, PageButton } from "./StoryNames";
import { PageState } from "./storyParts";
import { kindWord } from "./storyWords";
import { useAutosave } from "./useAutosave";

/** What the parts beside the editor ask of it: what is typed, saved first. */
export type PageEditorHandle = { flush: () => Promise<number | null> };

/** One page: its words to read, its fields to write, and the click that approves it. */
export function PageEditor({
  book,
  page,
  asked,
  handle,
  onOpen,
  suggestions,
  problems,
  help,
  more,
}: {
  book: StoryBook;
  page: StoryPage;
  /** A suggestion waits for an answer. */
  asked: boolean;
  handle: Ref<PageEditorHandle>;
  onOpen: (pageId: string) => void;
  suggestions: ReactNode;
  problems: ReactNode;
  /** Shown on request, one at a time. */
  help: ReactNode;
  more: ReactNode;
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
  const bare = pageText(value) === "";
  // A page with nothing to read opens ready to be written.
  const [editing, setEditing] = useState(bare);
  const [dug, setDug] = useState<"help" | "more" | null>(null);
  const set = (part: Partial<StoryContent>) => change({ ...value, ...part });
  const now = { ...page, draft: value };
  const state = storyPageState(now);
  const isNote = value.kind === "note";
  // A name alone gives helpers nothing to follow, so there is nothing to approve yet.
  const empty = !isNote && state !== "approved" && bare;

  const approve = async () => {
    setApproving(true);
    try {
      const revision = await flush();
      if (revision === null) return;
      await window.heygm.story.approve({ pageId: page.id, revision });
      focusPageActs();
    } finally {
      setApproving(false);
    }
  };
  const dig = (what: "help" | "more") => setDug(dug === what ? null : what);

  return (
    <article data-story-page={page.id}>
      <header data-story-page-head="">
        {editing ? (
          <Input
            size="lg"
            aria-label={m.storyPageTitle()}
            data-story-title=""
            value={value.title}
            onChange={(event) => set({ title: event.target.value })}
          />
        ) : (
          <h2 data-story-name-shown="">{value.title}</h2>
        )}
        <PageState page={now} asked={asked} />
      </header>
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
      {editing ? (
        <div key={epoch} data-story-fields="">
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
              <NamedTextArea
                {...ids}
                data-story-body=""
                rows={value.kind === "scene" ? 14 : 7}
                value={value.body}
                onWords={(body) => set({ body })}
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
          {isNote ? null : <Links book={book} pageId={page.id} value={value} set={set} />}
        </div>
      ) : (
        <PageWords book={book} page={now} onOpen={onOpen} />
      )}
      {suggestions}
      {problems}
      <footer data-story-acts="">
        <div data-story-row="wrap">
          {isNote || state === "approved" ? null : (
            <Button
              variant="primary"
              data-story-approve=""
              disabled={empty}
              pending={approving}
              onClick={() => void approve()}
            >
              {value.kind === "scene" ? m.storyApproveScene() : m.storyApprovePage()}
            </Button>
          )}
          <Button
            variant="secondary"
            data-story-edit=""
            onClick={() => {
              if (editing) void flush();
              setEditing(!editing);
            }}
          >
            {editing ? m.storyEditDone() : m.storyEditWords()}
          </Button>
          {isNote ? null : (
            <Button variant="ghost" aria-expanded={dug === "help"} onClick={() => dig("help")}>
              {m.storyWriteHelp()}
            </Button>
          )}
          <Button variant="ghost" aria-expanded={dug === "more"} onClick={() => dig("more")}>
            {m.storyMore()}
          </Button>
        </div>
        <p role="status" data-story-state-line="">
          {isNote
            ? m.storyNote()
            : state === "approved"
              ? m.storyApproved()
              : state === "changed"
                ? m.storyChanged()
                : m.storyDraft()}
          {empty ? ` ${m.storyCardEmpty()}` : ""}
        </p>
      </footer>
      {dug === "help" ? help : dug === "more" ? more : null}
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
}: Part & { book: StoryBook; pageId: string }) {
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
                  <PageButton id={link.to} title={name} />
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
