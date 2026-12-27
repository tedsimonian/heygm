import { z } from "zod";
import {
  boardIdSchema,
  boardListingSchema,
  boardSavedSchema,
  boardSaveSchema,
  boardViewSchema,
} from "../boards/board";
import { GAME_WAYS } from "../game/answers";
import { gameMemoryChangeSchema, gameMemorySchema } from "../game/pastChoices";
import { gameListingSchema, gameNameSchema, gameViewSchema, pathChangeSchema } from "../game/path";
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
    request: z.tuple([repoId, z.strictObject({ name: gameNameSchema, way: z.enum(GAME_WAYS) })]),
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
  // Starts work on the first mate's computer, so every window of the home may ask.
  "inf:game:first-version": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId]),
    response: z.strictObject({ taskId: z.string() }),
  },
  // The path is on the first mate's own computer, so only its own window asks.
  "inf:game:add-picture": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([repoId, z.string().min(1).max(4096), z.boolean()]),
    response: gameViewSchema,
  },
  // The boards helpers make for a game's own systems (docs/game-boards.md).
  "inf:game:boards": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(boardListingSchema),
  },
  "inf:game:board": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, boardIdSchema]),
    response: boardViewSchema,
  },
  "inf:game:board-save": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([boardSaveSchema]),
    response: boardSavedSchema,
  },
  "inf:game:board-done": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, boardIdSchema]),
    response: z.null(),
  },
  "inf:game:board-picture": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([repoId, z.string().min(1).max(300)]),
    response: z.string().nullable(),
  },
} as const satisfies Record<string, ChannelDeclaration>;
