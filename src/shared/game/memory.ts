import { z } from "zod";

/**
 * One page of a game's memory (docs/game-memory.md): `.heygm/memory/<area>.json`
 * in the game's own folder. An area is a part of this very game, such as
 * combat or saving, in its own words.
 */

export const GAME_MEMORY_FOLDER = ".heygm/memory";
export const GAME_MEMORY_LIMITS = { facts: 40, says: 400, files: 40, areas: 60 } as const;

export const gameAreaSchema = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(40);

const line = z.string().trim().min(1).max(GAME_MEMORY_LIMITS.says);

export const gameFactSchema = z.object({
  id: gameAreaSchema,
  says: line,
  why: line.optional(),
  /** Whether the person decided it, or a helper did while building. */
  from: z.enum(["person", "helper"]),
  /** The key of the task that wrote it. */
  task: z.string().max(100),
  at: z.string().max(40),
});
export type GameFact = z.infer<typeof gameFactSchema>;

export const gameMemoryPageSchema = z.object({
  version: z.literal(1),
  revision: z.number().int().positive(),
  /** The game's files this area covers, from its root; one ending in / is a whole folder. */
  files: z.array(z.string().min(1).max(300)).max(GAME_MEMORY_LIMITS.files),
  facts: z.array(gameFactSchema).max(GAME_MEMORY_LIMITS.facts),
});
export type GameMemoryPage = z.infer<typeof gameMemoryPageSchema>;

/** Whether an area covers a file: it names the file, or a folder the file is in. */
export function coversFile(files: readonly string[], path: string): boolean {
  return files.some((file) => file === path || (file.endsWith("/") && path.startsWith(file)));
}
