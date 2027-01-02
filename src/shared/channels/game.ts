import { z } from "zod";
import {
  editorIdSchema,
  editorListingSchema,
  editorSavedSchema,
  editorSaveSchema,
  editorViewSchema,
} from "../editors/editor";
import {
  GAME_RUN_ID,
  gamePieceSchema,
  gameRunAskSchema,
  gameRunFilesSchema,
  gameRunSchema,
} from "../editors/gamePage";
import { GAME_WAYS } from "../game/answers";
import { gameDiarySchema } from "../game/diary";
import { gameDecisionSchema, gameNotebookSchema } from "../game/notebook";
import { freshAskSchema, freshChoiceSchema } from "../game/ownAnswers";
import { gameMemoryChangeSchema, gameMemorySchema } from "../game/pastChoices";
import {
  artFolderSchema,
  foundGameSchema,
  gameListingSchema,
  gameStartSchema,
  gameViewSchema,
  PATH_STEPS,
  pastedFileSchema,
  pathChangeSchema,
} from "../game/path";
import {
  placeAnswerSchema,
  playerMailSetupSchema,
  playerMailViewSchema,
} from "../game/playerPlaces";
import { gameRoundsSchema } from "../game/rounds";
import type { ChannelDeclaration } from "./common";

const repoId = z.string().min(1).max(64);

/** The path from an idea to a finished game (docs/game-path.md). */
export const gameChannels = {
  "inf:game:list": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(gameListingSchema),
  },
  "inf:game:open": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: gameViewSchema,
  },
  "inf:game:start": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, gameStartSchema]),
    response: gameViewSchema,
  },
  "inf:game:change": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, pathChangeSchema]),
    response: gameViewSchema,
  },
  "inf:game:memory": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: gameMemorySchema,
  },
  "inf:game:remember": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([gameMemoryChangeSchema]),
    response: gameMemorySchema,
  },
  "inf:game:notebook": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: gameNotebookSchema,
  },
  "inf:game:decide": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, gameDecisionSchema]),
    response: gameNotebookSchema,
  },
  // Starts work on the first mate's computer, so every window of the home may ask.
  "inf:game:first-version": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: z.strictObject({ taskId: z.string() }),
  },
  "inf:game:small-change": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().trim().min(1).max(4_000)]),
    response: z.strictObject({ taskId: z.string() }),
  },
  "inf:game:fix-note": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(40)]),
    response: gameViewSchema,
  },
  // How each round of building went (docs/game-path.md, "How a round went").
  "inf:game:rounds": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(gameRoundsSchema),
  },
  "inf:game:round-answer": {
    effect: "change",
    surface: "core",
    reach: "views",
    /** The game, the round its card is about, and whether a helper adds the check. */
    request: z.tuple([repoId, z.number().int().positive(), z.boolean()]),
    response: gameViewSchema,
  },
  // What players said, gathered on the first mate's computer from the places the person chose.
  "inf:game:mail": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: playerMailViewSchema,
  },
  "inf:game:mail-save": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, playerMailSetupSchema.nullable()]),
    response: playerMailViewSchema,
  },
  "inf:game:mail-gather": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, placeAnswerSchema.nullable()]),
    response: playerMailViewSchema,
  },
  // The game opens on the first mate's own computer, so only its own window asks.
  // A game is named by its folder's id, or by the project id a task carries.
  "inf:game:play": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([
      repoId,
      z.strictObject({
        step: z.enum(PATH_STEPS).optional(),
        taskId: z.string().max(64).optional(),
      }),
    ]),
    response: gameViewSchema.nullable(),
  },
  "inf:game:playable": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([repoId, z.string().max(64).nullable()]),
    response: z.boolean(),
  },
  // Costs a little of the person's subscription, so only their press asks.
  "inf:game:fresh-choices": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, freshAskSchema]),
    response: z.array(freshChoiceSchema),
  },
  "inf:game:look": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([z.string().min(1).max(4096)]),
    response: foundGameSchema,
  },
  "inf:game:look-art": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([z.string().min(1).max(4096)]),
    response: artFolderSchema,
  },
  "inf:game:picture": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(200)]),
    /** The file, base64. */
    response: z.strictObject({ type: z.string(), data: z.base64() }).nullable(),
  },
  "inf:game:diaries": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(gameDiarySchema),
  },
  "inf:game:diary-picture": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().min(1).max(64), z.number().int()]),
    /** A PNG, base64; null once a newer picture took its place. */
    response: z.base64().nullable(),
  },
  // A path is on the first mate's own computer, so only its own window asks. A
  // pasted screenshot has no path, so it comes whole.
  "inf:game:add-picture": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([
      repoId,
      z.union([z.string().min(1).max(4096), pastedFileSchema]),
      z.boolean(),
    ]),
    response: gameViewSchema,
  },
  // The editors helpers make for a game's own systems (docs/game-editors.md).
  "inf:game:editors": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(editorListingSchema),
  },
  "inf:game:editor": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, editorIdSchema]),
    response: editorViewSchema,
  },
  "inf:game:editor-save": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([editorSaveSchema]),
    response: editorSavedSchema,
  },
  "inf:game:editor-picture": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(300)]),
    response: z.string().nullable(),
  },
  // The game's own page running in its editor: the window's process opens a run
  // and serves it, asking the game's computer for the files and the changes.
  "inf:game:editor-run": {
    effect: "change",
    surface: "host",
    request: z.tuple([gameRunAskSchema]),
    response: gameRunSchema.nullable(),
  },
  "inf:game:editor-run-close": {
    effect: "change",
    surface: "host",
    request: z.tuple([z.string().regex(GAME_RUN_ID)]),
    response: z.object({ ok: z.literal(true) }),
  },
  "inf:game:editor-run-files": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([gameRunAskSchema]),
    response: gameRunFilesSchema.nullable(),
  },
  "inf:game:page-file": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(1000), z.number().int().nonnegative()]),
    response: gamePieceSchema.nullable(),
  },
} as const satisfies Record<string, ChannelDeclaration>;
