import { z } from "zod";
import {
  STORY_LIMITS,
  storyBookSchema,
  storyBuildSchema,
  storyCheckedSchema,
  storyModelRefSchema,
  storyOnPurposeSchema,
  storyOutlineSchema,
  storyPageSaveSchema,
  storySavedSchema,
  storyShelfSchema,
  storySortedSchema,
  storyTasteAskSchema,
  storyTastedSchema,
  storyWriteAskSchema,
  storyWriterViewSchema,
  storyWrittenSchema,
} from "../story/types";
import { type ChannelDeclaration, okSchema } from "./common";

const id = z.string().min(1).max(80);
const revision = z.number().int().min(0);

/** The Story screen (docs/story.md): a project's pages, the person's approvals and the writing model. */
export const storyChannels = {
  "gm:story:shelf": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: storyShelfSchema,
  },
  "gm:story:book": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([id]),
    response: storyBookSchema,
  },
  "gm:story:outline:save": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.object({ projectId: id, outline: storyOutlineSchema, revision })]),
    response: storySavedSchema,
  },
  "gm:story:page:save": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([storyPageSaveSchema]),
    response: storySavedSchema,
  },
  /** The person's approval of the draft at `revision`: what helpers read from now on. */
  "gm:story:page:approve": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.object({ pageId: id, revision })]),
    response: storySavedSchema,
  },
  /** The person wants these pages in the game: each draft is approved as they were shown it. */
  "gm:story:pages:build": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([storyBuildSchema]),
    response: z.object({ saved: z.boolean() }),
  },
  "gm:story:page:remove": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.object({ pageId: id, removed: z.boolean() })]),
    response: okSchema,
  },
  "gm:story:suggestion:answer": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.object({ suggestionId: id, use: z.boolean() })]),
    response: z.object({ pageId: id.nullable() }),
  },
  /** Asks the writing model; what it writes waits as a suggestion. */
  "gm:story:write": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([storyWriteAskSchema, z.string().min(1).max(STORY_LIMITS.title)]),
    response: storyWrittenSchema,
  },
  /** Asks the writing model whether a page clashes with the approved pages it touches. */
  "gm:story:check": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([id]),
    response: storyCheckedSchema,
  },
  /** Asks the writing model what a page's words hold to keep true or to find; each waits as a suggestion. */
  "gm:story:sort": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([id]),
    response: storySortedSchema,
  },
  /** Asks several models for the same short moment, so the person can pick a voice without the names. */
  "gm:story:taste": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([storyTasteAskSchema]),
    response: storyTastedSchema,
  },
  "gm:story:on-purpose": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.object({ projectId: id, said: storyOnPurposeSchema })]),
    response: okSchema,
  },
  "gm:story:writer:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: storyWriterViewSchema,
  },
  /** The model that writes stories, or null to let HeyGM pick. */
  "gm:story:writer:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([storyModelRefSchema.nullable()]),
    response: storyWriterViewSchema,
  },
} as const satisfies Record<string, ChannelDeclaration>;
