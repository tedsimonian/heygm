import { z } from "zod";
import { APP_GAME_SCHEME } from "../csp";
import { editorIdSchema } from "./editor";

/**
 * The person's own web game running inside its editor (docs/game-editors.md,
 * "The running game"): its files as they are, with the numbers on the screen
 * in place of the saved ones. Each run is a host of its own under the game
 * scheme, minted by the window's process and forgotten when the editor is left.
 */

/** A run's id, which is its host: 32 lowercase hex. */
export const GAME_RUN_ID = /^[0-9a-f]{32}$/;
export const gameRunUrl = (id: string): string => `${APP_GAME_SCHEME}://${id}/`;

export const gameRunAskSchema = z.strictObject({
  repoId: z.string().min(1).max(64),
  id: editorIdSchema,
  /** The numbers on the screen, by the editor's own names for the files. */
  data: z.record(z.string(), z.json()),
});
export type GameRunAsk = z.infer<typeof gameRunAskSchema>;

/** The files of the game that the unsaved numbers change, by their path beside the page. */
export const gameRunFilesSchema = z.record(z.string(), z.string());
export type GameRunFiles = z.infer<typeof gameRunFilesSchema>;

export const gameRunSchema = z.strictObject({ id: z.string().regex(GAME_RUN_ID), url: z.string() });
export type GameRun = z.infer<typeof gameRunSchema>;

/** One piece of a file beside the game's page. */
export const GAME_PIECE_BYTES = 1024 * 1024;
export const gamePieceSchema = z.strictObject({
  data: z.base64(),
  /** The whole file's size. */
  bytes: z.number().int().nonnegative(),
});
export type GamePiece = z.infer<typeof gamePieceSchema>;

/** What the page tells its editor: it drew, or what it threw before it did. */
export const gameRunSaysSchema = z.discriminatedUnion("heygmGame", [
  z.object({ heygmGame: z.literal("drew") }),
  z.object({ heygmGame: z.literal("broke"), why: z.string().max(300) }),
]);
