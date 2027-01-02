import * as m from "@shared/i18n/messages.generated";
import { itemWords, placedLast, storyStage } from "@shared/story/parts";
import { scriptLines, speakerOf } from "@shared/story/script";
import type { StoryPage } from "@shared/story/types";
import type { ReactNode } from "react";
import { Button } from "../design";
import { useDesk } from "./desk";
import { KindMark, type StoryKind } from "./Kind";
import { Lamp, Pic } from "./Pieces";
import { happens, linesOf, pagesOf, scenesOf } from "./pagesOf";
import { partAdd, stageWord } from "./partWords";

/** How players meet the story: each place with what is there, then things, lines and the rest (docs/story.md, "In your game"). */
export function InGame() {
  const desk = useDesk();
  const { book, parts, ask, ties } = desk;
  const scenes = scenesOf(desk);
  const items = pagesOf(desk, "items");
  const pieces = [...scenes, ...pagesOf(desk, "lore")];
  const lines = linesOf(desk);
  const places = pagesOf(desk, "places");
  const isIn = (page: StoryPage) => storyStage(book, page) === "in";
  const at = new Map(places.map((place) => [place.id, [] as StoryPage[]]));
  const nowhere: StoryPage[] = [];
  for (const page of pieces) {
    const spots = ties(page).where.filter(({ id }) => at.has(id));
    if (spots.length === 0) nowhere.push(page);
    for (const { id } of spots) at.get(id)?.push(page);
  }
  if (places.length + pieces.length + items.length + lines.length === 0)
    return (
      <section>
        <h2>{m.storyGameNothing()}</h2>
        <p data-story-lead="">{m.storyGameNothingAbout()}</p>
      </section>
    );

  const open = (page: StoryPage) => (page.draft.scene ? desk.write(page.id) : desk.card(page.id));
  const row = (page: StoryPage) => {
    const stage = storyStage(book, page);
    return (
      <button key={page.id} type="button" data-story-met={stage} onClick={() => open(page)}>
        <Lamp stage={stage} />
        {page.draft.title}
        <small>
          {[stageWord(stage), isIn(page) ? placedLast(book, page.id)?.place : undefined]
            .filter(Boolean)
            .join(" · ")}
        </small>
      </button>
    );
  };
  return (
    <div data-story-spots="" data-card-row="">
      {places.map((place) => {
        const here = at.get(place.id) ?? [];
        const first = here.find(isIn);
        return (
          <Spot
            key={place.id}
            title={place.draft.title}
            kind="places"
            lit={first !== undefined}
            frame={
              <>
                <Pic pages={first ? [first, place] : [place]} name={place.draft.title} />
                {first ? <Caption page={first} /> : <p>{m.storySpotEmpty()}</p>}
              </>
            }
          >
            {here.length > 0 ? (
              here.map(row)
            ) : happens(parts) ? (
              <Button
                size="sm"
                variant="secondary"
                data-story-kind="happens"
                data-card-foot=""
                onClick={() =>
                  ask({
                    type: "event",
                    where: place.id,
                    ...(parts.includes("chapters") ? {} : { stop: "quest" as const }),
                  })
                }
              >
                {partAdd(parts.includes("chapters") ? "chapters" : "quests")}
              </Button>
            ) : parts.includes("lore") ? (
              <Button
                size="sm"
                variant="secondary"
                data-story-kind="lore"
                data-card-foot=""
                onClick={() => ask({ type: "lore", where: place.id })}
              >
                {partAdd("lore")}
              </Button>
            ) : null}
          </Spot>
        );
      })}
      {nowhere.length > 0 ? <Spot title={m.storySpotNowhere()}>{nowhere.map(row)}</Spot> : null}
      {items.length > 0 ? (
        <Spot title={m.storySpotItems()} kind="items">
          {items.map((item) => (
            <div key={item.id} data-story-stack="tight">
              <p data-story-tip="">
                <b>{item.draft.title}</b>
                {itemWords(item.draft) || m.storyCardEmpty()}
              </p>
              {row(item)}
            </div>
          ))}
        </Spot>
      ) : null}
      {lines.length > 0 ? (
        <Spot title={m.storySpotLines()} kind="people">
          {lines.map(({ speaker, text }, i) => {
            const stage = storyStage(book, speaker, text);
            return (
              <button
                // biome-ignore lint/suspicious/noArrayIndexKey: two people can say the same words
                key={`${speaker.id} ${i}`}
                type="button"
                data-story-met={stage}
                onClick={() => desk.tool("lines")}
              >
                <Lamp stage={stage} />
                <span>
                  {text ? m.storyQuoted({ words: text }) : m.storyLineNew()}
                  <small>{speaker.draft.title}</small>
                </span>
                <small>{stageWord(stage)}</small>
              </button>
            );
          })}
        </Spot>
      ) : null}
    </div>
  );
}

function Spot({
  title,
  frame,
  lit = false,
  kind,
  children,
}: {
  title: string;
  frame?: ReactNode;
  /** Something of the story is there, so its picture is bright. */
  lit?: boolean;
  kind?: StoryKind;
  children: ReactNode;
}) {
  return (
    <section data-story-spot={lit ? "lit" : ""} data-story-kind={kind} aria-label={title}>
      {frame ? <div data-story-frame="">{frame}</div> : null}
      <div>
        <h3>
          {kind ? <KindMark kind={kind} /> : null}
          {title}
        </h3>
        {children}
      </div>
    </section>
  );
}

/** What players read there first. */
function Caption({ page: { draft } }: { page: StoryPage }) {
  const script = draft.scene ? scriptLines(draft.body, () => false) : [];
  const line = script.find((one) => speakerOf(one) !== "") ?? script[0];
  const words = line?.text || draft.scene?.synopsis || draft.body;
  return (
    <p data-story-caption="">
      <b>{(line && speakerOf(line)) || draft.title}</b>
      {words}
    </p>
  );
}
