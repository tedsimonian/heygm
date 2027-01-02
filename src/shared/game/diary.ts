import { z } from "zod";

/** One picture HeyGM took of a game that ran; its bytes are asked for by `id`. */
export const gameShotSchema = z.strictObject({ id: z.number().int(), at: z.number() });
export type GameShot = z.infer<typeof gameShotSchema>;

/** The pictures of one job's game while it is built (docs/game-path.md, "The picture diary"). */
export const gameDiarySchema = z.strictObject({
  taskId: z.string(),
  /** The project the job works in, by which its game is named. */
  repoId: z.string().nullable(),
  /** When the work these pictures belong to began. */
  since: z.number(),
  /** Oldest first; empty while the first version does not run yet. */
  shots: z.array(gameShotSchema),
  /** The person wants pictures, and their Mac still has to let HeyGM take them. */
  systemAsks: z.literal(true).optional(),
  /** A picture is being taken right now. */
  taking: z.literal(true).optional(),
});
export type GameDiary = z.infer<typeof gameDiarySchema>;
