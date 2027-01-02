import * as m from "@shared/i18n/messages.generated";
import { itemWords, sceneIn, storyStage, tiedTo, withItemWords } from "@shared/story/parts";
import {
  EMPTY_SCENE,
  pageText,
  type StoryPage,
  type StoryPageKind,
  type StoryPartId,
  storyPageState,
} from "@shared/story/types";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { Button, Input } from "../design";
import { PEOPLE, PLACES } from "./Ask";
import { chapterOf, useDesk } from "./desk";
import { Field } from "./fields";
import { Pic, Stage } from "./Pieces";
import { PutInGame } from "./PutInGame";
import { SHORT } from "./pageShort";
import { pagesOf } from "./pagesOf";
import { stopWord } from "./partWords";
import { NamedTextArea } from "./StoryNames";
import {
  ApprovePage,
  changeOutline,
  SavesContext,
  SaveTrouble,
  saveAll,
  usePageDraft,
} from "./saves";
import { PageState } from "./storyParts";

const ABOUT: Partial<Record<StoryPageKind, () => string>> = {
  character: m.storySheetWho,
  place: m.storySheetLike,
  lore: m.storySheetSays,
};

/** The short form of one card, beside the plan it was opened from. Everything saves as it is typed. */
export function PagePanel({
  page,
  suggestions,
  onClose,
  onRemove,
}: {
  page: StoryPage;
  suggestions: ReactNode;
  onClose: () => void;
  onRemove: () => void;
}) {
  const desk = useDesk();
  const { book, parts } = desk;
  const { value, epoch, trouble, set, flush, adopt, keepMine } = usePageDraft(book.projectId, page);
  const now = { ...page, draft: value };
  const ties = desk.ties(now);
  const { kind, scene } = value;
  const isPiece = kind === "lore" || kind === "item";
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>("input")?.focus();
  }, []);

  /** Tab goes round inside the panel while it covers the plan. */
  const keys = (event: React.KeyboardEvent) => {
    if (event.key === "Escape" && !event.nativeEvent.isComposing) {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const stops = [
      ...(panel.current?.querySelectorAll<HTMLElement>(
        "button:not(:disabled), input, textarea, select",
      ) ?? []),
    ];
    const edge = event.shiftKey ? stops[0] : stops.at(-1);
    if (document.activeElement !== edge) return;
    event.preventDefault();
    (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
  };
  const named = ABOUT[kind] ?? m.storyBody;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a press beside the panel closes it, as Escape and Done do
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape and Done are the keyboard's ways
    <div
      data-story-veil=""
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={value.title}
        data-story-side-page={page.id}
        onKeyDown={keys}
      >
        <Pic pages={kind === "scene" ? [page, ...ties.where, ...ties.who] : [page]} />
        <div data-story-row="wrap">
          {scene || isPiece ? <Stage stage={storyStage(book, now)} /> : null}
          <PageState page={now} asked={book.suggestions.some(({ pageId }) => pageId === page.id)} />
        </div>
        <SaveTrouble trouble={trouble} onKeep={() => void keepMine()} onTake={adopt} />
        <div key={epoch} data-story-fields="">
          <Field title={scene ? m.storySynopsis() : m.storyPageTitle()}>
            {(ids) => (
              <Input
                {...ids}
                data-story-title=""
                value={value.title}
                onChange={(event) => set({ title: event.target.value })}
              />
            )}
          </Field>
          {scene || kind === "item" ? (
            <Ties
              part="people"
              kinds={PEOPLE}
              title={scene ? m.storySheetThere() : m.storySheetOwner()}
              page={now}
              onTies={(draft) => set(draft)}
            />
          ) : null}
          {scene || kind === "lore" ? (
            <Ties
              part="places"
              kinds={PLACES}
              one
              title={m.storySheetWhere()}
              page={now}
              onTies={(draft) => set(draft)}
            />
          ) : null}
          {scene && parts.includes("chapters") ? <When page={page} /> : null}
          {scene ? (
            <Field title={m.storyLeadsTo()}>
              {(ids) => (
                <NamedTextArea
                  {...ids}
                  data-story-leads=""
                  rows={2}
                  value={scene.leadsTo}
                  onWords={(leadsTo) => set({ scene: { ...(scene ?? EMPTY_SCENE), leadsTo } })}
                />
              )}
            </Field>
          ) : kind === "item" ? (
            <Field title={m.storySheetSays()}>
              {(ids) => (
                <NamedTextArea
                  {...ids}
                  data-story-body=""
                  rows={3}
                  value={itemWords(value)}
                  onWords={(text) => set(withItemWords(value, text))}
                />
              )}
            </Field>
          ) : (
            <Field title={named()}>
              {(ids) => (
                <NamedTextArea
                  {...ids}
                  data-story-body=""
                  rows={3}
                  value={value.body}
                  onWords={(body) => set({ body })}
                />
              )}
            </Field>
          )}
          {SHORT[kind]?.map(({ key, label }) => (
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
        {suggestions}
        {isPiece ? <PutInGame page={now} /> : null}
        <div data-story-row="wrap">
          {scene ? (
            <Button variant="primary" onClick={() => desk.write(page.id)}>
              {m.storyWriteIt()}
            </Button>
          ) : null}
          <ApprovePage page={now} flush={flush} size="sm" disabled={pageText(value) === ""} />
          <Button variant="secondary" data-story-edit="" onClick={onClose}>
            {m.storyDone()}
          </Button>
        </div>
        {storyPageState(now) === "approved" ? null : (
          <p data-story-hint="">{m.storyOnlyApproved()}</p>
        )}
        <div data-story-row="wrap">
          <Button variant="ghost" data-story-open-page="" onClick={() => desk.page(page.id)}>
            {m.storyOpenPage()}
          </Button>
          <span data-story-spacer="" />
          <Button variant="ghost" data-story-remove="" onClick={onRemove}>
            {m.storyRemove()}
          </Button>
        </div>
      </section>
    </div>
  );
}

/** Who or where a page is about: each one a press, joined at once. */
function Ties({
  part,
  kinds,
  one = false,
  title,
  page,
  onTies,
}: {
  part: Extract<StoryPartId, "people" | "places">;
  kinds: readonly StoryPageKind[];
  /** A piece is in one place. */
  one?: boolean;
  title: string;
  page: StoryPage;
  onTies: (draft: StoryPage["draft"]) => void;
}) {
  const desk = useDesk();
  const all = pagesOf(desk, part);
  if (all.length === 0) return null;
  const about = (draft: StoryPage["draft"]) => {
    const { who, where } = desk.ties({ ...page, draft });
    return (part === "people" ? who : where).map(({ id }) => id);
  };
  const join = (ids: readonly string[]) => tiedTo(page.draft, desk.book.pages, kinds, ids);
  const on = about(page.draft);
  // Somebody the words name stays part of the page with no connection of its own.
  const named = about(join([]));
  return (
    <Field title={title}>
      {(ids) => (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring its own look
        <div {...ids} role="group" data-story-choose="">
          {all.map((other) => {
            const { id } = other;
            const pressed = on.includes(id);
            const rest = on.filter((held) => held !== id);
            return (
              <button
                key={id}
                type="button"
                aria-pressed={pressed}
                disabled={pressed && rest.length === 0 && named.includes(id)}
                onClick={() => onTies(join(pressed ? rest : one ? [id] : [...on, id]))}
              >
                <Pic pages={[other]} />
                {other.draft.title}
              </button>
            );
          })}
        </div>
      )}
    </Field>
  );
}

/** The chapter a scene is in, or none. */
function When({ page }: { page: StoryPage }) {
  const { book, line, parts, changeBook } = useDesk();
  const saves = useContext(SavesContext);
  const [busy, setBusy] = useState(false);
  const at = line.findIndex(({ scenes }) => scenes.some(({ id }) => id === page.id));
  const move = async (next: number) => {
    setBusy(true);
    try {
      if (!(await saveAll(saves))) return;
      const stop = line[next];
      const chapterId = stop ? await chapterOf(book.projectId, stop) : null;
      await changeOutline(book.projectId, (outline) => sceneIn(outline, page.id, chapterId));
      await changeBook((outline) => outline);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Field title={m.storyLineWhen()}>
      {(ids) => (
        <select
          {...ids}
          data-story-select=""
          data-story-when-in=""
          value={at}
          disabled={busy}
          onChange={(event) => void move(Number(event.target.value))}
        >
          {line.map((stop, i) => (
            <option key={stop.chapter?.id ?? "end"} value={i}>
              {[stopWord(stop), stop.chapter?.title].filter(Boolean).join(": ")}
            </option>
          ))}
          {parts.includes("quests") || at === -1 ? (
            <option value={-1}>{m.storyAnyTimeQuest()}</option>
          ) : null}
        </select>
      )}
    </Field>
  );
}
