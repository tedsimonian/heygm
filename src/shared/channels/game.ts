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
import { GAME_PITCH_MAX, GAME_WAYS } from "../game/answers";
import { gameBillsSchema } from "../game/bills";
import { gameDiarySchema } from "../game/diary";
import { gameDecisionSchema, gameNotebookSchema } from "../game/notebook";
import { freshAskSchema, freshChoiceSchema } from "../game/ownAnswers";
import { gameMemoryChangeSchema, gameMemorySchema } from "../game/pastChoices";
import {
  artFolderSchema,
  foundGameSchema,
  gameListingSchema,
  gameNameSchema,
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
  "gm:game:list": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(gameListingSchema),
  },
  "gm:game:open": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: gameViewSchema,
  },
  "gm:game:start": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, gameStartSchema]),
    response: gameViewSchema,
  },
  "gm:game:change": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, pathChangeSchema]),
    response: gameViewSchema,
  },
  "gm:game:memory": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: gameMemorySchema,
  },
  "gm:game:remember": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([gameMemoryChangeSchema]),
    response: gameMemorySchema,
  },
  "gm:game:notebook": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: gameNotebookSchema,
  },
  "gm:game:decide": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, gameDecisionSchema]),
    response: gameNotebookSchema,
  },
  // Starts work on the GM's computer, so every window of the home may ask.
  "gm:game:first-version": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: z.strictObject({ taskId: z.string() }),
  },
  "gm:game:small-change": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().trim().min(1).max(4_000)]),
    response: z.strictObject({ taskId: z.string() }),
  },
  "gm:game:fix-note": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(40)]),
    response: gameViewSchema,
  },
  // What each game's finished work cost (docs/game-path.md, "The cost comes first").
  "gm:game:bills": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(gameBillsSchema),
  },
  // How each round of building went (docs/game-path.md, "How a round went").
  "gm:game:rounds": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(gameRoundsSchema),
  },
  "gm:game:round-answer": {
    effect: "change",
    surface: "core",
    reach: "views",
    /** The game, the round its card is about, and whether a helper adds the check. */
    request: z.tuple([repoId, z.number().int().positive(), z.boolean()]),
    response: gameViewSchema,
  },
  // What players said, gathered on the GM's computer from the places the person chose.
  "gm:game:mail": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: playerMailViewSchema,
  },
  "gm:game:mail-save": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, playerMailSetupSchema.nullable()]),
    response: playerMailViewSchema,
  },
  "gm:game:mail-gather": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, placeAnswerSchema.nullable()]),
    response: playerMailViewSchema,
  },
  // The game opens on the GM's own computer, so only its own window asks.
  // A game is named by its folder's id, or by the project id a task carries.
  "gm:game:play": {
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
  "gm:game:playable": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([repoId, z.string().max(64).nullable()]),
    response: z.boolean(),
  },
  // Costs a little of the person's subscription, so only their press asks.
  "gm:game:fresh-choices": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, freshAskSchema]),
    response: z.array(freshChoiceSchema),
  },
  // Costs a few words of the person's subscription, once for each idea they are about to start.
  "gm:game:name": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().trim().min(1).max(GAME_PITCH_MAX)]),
    response: gameNameSchema.nullable(),
  },
  "gm:game:look": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([z.string().min(1).max(4096)]),
    response: foundGameSchema,
  },
  "gm:game:look-art": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([z.string().min(1).max(4096)]),
    response: artFolderSchema,
  },
  "gm:game:picture": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(200)]),
    /** The file, base64. */
    response: z.strictObject({ type: z.string(), data: z.base64() }).nullable(),
  },
  "gm:game:diaries": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(gameDiarySchema),
  },
  "gm:game:diary-picture": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().min(1).max(64), z.number().int()]),
    /** A PNG, base64; null once a newer picture took its place. */
    response: z.base64().nullable(),
  },
  // A path is on the GM's own computer, so only its own window asks. A
  // pasted screenshot has no path, so it comes whole.
  "gm:game:add-picture": {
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
  "gm:game:editors": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(editorListingSchema),
  },
  "gm:game:editor": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, editorIdSchema]),
    response: editorViewSchema,
  },
  "gm:game:editor-save": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([editorSaveSchema]),
    response: editorSavedSchema,
  },
  "gm:game:editor-picture": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(300)]),
    response: z.string().nullable(),
  },
  // The game's own page running in its editor: the window's process opens a run
  // and serves it, asking the game's computer for the files and the changes.
  "gm:game:editor-run": {
    effect: "change",
    surface: "host",
    request: z.tuple([gameRunAskSchema]),
    response: gameRunSchema.nullable(),
  },
  "gm:game:editor-run-close": {
    effect: "change",
    surface: "host",
    request: z.tuple([z.string().regex(GAME_RUN_ID)]),
    response: z.object({ ok: z.literal(true) }),
  },
  "gm:game:editor-run-files": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([gameRunAskSchema]),
    response: gameRunFilesSchema.nullable(),
  },
  "gm:game:page-file": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(1000), z.number().int().nonnegative()]),
    response: gamePieceSchema.nullable(),
  },
} as const satisfies Record<string, ChannelDeclaration>;
