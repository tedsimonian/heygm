import * as m from "@shared/i18n/messages.generated";
import { leadsTo, type StoryStop, storyStage } from "@shared/story/parts";
import {
  type ScriptLine,
  scriptLines,
  scriptText,
  speakerOf,
  withLine,
} from "@shared/story/script";
import { EMPTY_SCENE, type StoryPage } from "@shared/story/types";
import { type ReactNode, useMemo, useRef, useState } from "react";
import { Button } from "../design";
import { PEOPLE } from "./Ask";
import { useDesk } from "./desk";
import { GlyphButton } from "./fields";
import { Lamp, Pic, Stage } from "./Pieces";
import { PutInGame } from "./PutInGame";
import { questsOf, scenesOf, stopsOf } from "./pagesOf";
import { stopWord } from "./partWords";
import { newChoice, SceneChoices } from "./SceneFields";
import { NamedText, NamedTextArea, NamesKey } from "./StoryNames";
import { ApprovePage, SaveTrouble, usePageDraft } from "./saves";
import { movedScene } from "./sceneMoves";

type About = (page: StoryPage) => Record<"suggestions" | "problems" | "help" | "more", ReactNode>;

/** What happens, one scene on the paper at a time, in the order players meet it (docs/story.md, "Write"). */
export function WriteDesk({
  sceneId,
  onScene,
  helped,
  about,
}: {
  sceneId: string | null;
  onScene: (sceneId: string) => void;
  /** The page whose Help me write the person comes back to. */
  helped: string | null;
  about: About;
}) {
  const desk = useDesk();
  const { parts, ask } = desk;
  const scenes = scenesOf(desk);
  const page = scenes.find(({ id }) => id === sceneId) ?? scenes[0];
  const chapters = parts.includes("chapters");
  if (!page)
    return (
      <section data-story-stack="loose">
        <div>
          <h2>{m.storyWriteNothing()}</h2>
          <p data-story-lead="">{m.storyWriteNothingAbout()}</p>
        </div>
        <div>
          <Button
            variant="primary"
            size="lg"
            onClick={() =>
              ask(chapters ? { type: "event", stop: 0 } : { type: "event", stop: "quest" })
            }
          >
            {chapters ? m.storyWriteBeginning() : m.storyAddQuest()}
          </Button>
        </div>
      </section>
    );
  const quests = questsOf(desk);
  const row = (scene: StoryPage) => (
    <button
      key={scene.id}
      type="button"
      data-story-scene={scene.id}
      aria-current={scene.id === page.id ? "page" : undefined}
      onClick={() => onScene(scene.id)}
    >
      <Lamp stage={storyStage(desk.book, scene)} />
      {scene.draft.title}
    </button>
  );
  return (
    <div data-story-desk="">
      <nav data-story-toc="" aria-label={m.storyWhatHappens()}>
        {stopsOf(desk).map((stop, i) => (
          <div key={stop.chapter?.id ?? "end"}>
            <p>
              {stopWord(stop)}
              {stop.chapter?.title ? <small>{stop.chapter.title}</small> : null}
            </p>
            {stop.scenes.length > 0 ? (
              stop.scenes.map(row)
            ) : (
              <button type="button" onClick={() => ask({ type: "event", stop: i })}>
                {m.storyAddHappens()}
              </button>
            )}
          </div>
        ))}
        {quests.length > 0 ? (
          <div>
            <p>{parts.includes("quests") ? m.storyPartQuests() : m.storyScenesLoose()}</p>
            {quests.map(row)}
          </div>
        ) : null}
      </nav>
      <Paper
        key={page.id}
        page={page}
        onScene={onScene}
        helped={helped === page.id}
        about={about}
      />
    </div>
  );
}

function Paper({
  page,
  onScene,
  helped,
  about,
}: {
  page: StoryPage;
  onScene: (sceneId: string) => void;
  helped: boolean;
  about: About;
}) {
  const desk = useDesk();
  const { book, line, changeBook } = desk;
  const { value, trouble, set, flush, adopt, keepMine } = usePageDraft(book.projectId, page);
  const now = { ...page, draft: value };
  const { who, where } = desk.ties(now);
  const scene = value.scene ?? EMPTY_SCENE;
  const people = useMemo(
    () =>
      new Map(
        book.pages
          .filter(({ draft }) => PEOPLE.includes(draft.kind))
          .flatMap((held) =>
            [held.draft.title, ...held.draft.aliases].map((name) => [name.toLowerCase(), held]),
          ),
      ),
    [book.pages],
  );
  const isName = (name: string) => people.has(name.toLowerCase());
  const [held, setHeld] = useState<ScriptLine[]>(() => scriptLines(value.body, isName));
  // A line with no words yet is only here; words that came from elsewhere are read anew.
  const lines = scriptText(held) === value.body ? held : scriptLines(value.body, isName);
  const [helping, setHelping] = useState(helped);
  const paper = useRef<HTMLElement>(null);
  const write = (next: ScriptLine[], cursor?: number) => {
    setHeld(next);
    set({ body: scriptText(next) });
    if (cursor === undefined) return;
    requestAnimationFrame(() =>
      paper.current
        ?.querySelectorAll<HTMLElement>("[data-story-script-line] textarea")
        [cursor]?.focus(),
    );
  };
  const add = (lead: string, at = lines.length - 1) =>
    write(withLine(lines, { lead, text: "" }, at), at + 1);
  const leadFor = ({ draft }: StoryPage) => `${draft.title.toUpperCase()}: `;
  const take = (at: number) => {
    write(
      lines.filter((_, i) => i !== at),
      Math.max(0, at - 1),
    );
  };

  const stop = line.find(({ scenes }) => scenes.some(({ id }) => id === page.id));
  const extras = about(now);
  const place = [
    ...where.map(({ draft }) => draft.title),
    ...who.map(({ draft }) => draft.title),
  ].join(", ");
  return (
    <>
      <article ref={paper} data-story-paper="" data-theme="light" data-story-writing={page.id}>
        <header>
          <p data-story-hint="">{stop ? stopWord(stop) : m.storyAnyTimeQuest()}</p>
          <h2>{value.title}</h2>
          {place ? <p data-story-hint="">{place}</p> : null}
        </header>
        <SaveTrouble trouble={trouble} onKeep={() => void keepMine()} onTake={adopt} />
        {scene.synopsis ? (
          <p data-story-hint="">
            <NamedText text={scene.synopsis} />
          </p>
        ) : null}
        {scene.beats.length > 0 ? (
          <ul data-story-hint="">
            {scene.beats.map((beat) => (
              <li key={beat}>{beat}</li>
            ))}
          </ul>
        ) : null}
        {lines.length === 0 ? <p data-story-hint="">{m.storyPaperEmpty()}</p> : null}
        {lines.map((one, at) => {
          const speaker = speakerOf(one);
          const label = speaker ? m.storyLineWords({ name: speaker }) : m.storyPlayersSee();
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: Backspace in the empty field inside takes the line out
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: a line is its place in the script; its words change as they are typed
              key={at}
              data-story-script-line={speaker ? "says" : "see"}
              onKeyDown={(event) => {
                const field = event.target;
                if (event.key !== "Backspace" || !(field instanceof HTMLTextAreaElement)) return;
                if (field.value !== "") return;
                event.preventDefault();
                take(at);
              }}
            >
              {speaker ? (
                <select
                  data-story-select=""
                  aria-label={m.storyWhoTalks()}
                  value={people.get(speaker.toLowerCase())?.id ?? ""}
                  onChange={(event) => {
                    const other = book.pages.find(({ id }) => id === event.target.value);
                    if (!other) return;
                    write(lines.map((l, i) => (i === at ? { ...l, lead: leadFor(other) } : l)));
                  }}
                >
                  {isName(speaker) ? null : <option value="">{speaker}</option>}
                  {[...new Set(people.values())].map(({ id, draft }) => (
                    <option key={id} value={id}>
                      {draft.title}
                    </option>
                  ))}
                </select>
              ) : null}
              <div data-story-row="">
                <NamedTextArea
                  line
                  aria-label={label}
                  placeholder={speaker ? m.storySay() : m.storySeeWhat()}
                  value={one.text}
                  onEnter={() => add("", at)}
                  onWords={(text) => write(lines.map((l, i) => (i === at ? { ...l, text } : l)))}
                />
                <GlyphButton
                  glyph="remove"
                  label={m.storyRemoveNamed({ name: one.text || m.storyLineNew() })}
                  onClick={() => take(at)}
                />
              </div>
            </div>
          );
        })}
        <div data-story-row="wrap" data-story-says="">
          {(who.length > 0 ? who : [...new Set(people.values())].slice(0, 4)).map((person) => (
            <Button
              key={person.id}
              size="sm"
              variant="secondary"
              data-story-kind="people"
              onClick={() => add(leadFor(person))}
            >
              {m.storySays({ name: person.draft.title })}
            </Button>
          ))}
          <Button
            size="sm"
            variant="secondary"
            data-story-see=""
            data-story-kind="places"
            onClick={() => add("")}
          >
            {m.storyPlayersSee()}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            data-story-kind="happens"
            onClick={() => set({ scene: { ...scene, choices: [...scene.choices, newChoice] } })}
          >
            {m.storyPlayerChooses()}
          </Button>
        </div>
        {scene.choices.length > 0 ? (
          <SceneChoices
            book={book}
            pageId={page.id}
            scene={scene}
            onScene={(next) => set({ scene: next })}
          />
        ) : null}
        {lines.length > 0 ? <NamesKey /> : null}
        {stop ? <BeforeAfter page={page} stop={stop} onScene={onScene} /> : null}
      </article>
      <aside data-story-aside="">
        <section data-story-to-game="">
          <Pic pages={[page, ...where, ...who]} />
          <div>
            <h3>
              <Stage stage={storyStage(book, now)} />
            </h3>
            {storyStage(book, now) === "idea" ? (
              <p data-story-hint="">{m.storyNeedsWords()}</p>
            ) : (
              <PutInGame page={now} />
            )}
            <div>
              <ApprovePage
                page={now}
                flush={flush}
                size="sm"
                disabled={storyStage(book, now) === "idea"}
              />
            </div>
          </div>
        </section>
        {extras.suggestions}
        {extras.problems}
        {[...who, ...where].map((other) => (
          <button
            key={other.id}
            type="button"
            data-story-mini=""
            onClick={() => desk.page(other.id)}
          >
            <Pic pages={[other]} />
            <span>
              <b>{other.draft.title}</b>
              <small>
                {other.draft.want
                  ? m.storyWants({ what: other.draft.want })
                  : other.draft.rule || other.draft.body || m.storyTellMore()}
              </small>
            </span>
          </button>
        ))}
        <div data-story-row="wrap">
          <Button
            variant="secondary"
            aria-expanded={helping}
            data-story-help=""
            onClick={() => setHelping(!helping)}
          >
            {m.storyWriteHelp()}
          </Button>
          <Button variant="ghost" data-story-edit="" onClick={() => desk.page(page.id)}>
            {m.storyOpenPage()}
          </Button>
        </div>
        {helping ? extras.help : null}
        {stop ? (
          <div data-story-row="wrap">
            {([-1, 1] as const).map((by) => (
              <Button
                key={by}
                size="sm"
                variant="ghost"
                disabled={movedScene(book, page.id, by) === null}
                onClick={({ currentTarget }) => {
                  const other = by === -1 ? "nextElementSibling" : "previousElementSibling";
                  void changeBook(
                    (outline) => movedScene({ ...book, outline }, page.id, by) ?? outline,
                  ).then(() =>
                    // At the first or last place this button ends, and the other way takes the keyboard.
                    requestAnimationFrame(() => {
                      const way = currentTarget[other];
                      if (currentTarget.disabled && way instanceof HTMLElement) way.focus();
                    }),
                  );
                }}
              >
                {by === -1 ? m.storyEarlier() : m.storyLater()}
              </Button>
            ))}
          </div>
        ) : null}
      </aside>
    </>
  );
}

/** What players met just before, and what they meet next. */
function BeforeAfter({
  page,
  stop,
  onScene,
}: {
  page: StoryPage;
  stop: StoryStop;
  onScene: (sceneId: string) => void;
}) {
  const order = stopsOf(useDesk()).flatMap(({ scenes }) => scenes);
  const at = order.findIndex(({ id }) => id === page.id);
  const side = (other: StoryPage | undefined, title: string, none: string) =>
    other ? (
      <button type="button" onClick={() => onScene(other.id)}>
        <small>{title}</small>
        {other.draft.title}
      </button>
    ) : (
      <p>
        <small>{title}</small>
        {none}
      </p>
    );
  return (
    <div data-story-turn="">
      {side(order[at - 1], m.storyBefore(), m.storyBeginsHere())}
      {side(
        order[at + 1],
        m.storyAfter(),
        stop.at === "end" ? m.storyTheEnd() : leadsTo(page.draft) || m.storyNothingYet(),
      )}
    </div>
  );
}
