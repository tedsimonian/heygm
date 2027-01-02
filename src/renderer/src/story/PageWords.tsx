import * as m from "@shared/i18n/messages.generated";
import { type StoryBook, type StoryPage, sceneOrder } from "@shared/story/types";
import { Button } from "../design";
import { SHORT } from "./pageShort";
import { NamedText } from "./StoryNames";

/** A page as a reader meets it: its words, and for a scene, where the story goes next. */
export function PageWords({
  book,
  page,
  onOpen,
}: {
  book: StoryBook;
  page: StoryPage;
  onOpen: (pageId: string) => void;
}) {
  const { draft } = page;
  const { scene } = draft;
  const lines = (title: string, held: readonly string[]) =>
    held.length ? (
      <div key={title}>
        <h3>{title}</h3>
        <ul>
          {held.map((line) => (
            <li key={line}>
              <NamedText text={line} />
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <div data-story-read="">
      {draft.aliases.length ? (
        <p data-story-hint="">{m.storyCardAlso({ names: draft.aliases.join(", ") })}</p>
      ) : null}
      {scene?.synopsis ? (
        <p>
          <NamedText text={scene.synopsis} />
        </p>
      ) : null}
      {scene ? lines(m.storyBeats(), scene.beats) : null}
      {draft.body ? (
        <p data-story-script="">
          <NamedText text={draft.body} />
        </p>
      ) : null}
      {SHORT[draft.kind]?.map(({ key, label }) => lines(label(), draft[key] ? [draft[key]] : []))}
      {lines(
        m.storyLinesSaid(),
        draft.lines.map(({ text }) => text).filter((text) => text !== ""),
      )}
      {scene?.leadsTo ? lines(m.storyLeadsTo(), [scene.leadsTo]) : null}
      {scene ? <WaysOn book={book} page={page} onOpen={onOpen} /> : null}
    </div>
  );
}

/** The player's choices, or the scene that simply follows. */
function WaysOn({
  book,
  page,
  onOpen,
}: {
  book: StoryBook;
  page: StoryPage;
  onOpen: (pageId: string) => void;
}) {
  const scenes = new Map(
    book.pages.filter(({ draft }) => draft.scene).map(({ id, draft }) => [id, draft.title]),
  );
  const choices = page.draft.scene?.choices ?? [];
  if (choices.length)
    return (
      <div>
        <h3>{m.storyPlayerChooses()}</h3>
        <div data-story-row="wrap">
          {choices.map((choice, at) => (
            <Button
              // biome-ignore lint/suspicious/noArrayIndexKey: a choice is its place in the list
              key={at}
              variant="secondary"
              disabled={!scenes.has(choice.to)}
              onClick={() => onOpen(choice.to)}
            >
              {choice.label || scenes.get(choice.to) || m.storyChoiceTo()}
            </Button>
          ))}
        </div>
      </div>
    );
  const order = sceneOrder(book.outline).filter((id) => scenes.has(id));
  const at = order.indexOf(page.id);
  if (at === -1) return null;
  const next = order[at + 1];
  if (next === undefined) return <p data-story-hint="">{m.storyEndsHere()}</p>;
  return (
    <div>
      <h3>{m.storyThen()}</h3>
      <Button variant="secondary" onClick={() => onOpen(next)}>
        {scenes.get(next)}
      </Button>
    </div>
  );
}
