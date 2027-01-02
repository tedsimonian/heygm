import * as m from "@shared/i18n/messages.generated";
import { hasWords, itemWords, leadsTo, storyStage } from "@shared/story/parts";
import type { StoryPage } from "@shared/story/types";
import type { AskStart } from "./Ask";
import type { Desk } from "./desk";
import { happens, linesOf, pagesOf, scenesOf, stopsOf } from "./pagesOf";
import { cut, partAdd, stopAsks, stopWord } from "./partWords";

/** One thing to go on with: a question made from the person's own words, and what a press on it does. */
export type Next = {
  key: string;
  ask: string;
  small: string;
  does: { ask: AskStart } | { card: string } | { write: string };
};

/** How many questions show at once. */
const SHOWN = 3;

/**
 * What could come next, the most useful first: how the story begins, the
 * first place where it does not hold together, its end, what is ready for
 * the game, and then whoever and wherever nothing happens to yet.
 */
export function nexts(desk: Omit<Desk, "show">): Next[] {
  const { book, parts, line } = desk;
  const has = (part: Desk["parts"][number]) => parts.includes(part);
  const stops = stopsOf(desk);
  const people = pagesOf(desk, "people");
  const places = pagesOf(desk, "places");
  const scenes = scenesOf(desk);
  const out: Next[] = [];
  const add = (key: string, ask: string, small: string, does: Next["does"]) =>
    out.push({ key, ask, small, does });
  const named = (page: StoryPage) => cut(page.draft.title, 40);

  const emptyStop = (wanted: (at: (typeof stops)[number]["at"]) => boolean) =>
    stops.findIndex(({ at, scenes: held }) => wanted(at) && held.length === 0);
  const fillStop = (i: number) => {
    const stop = stops[i];
    if (stop)
      add(`stop-${i}`, stopAsks(stop), m.storyFillStop({ stop: stopWord(stop) }), {
        ask: { type: "event", stop: i },
      });
  };
  const first = emptyStop((at) => at === "beginning");
  const end = emptyStop((at) => at === "end");
  if (first !== -1) fillStop(first);
  for (const [i, { scenes: held }] of stops.slice(0, -1).entries()) {
    const last = held.at(-1);
    if (!last || leadsTo(last.draft) !== "") continue;
    const following = line[i + 1];
    add(
      `bridge-${last.id}`,
      m.storyNextLeads({ name: named(last) }),
      m.storyNextBridge({ stop: following ? stopWord(following) : "" }),
      { card: last.id },
    );
    break;
  }
  if (first === -1) {
    if (end !== -1) fillStop(end);
    const gap = emptyStop((at) => at === "middle");
    if (gap !== -1) fillStop(gap);
  }

  const pieces = [...scenes, ...pagesOf(desk, "lore"), ...pagesOf(desk, "items")];
  const ready = pieces.find((page) => storyStage(book, page) === "ready");
  if (ready)
    add(
      `ready-${ready.id}`,
      m.storyNextReady({ name: named(ready) }),
      m.storyNextReadyAbout(),
      ready.draft.scene ? { write: ready.id } : { card: ready.id },
    );
  const dry = scenes.find(({ draft }) => !hasWords(draft));
  if (dry)
    add(`dry-${dry.id}`, m.storyNextDry({ name: named(dry) }), m.storyNextDryAbout(), {
      write: dry.id,
    });
  const blank = pieces.find(({ draft }) =>
    draft.kind === "item" ? itemWords(draft) === "" : draft.kind === "lore" && draft.body === "",
  );
  if (blank)
    add(`blank-${blank.id}`, m.storyNextBlank({ name: named(blank) }), m.storyNextBlankAbout(), {
      card: blank.id,
    });

  const does: AskStart = has("chapters") ? { type: "event" } : { type: "event", stop: "quest" };
  const adds = partAdd(has("chapters") ? "chapters" : "quests");
  const about = new Map(pieces.map((page) => [page.id, desk.ties(page)]));
  const meets = (page: StoryPage) =>
    [...about.values()].some(({ who, where }) => who.includes(page) || where.includes(page));
  for (const person of people) {
    if (!person.draft.want && person.draft.kind === "character")
      add(`want-${person.id}`, m.storyAskWant({ name: named(person) }), m.storyNextFinish(), {
        card: person.id,
      });
    else if (happens(parts) && !meets(person))
      add(`who-${person.id}`, m.storyNextWho({ name: named(person) }), adds, {
        ask: { ...does, who: [person.id] },
      });
  }
  for (const place of places)
    if (!meets(place) && happens(parts))
      add(`where-${place.id}`, m.storyNextWhere({ name: named(place) }), adds, {
        ask: { ...does, where: place.id },
      });
    else if (!meets(place) && has("lore"))
      add(`find-${place.id}`, m.storyNextFind({ name: named(place) }), partAdd("lore"), {
        ask: { type: "lore", where: place.id },
      });
  if (has("lines")) {
    const speaks = new Set(linesOf(desk).map(({ speaker }) => speaker.id));
    const quiet = people.find(({ id }) => !speaks.has(id));
    if (quiet)
      add(`line-${quiet.id}`, m.storyNextSays({ name: named(quiet) }), partAdd("lines"), {
        ask: { type: "line", who: [quiet.id] },
      });
  }

  const items = ["items", "item", pagesOf(desk, "items").length] as const;
  // A game of words on things begins with a thing, and any other with somebody.
  const things = !happens(parts) && !has("lore");
  const starts = [
    ...(things ? [items] : []),
    ["people", "person", people.length],
    ["places", "place", places.length],
    ...(things ? [] : [items]),
    ["lore", "lore", pagesOf(desk, "lore").length],
    ["lines", "line", linesOf(desk).length],
  ] as const;
  const START = {
    person: m.storyAskWho,
    place: m.storyAskPlace,
    item: m.storyAskItem,
    lore: m.storyAskLore,
    line: m.storySay,
  };
  if (has("quests") && !has("chapters") && scenes.length === 0)
    add("first-quest", m.storyAskEvent(), partAdd("quests"), { ask: does });
  for (const [part, type, count] of starts)
    if (has(part) && count === 0)
      add(`first-${part}`, START[type](), partAdd(part), { ask: { type } });
  return out.slice(0, SHOWN);
}
