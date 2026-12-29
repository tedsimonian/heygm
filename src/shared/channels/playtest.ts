import { z } from "zod";
import { engineIdSchema } from "../engines";
import { playtestAnswerSchema, playtestViewSchema } from "../playtest";
import type { ChannelDeclaration } from "./common";

/** Game tests on the first mate's computer (docs/playtest.md): each answer is the whole view. */
export const playtestChannels = {
  "inf:playtest:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: playtestViewSchema,
  },
  // Yes looks for engines again each time; no forgets what was found.
  "inf:playtest:look": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.boolean()]),
    response: playtestViewSchema,
  },
  "inf:playtest:judge": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.boolean()]),
    response: playtestViewSchema,
  },
  "inf:playtest:place": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([engineIdSchema, z.string().min(1).max(4_096).nullable()]),
    response: playtestViewSchema,
  },
  "inf:playtest:answer": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().min(1).max(64), playtestAnswerSchema]),
    response: playtestViewSchema,
  },
  "inf:playtest:forget": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().min(1).max(4_096)]),
    response: playtestViewSchema,
  },
} as const satisfies Record<string, ChannelDeclaration>;
