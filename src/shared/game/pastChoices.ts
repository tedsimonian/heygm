import { z } from "zod";
import {
  type PathAnswers,
  PICKED_AGAIN,
  type PickedAgain,
  type PickedAgainId,
  pickedAgainSchema,
} from "./answers";
import { type GameListing, stylesFor } from "./path";

/** What the person asked the app to remember, and whether it may suggest past choices at all. */
export const gameMemorySchema = z.object({
  version: z.literal(1),
  suggest: z.boolean(),
  remembered: pickedAgainSchema,
  /** What a new game's plan suggests: its parts follow each other (docs/game-path.md, "Keep building"). */
  keepBuilding: z.boolean().optional(),
  /** Pictures of a game while it is built; absent until the person was asked (docs/game-path.md, "The picture diary"). */
  pictures: z.boolean().optional(),
});
export type GameMemory = z.infer<typeof gameMemorySchema>;
export const newGameMemory = (): GameMemory => ({ version: 1, suggest: true, remembered: {} });

export const gameMemoryChangeSchema = z.strictObject({
  suggest: z.boolean().optional(),
  remember: pickedAgainSchema.optional(),
  forget: z.array(z.enum(PICKED_AGAIN)).optional(),
  keepBuilding: z.boolean().optional(),
  pictures: z.boolean().optional(),
});
export type GameMemoryChange = z.infer<typeof gameMemoryChangeSchema>;

export function changeMemory(memory: GameMemory, change: GameMemoryChange): GameMemory {
  const remembered = { ...memory.remembered, ...change.remember };
  for (const id of change.forget ?? []) delete remembered[id];
  return {
    ...memory,
    suggest: change.suggest ?? memory.suggest,
    remembered,
    ...(change.keepBuilding === undefined ? {} : { keepBuilding: change.keepBuilding }),
    ...(change.pictures === undefined ? {} : { pictures: change.pictures }),
  };
}

export const samePick = (a: unknown, b: unknown): boolean =>
  a !== undefined && JSON.stringify(a) === JSON.stringify(b);

/** A look that this game cannot have is not offered. */
const fits = (id: PickedAgainId, picks: PickedAgain, answers: PathAnswers): boolean =>
  id !== "style" ||
  (picks.style !== undefined && (stylesFor(answers) as readonly string[]).includes(picks.style));

export type PastChoice = {
  /** The remembered answer, which the question opens with. */
  remembered: PickedAgain | null;
  /** The newest other game that has an answer, and that answer. */
  last: { game: string; picks: PickedAgain } | null;
};

/** What the person picked for one question before, as an answer for this game. */
export function pastChoice(
  id: PickedAgainId,
  game: { repoId: string; answers: PathAnswers },
  games: readonly GameListing[],
  memory: GameMemory | null,
): PastChoice {
  if (!memory?.suggest) return { remembered: null, last: null };
  const usable = (picks: PickedAgain | undefined) =>
    picks?.[id] !== undefined && fits(id, picks, game.answers) ? { [id]: picks[id] } : null;
  const newest = games
    .flatMap(({ repoId, name, past }) => {
      const picks = repoId === game.repoId ? null : usable(past?.picks);
      return past && picks ? [{ game: name, picks, startedAt: past.startedAt }] : [];
    })
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  return {
    remembered: usable(memory.remembered),
    last: newest ? { game: newest.game, picks: newest.picks } : null,
  };
}
