import { PART_KINDS, type StoryStop } from "@shared/story/parts";
import type { StoryPage, StoryPartId } from "@shared/story/types";
import type { Desk } from "./desk";

/** What a part holds, as long as the game has that part: a part put away keeps its words out of sight. */

type Seen = Pick<Desk, "book" | "parts" | "line" | "quests">;

export function pagesOf(
  { book, parts }: Pick<Seen, "book" | "parts">,
  part: keyof typeof PART_KINDS,
): StoryPage[] {
  if (!parts.includes(part)) return [];
  return book.pages.filter(
    ({ id, draft }) =>
      id !== book.outline.main && PART_KINDS[part].some((kind) => kind === draft.kind),
  );
}

export type Said = { speaker: StoryPage; text: string; when: readonly string[] };

export const linesOf = ({ book, parts }: Pick<Seen, "book" | "parts">): Said[] =>
  parts.includes("lines")
    ? book.pages.flatMap((speaker) =>
        speaker.draft.lines.map(({ text, when }) => ({ speaker, text, when })),
      )
    : [];

/** The chapters the game shows. */
export const stopsOf = ({ parts, line }: Pick<Seen, "parts" | "line">): readonly StoryStop[] =>
  parts.includes("chapters") ? line : [];

/** What players meet outside the chapters: quests, or what still has no chapter. */
export const questsOf = ({
  parts,
  quests,
}: Pick<Seen, "parts" | "quests">): readonly StoryPage[] =>
  parts.includes("quests") || parts.includes("chapters") ? quests : [];

/** Everything that happens, in the order players meet it. */
export const scenesOf = (seen: Omit<Seen, "book">): StoryPage[] => [
  ...stopsOf(seen).flatMap(({ scenes }) => scenes),
  ...questsOf(seen),
];

/** How much a part holds, also while it is put away. */
export function heldIn({ book, line, quests }: Omit<Seen, "parts">, part: StoryPartId): number {
  if (part === "chapters") return line.reduce((sum, { scenes }) => sum + scenes.length, 0);
  if (part === "quests") return quests.length;
  if (part === "lines") return linesOf({ book, parts: ["lines"] }).length;
  return pagesOf({ book, parts: [part] }, part).length;
}

/** Whether anything happens in this game's story, which is what there is to write. */
export const happens = (parts: readonly StoryPartId[]): boolean =>
  parts.includes("chapters") || parts.includes("quests");
