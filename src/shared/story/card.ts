import { type NameIndex, namedBy, nameIndex } from "./mentions";
import { type StoryBook, type StoryPage, sceneOrder } from "./types";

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
  const names = namedBy(named);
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
  return { index: nameIndex(named), card, names };
}
