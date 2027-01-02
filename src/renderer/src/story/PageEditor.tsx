import * as m from "@shared/i18n/messages.generated";
import type { StoryCard } from "@shared/story/card";
import {
  pageText,
  type StoryBook,
  type StoryPage,
  type StoryScene,
  type StoryWriterView,
  storyPageState,
} from "@shared/story/types";
import { type ReactNode, useState } from "react";
import { Button, Input } from "../design";
import { Field } from "./fields";
import { landInNew } from "./landInNew";
import { PageSide } from "./PageSide";
import { PageWords } from "./PageWords";
import { SHORT } from "./pageShort";
import { SceneFields } from "./SceneFields";
import { NamedTextArea, NamesKey } from "./StoryNames";
import { ApprovePage, SaveTrouble, usePageDraft } from "./saves";
import { PageState } from "./storyParts";

/** One page: its words to read, its fields to write, and the click that approves it. */
export function PageEditor({
  book,
  page,
  asked,
  onOpen,
  suggestions,
  problems,
  help,
  helpOpen,
  more,
  card,
  writer,
}: {
  book: StoryBook;
  page: StoryPage;
  /** A suggestion waits for an answer. */
  asked: boolean;
  onOpen: (pageId: string) => void;
  suggestions: ReactNode;
  problems: ReactNode;
  /** Shown on request, one at a time. */
  help: ReactNode;
  /** The person comes back to the help they left from. */
  helpOpen: boolean;
  more: ReactNode;
  card: StoryCard | undefined;
  writer: StoryWriterView | null;
}) {
  const { value, epoch, trouble, set, flush, adopt, keepMine } = usePageDraft(book.projectId, page);
  const main = book.outline.main === page.id;
  const bare = pageText(value) === "";
  // A page with nothing to read opens ready to be written.
  const [editing, setEditing] = useState(bare || main);
  const [dug, setDug] = useState<"help" | "more" | null>(helpOpen ? "help" : null);
  const now = { ...page, draft: value };
  const state = storyPageState(now);
  const isNote = value.kind === "note";
  // A name alone gives helpers nothing to follow, so there is nothing to approve yet.
  const empty = !isNote && state !== "approved" && bare;

  const dig = (what: "help" | "more") => setDug(dug === what ? null : what);

  return (
    <div data-story-halves="">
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
        <SaveTrouble trouble={trouble} onKeep={() => void keepMine()} onTake={adopt} />
        {editing ? (
          <div key={epoch} data-story-fields="">
            {isNote || value.kind === "scene" || value.kind === "rules" || main ? null : (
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
              title={
                value.kind === "scene" ? m.storyScript() : main ? m.storyMainTitle() : m.storyBody()
              }
              {...(value.kind === "scene" ? { hint: m.storyScriptHint() } : {})}
            >
              {(ids) => (
                <>
                  <NamedTextArea
                    {...ids}
                    data-story-body=""
                    rows={value.kind === "scene" || main ? 14 : 7}
                    value={value.body}
                    onWords={(body) => set({ body })}
                  />
                  <NamesKey />
                </>
              )}
            </Field>
            {SHORT[value.kind]?.map(({ key, label }) => (
              <Field key={key} title={label()}>
                {(ids) => (
                  <NamedTextArea
                    {...ids}
                    rows={2}
                    value={value[key]}
                    onWords={(words) => set({ [key]: words })}
                  />
                )}
              </Field>
            ))}
          </div>
        ) : (
          <PageWords book={book} page={now} onOpen={onOpen} />
        )}
        {suggestions}
        {problems}
        <footer data-story-acts="">
          <div data-story-row="wrap">
            <ApprovePage page={now} flush={flush} disabled={empty} />
            <Button
              variant="secondary"
              data-story-edit=""
              onClick={() => {
                if (editing) {
                  void flush();
                  setEditing(false);
                } else landInNew(() => setEditing(true), "[data-story-body]");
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
      {isNote ? null : (
        <PageSide
          book={book}
          page={now}
          value={value}
          set={set}
          editing={editing}
          card={card}
          writer={writer}
          main={main}
        />
      )}
    </div>
  );
}
