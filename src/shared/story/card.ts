import { findMentions, type NameIndex, nameIndex } from "./mentions";
import { pageText, type StoryBook, type StoryPage, sceneOrder } from "./types";

/** Another page a card points at. */
export type StoryCardLink = { id: string; title: string; label: string };

/** What the card behind a story word says: what it is, what it is connected to and where the player first meets it. */
export type StoryCard = {
  page: StoryPage;
  /** The page's opening words, cut at the end of a sentence. */
  opening: string;
  /** Connections this page makes, and those other pages make to it. */
  to: StoryCardLink[];
  from: StoryCardLink[];
  /** Pages it stands beside in one sentence, with the sentence, so a connection always says why. */
  beside: { id: string; title: string; words: string; in: string }[];
  /** The first scene, in the order of the chapters, that names it; for a secret, the scene that tells it. */
  first: { id: string; title: string; chapter: string } | null;
  /** Every other page that names it. */
  namedIn: { id: string; title: string }[];
};

const OPENING = 180;

/** The first paragraph, or as many of its whole sentences as fit. */
export function openingWords(text: string): string {
  const first =
    text
      .split(/\n\s*\n/)
      .map((part) => part.replace(/\s+/g, " ").trim())
      .find((part) => part !== "") ?? "";
  if (first.length <= OPENING) return first;
  const cut = first.slice(0, OPENING);
  const end = Math.max(
    ...[". ", "! ", "? ", "。", "！", "？"].map((stop) => cut.lastIndexOf(stop)),
  );
  return end > OPENING / 3 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`;
}

export type StoryCards = {
  /** Every name the story knows, to be found in text. */
  index: NameIndex;
  card: (pageId: string) => StoryCard | undefined;
  /** For each page, the pages that name it. */
  names: Map<string, Set<string>>;
};

/** The cards of a book, read from what is saved now, drafts included: the person sees their own words. */
export function storyCards(book: Pick<StoryBook, "pages" | "outline">): StoryCards {
  const held = new Map(book.pages.map((page) => [page.id, page]));
  const named = book.pages.map(({ id, draft }) => ({ id, content: draft }));
  const index = nameIndex(named, book.outline.notNames);
  const { names, beside } = togetherIn(named, index);
  const title = (id: string) => held.get(id)?.draft.title ?? "";
  const order = sceneOrder(book.outline).filter((id) => held.get(id)?.draft.scene);

  const card = (pageId: string): StoryCard | undefined => {
    const page = held.get(pageId);
    if (!page) return undefined;
    const { draft } = page;
    const sites = names.get(pageId) ?? new Set<string>();
    const meets = (scene: string) =>
      sites.has(scene) || held.get(scene)?.draft.links.some(({ to }) => to === pageId);
    const first =
      draft.kind === "secret"
        ? held.has(draft.revealedIn)
          ? draft.revealedIn
          : undefined
        : draft.kind === "scene"
          ? order.find((scene) => scene === pageId)
          : order.find(meets);
    return {
      page,
      opening: openingWords(draft.body || draft.scene?.synopsis || draft.facts[0]?.text || ""),
      to: draft.links
        .filter(({ to }) => held.has(to))
        .map(({ to, label }) => ({ id: to, title: title(to), label })),
      from: book.pages.flatMap((other) =>
        other.draft.links
          .filter(({ to }) => to === pageId)
          .map(({ label }) => ({ id: other.id, title: other.draft.title, label })),
      ),
      beside: [...(beside.get(pageId) ?? [])]
        .filter(
          ([id]) =>
            !draft.links.some(({ to }) => to === id) &&
            !held.get(id)?.draft.links.some(({ to }) => to === pageId),
        )
        .map(([id, { words, site }]) => ({ id, title: title(id), words, in: title(site) })),
      first:
        first === undefined
          ? null
          : {
              id: first,
              title: title(first),
              chapter:
                book.outline.chapters.find(({ scenes }) => scenes.includes(first))?.title ?? "",
            },
      namedIn: [...sites].map((id) => ({ id, title: title(id) })),
    };
  };
  return { index, card, names };
}

/** Where one sentence starts and ends around a place in the text. */
function sentenceAt(text: string, at: number): { from: number; to: number } {
  const ends = /[.!?。！？]["”’)]*\s|\n/g;
  let from = 0;
  for (const end of text.matchAll(ends)) {
    const past = end.index + end[0].length;
    if (end.index >= at) return { from, to: past };
    from = past;
  }
  return { from, to: text.length };
}

/**
 * Which pages name which, and for each two that stand together, the first
 * sentence that says so. A page counts as standing in every sentence of its
 * own text that names another.
 */
function togetherIn(
  pages: readonly { id: string; content: StoryPage["draft"] }[],
  index: NameIndex,
) {
  const names = new Map<string, Set<string>>();
  const beside = new Map<string, Map<string, { words: string; site: string }>>();
  const join = (a: string, b: string, found: { words: string; site: string }) => {
    for (const [one, other] of [
      [a, b],
      [b, a],
    ] as const) {
      const held = beside.get(one) ?? new Map<string, { words: string; site: string }>();
      if (!held.has(other)) held.set(other, found);
      beside.set(one, held);
    }
  };
  for (const { id: site, content } of pages) {
    const text = pageText(content);
    const sentences = new Map<number, { words: string; ids: Set<string> }>();
    for (const mention of findMentions(text, index, site)) {
      if (!mention.sure) continue;
      const { from, to } = sentenceAt(text, mention.from);
      // A name two pages share connects neither for sure.
      const [only, second] = mention.pageIds;
      for (const id of mention.pageIds) names.set(id, (names.get(id) ?? new Set()).add(site));
      if (only === undefined || second !== undefined) continue;
      const held = sentences.get(from) ?? { words: text.slice(from, to).trim(), ids: new Set() };
      held.ids.add(only);
      sentences.set(from, held);
    }
    // A note is the person's scratch paper: it connects nothing.
    if (content.kind === "note") continue;
    for (const { words, ids } of sentences.values()) {
      const all = content.kind === "scene" ? [...ids] : [site, ...ids];
      for (const [at, a] of all.entries())
        for (const b of all.slice(at + 1)) join(a, b, { words, site });
    }
  }
  return { names, beside };
}
