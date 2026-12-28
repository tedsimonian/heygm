import { z } from "zod";

/**
 * One page of a game's notebook (docs/game-notebook.md): `.heygm/notebook/<area>.json`
 * in the game's own folder. An area is a part of this very game, such as
 * combat or saving, in its own words.
 */

export const GAME_NOTEBOOK_FOLDER = ".heygm/notebook";
export const GAME_NOTEBOOK_LIMITS = { facts: 40, says: 400, files: 40, areas: 60 } as const;

export const gameAreaSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(40);

const line = z.string().trim().min(1).max(GAME_NOTEBOOK_LIMITS.says);

export const gameFactSchema = z.object({
  id: gameAreaSchema,
  says: line,
  why: line.optional(),
  /** Whether the person decided it, or a helper did while building. */
  from: z.enum(["person", "helper"]),
  /** The key of the task that wrote it, or empty when the person changed it on the game's page. */
  task: z.string().max(100),
  at: z.string().max(40),
});
export type GameFact = z.infer<typeof gameFactSchema>;

export const gameNotebookPageSchema = z.object({
  version: z.literal(1),
  revision: z.number().int().positive(),
  /** The game's files this area covers, from its root; one ending in / is a whole folder. */
  files: z.array(z.string().min(1).max(300)).max(GAME_NOTEBOOK_LIMITS.files),
  facts: z.array(gameFactSchema).max(GAME_NOTEBOOK_LIMITS.facts),
});
export type GameNotebookPage = z.infer<typeof gameNotebookPageSchema>;

/** A game's whole notebook, for its page; a page that cannot be read is null. */
export const gameNotebookSchema = z.array(
  z.object({ area: gameAreaSchema, page: gameNotebookPageSchema.nullable() }),
);
export type GameNotebookView = z.infer<typeof gameNotebookSchema>;

/** The person rewords one fact (`says`) or removes it (no `says`), from the revision they saw. */
export const gameDecisionSchema = z.strictObject({
  area: gameAreaSchema,
  revision: z.number().int().positive(),
  id: gameAreaSchema,
  says: line.optional(),
  why: line.optional(),
});
export type GameDecision = z.infer<typeof gameDecisionSchema>;

/** Whether an area covers a file: it names the file, or a folder the file is in. */
export function coversFile(files: readonly string[], path: string): boolean {
  return files.some((file) => file === path || (file.endsWith("/") && path.startsWith(file)));
}
