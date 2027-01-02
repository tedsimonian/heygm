import * as m from "@shared/i18n/messages.generated";
import {
  emptyContent,
  type StoryBook,
  type StoryFind,
  type StoryPage,
  type StoryPageKind,
} from "@shared/story/types";
import { useContext, useState } from "react";
import { Button, Input } from "../design";
import { FoundPieces } from "./Keep";
import { changePicked, PagePick, type PickedPage, picked } from "./PagePick";
import { NamedText, NamedTextArea, PageButton } from "./StoryNames";
import { ApprovePage, SavesContext, SaveTrouble, usePageDraft } from "./saves";
import { PageState } from "./storyParts";
import { kindWord } from "./storyWords";

/** The kinds of page a player can find something on. */
export const HOLDS_FINDS: readonly StoryPageKind[] = [
  "item",
  "place",
  "character",
  "group",
  "term",
  "lore",
];

const secretsOf = (book: StoryBook) => book.pages.filter(({ draft }) => draft.kind === "secret");

/** Which secret a piece tells about, and whether whoever says it is wrong. */
function Tells({
  book,
  find,
  onFind,
}: {
  book: StoryBook;
  find: StoryFind;
  onFind: (find: StoryFind) => void;
}) {
  const secrets = secretsOf(book);
  const known = secrets.some(({ id }) => id === find.tells);
  return (
    <>
      <select
        data-story-select=""
        aria-label={m.storyFindTells()}
        value={known ? find.tells : ""}
        onChange={(event) =>
          onFind({
            ...find,
            tells: event.target.value,
            wrong: event.target.value !== "" && find.wrong,
          })
        }
      >
        <option value="">{m.storyFindAlone()}</option>
        {secrets.map(({ id, draft }) => (
          <option key={id} value={id}>
            {m.storyFindHints({ secret: draft.title })}
          </option>
        ))}
      </select>
      {known ? (
        <label data-story-tick="">
          <input
            type="checkbox"
            checked={find.wrong}
            onChange={(event) => onFind({ ...find, wrong: event.target.checked })}
          />
          {m.storyFindWrongTick()}
        </label>
      ) : null}
    </>
  );
}

/** One thing to find: read, or open to be changed. */
export function Piece({
  book,
  find,
  onFind,
  onRemove,
}: {
  book: StoryBook;
  find: StoryFind;
  onFind: (find: StoryFind) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(find.text === "");
  const secret = book.pages.find(({ id }) => id === find.tells)?.draft.title;
  if (editing)
    return (
      <div data-story-piece="">
        <NamedTextArea
          aria-label={m.storyFindWords()}
          rows={3}
          value={find.text}
          onWords={(text) => onFind({ ...find, text })}
        />
        <Tells book={book} find={find} onFind={onFind} />
        <div data-story-row="wrap">
          <Button
            size="sm"
            variant="secondary"
            disabled={find.text.trim() === ""}
            onClick={() => setEditing(false)}
          >
            {m.storyDone()}
          </Button>
          <Button size="sm" variant="ghost" onClick={onRemove}>
            {m.storyRemove()}
          </Button>
        </div>
      </div>
    );
  return (
    <div data-story-piece="">
      <p>
        <NamedText text={find.text} />
      </p>
      <span data-story-state="">
        <i className="gm-lamp" data-tone={secret ? (find.wrong ? "bad" : "done") : undefined} />
        {!secret
          ? m.storyFindAlone()
          : find.wrong
            ? m.storyFindWrongAbout({ secret })
            : m.storyFindHints({ secret })}
      </span>
      <div>
        <Button
          size="sm"
          variant="ghost"
          aria-label={m.storyEditNamed({ name: find.text })}
          onClick={() => setEditing(true)}
        >
          {m.storyEdit()}
        </Button>
      </div>
    </div>
  );
}

/** Everything a player can find on one page. */
export function Pieces({
  book,
  clues,
  only,
  onClues,
}: {
  book: StoryBook;
  clues: StoryFind[];
  /** Shows only the pieces of one secret. */
  only?: string | null;
  onClues: (clues: StoryFind[]) => void;
}) {
  return clues.map((find, at) =>
    only && find.tells !== only ? null : (
      <Piece
        // biome-ignore lint/suspicious/noArrayIndexKey: a piece is its place in the list; its words change as they are typed
        key={`${at} of ${clues.length}`}
        book={book}
        find={find}
        onFind={(next) => onClues(clues.map((held, i) => (i === at ? next : held)))}
        onRemove={() => onClues(clues.filter((_, i) => i !== at))}
      />
    ),
  );
}

/** One page of the story with what a player finds on it. */
function FoundOn({ book, page, only }: { book: StoryBook; page: StoryPage; only: string | null }) {
  const { value, set, epoch, trouble, keepMine, adopt, flush } = usePageDraft(book.projectId, page);
  const now = { ...page, draft: value };
  if (only && !value.clues.some(({ tells }) => tells === only)) return null;
  return (
    <article data-story-box="" data-story-found-on={page.id}>
      <div data-story-row="wrap">
        <PageButton id={page.id} title={value.title} />
        <span data-story-hint="">{kindWord(value.kind)}</span>
      </div>
      <div data-story-row="wrap">
        <PageState page={now} asked={false} />
        <span data-story-spacer="" />
        <ApprovePage page={now} flush={flush} size="sm" />
      </div>
      <SaveTrouble trouble={trouble} onKeep={() => void keepMine()} onTake={adopt} />
      <Pieces
        key={epoch}
        book={book}
        clues={value.clues}
        only={only}
        onClues={(clues) => set({ clues })}
      />
    </article>
  );
}

/** The things a player finds, and the secrets they are pieces of (docs/story.md, "Things to find"). */
export function Finds({ book }: { book: StoryBook }) {
  const [only, setOnly] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const secrets = secretsOf(book);
  const shown = secrets.find(({ id }) => id === only);
  const pages = book.pages.filter(({ draft }) => draft.clues.length > 0);
  const all = pages.flatMap(({ draft }) => draft.clues);
  return (
    <div data-story-halves="start">
      <section data-story-stack="" aria-label={m.storyTruths()}>
        <div>
          <h3>{m.storyTruths()}</h3>
          <p data-story-hint="">{m.storyTruthsHint()}</p>
        </div>
        {secrets.map(({ id, draft }) => {
          const count = all.filter(({ tells, wrong }) => tells === id && !wrong).length;
          return (
            <button
              key={id}
              type="button"
              data-story-truth={id}
              aria-pressed={shown?.id === id}
              onClick={() => setOnly(shown?.id === id ? null : id)}
            >
              <b>{draft.title}</b>
              <span data-story-state="">
                <i className="gm-lamp" data-tone={count > 1 ? "done" : "need"} />
                {count === 0
                  ? draft.revealedIn
                    ? m.storyTruthInScene()
                    : m.storyTruthHidden()
                  : m.storyTruthPieces({ count })}
              </span>
            </button>
          );
        })}
        <AddSecret projectId={book.projectId} first={secrets.length === 0} />
      </section>
      <section data-story-stack="" aria-label={m.storyFindsTitle()}>
        <div data-story-row="wrap">
          <div data-story-heading="">
            <h3>{shown ? m.storyFindsOf({ secret: shown.draft.title }) : m.storyFindsTitle()}</h3>
            <p data-story-hint="">{m.storyFindsHint()}</p>
          </div>
          {shown ? (
            <>
              <PageButton id={shown.id} title={m.storyTruthOpen()} />
              <Button size="sm" variant="ghost" onClick={() => setOnly(null)}>
                {m.storyShowAll()}
              </Button>
            </>
          ) : null}
          <Button
            variant="secondary"
            data-story-add-piece=""
            aria-expanded={adding}
            onClick={() => setAdding(!adding)}
          >
            {m.storyFindAdd()}
          </Button>
        </div>
        {adding ? (
          <AddPiece
            key={only}
            book={book}
            tells={shown?.id ?? ""}
            onDone={() => setAdding(false)}
          />
        ) : null}
        <FoundPieces book={book} />
        {all.length === 0 && !adding ? <p data-story-hint="">{m.storyFindsEmpty()}</p> : null}
        <div data-story-grid="" data-card-row="">
          {pages.map((page) => (
            <FoundOn key={page.id} book={book} page={page} only={shown?.id ?? null} />
          ))}
        </div>
      </section>
    </div>
  );
}

function AddSecret({ projectId, first }: { projectId: string; first: boolean }) {
  const [text, setText] = useState("");
  const add = async () => {
    const title = text.trim();
    if (title === "") return;
    setText("");
    const answer = await window.heygm.story.savePage({
      projectId,
      draft: emptyContent("secret", title),
    });
    if (!answer.saved) setText(title);
  };
  return (
    <div data-story-box="">
      <Input
        aria-label={m.storyTruthNew()}
        placeholder={m.storyTruthExample()}
        value={text}
        onChange={(event) => setText(event.target.value)}
        onSend={() => void add()}
      />
      <div>
        <Button
          size="sm"
          variant="secondary"
          disabled={text.trim() === ""}
          onClick={() => void add()}
        >
          {first ? m.storyTruthFirst() : m.storyTruthAdd()}
        </Button>
      </div>
    </div>
  );
}

function AddPiece({ book, tells, onDone }: { book: StoryBook; tells: string; onDone: () => void }) {
  const saves = useContext(SavesContext);
  const [page, setPage] = useState<PickedPage>({ id: "" });
  const [find, setFind] = useState<StoryFind>({ text: "", tells, wrong: false });
  const [failed, setFailed] = useState(false);
  const ready = picked(page) && find.text.trim() !== "";
  const add = async () => {
    if (!ready) return;
    const added = await changePicked(saves, book.projectId, page, (draft) => ({
      ...draft,
      clues: [...draft.clues, { ...find, text: find.text.trim() }],
    }));
    setFailed(!added);
    if (added) onDone();
  };
  return (
    <div data-story-box="" data-story-new-piece="">
      <PagePick
        label={m.storyFindWhere()}
        kinds={HOLDS_FINDS}
        book={book}
        page={page}
        onPage={setPage}
      />
      <NamedTextArea
        aria-label={m.storyFindWords()}
        placeholder={m.storyFindExample()}
        rows={3}
        value={find.text}
        onWords={(text) => setFind({ ...find, text })}
        onSend={() => void add()}
      />
      <Tells book={book} find={find} onFind={setFind} />
      {failed ? <p role="alert">{m.storySaveFailed()}</p> : null}
      <div data-story-row="wrap">
        <Button size="sm" variant="primary" disabled={!ready} onClick={() => void add()}>
          {m.storyAddIt()}
        </Button>
        <Button size="sm" variant="ghost" onClick={onDone}>
          {m.storyCancel()}
        </Button>
      </div>
    </div>
  );
}
