import { z } from "zod";
import {
  knowledgeCollectionsSchema,
  knowledgeConceptsArgsSchema,
  knowledgeConceptsSchema,
  knowledgeDirectionArgsSchema,
  knowledgeDirectionChangedSchema,
  knowledgeDirectionChangeSchema,
  knowledgeDirectionReadSchema,
  knowledgeDirectionsArgsSchema,
  knowledgeDirectionsSchema,
  knowledgeEntryArgsSchema,
  knowledgeEntryReadSchema,
  knowledgeFindingsArgsSchema,
  knowledgeFindingsSchema,
  knowledgeGraphArgsSchema,
  knowledgeGraphSchema,
  knowledgeRefsArgsSchema,
  knowledgeRefsSchema,
  knowledgeUsesArgsSchema,
  knowledgeUsesSchema,
} from "../knowledge";
import type { ChannelDeclaration } from "./common";

/** Knowledge: its collections, graph, entries, directions and uses (docs/knowledge.md). */
export const knowledgeChannels = {
  // Knowledge (docs/knowledge.md, "The browser"): whether this build keeps
  // it and whether there is any to show (`held`: an entry, or a collection
  // that cannot be read), which the window asks before it registers the
  // Knowledge panel, and the browser's reads, scoped as GM's are.
  // Every build answers them, to this computer's window and to a view
  // (`DEVICES_FROM_A_VIEW`).
  "gm:knowledge:enabled": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.object({ enabled: z.boolean(), held: z.boolean() }),
  },
  "gm:knowledge:collections": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: knowledgeCollectionsSchema,
  },
  "gm:knowledge:graph": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeGraphArgsSchema]),
    response: knowledgeGraphSchema,
  },
  "gm:knowledge:concepts": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeConceptsArgsSchema]),
    response: knowledgeConceptsSchema,
  },
  "gm:knowledge:findings": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeFindingsArgsSchema]),
    response: knowledgeFindingsSchema,
  },
  "gm:knowledge:entry": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeEntryArgsSchema]),
    response: knowledgeEntryReadSchema,
  },
  // With no arguments, every scope's first page: the catalog's `direction`
  // line reads its current value so.
  "gm:knowledge:directions": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeDirectionsArgsSchema.optional()]),
    response: knowledgeDirectionsSchema,
  },
  "gm:knowledge:direction": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeDirectionArgsSchema]),
    response: knowledgeDirectionReadSchema,
  },
  // One change to a standing direction, the app action catalog's
  // `direction` line (src/shared/actions.ts): the person's window and the
  // GM's app_change ask it alike (docs/knowledge.md, "Directions are
  // the GM's to keep").
  "gm:knowledge:direction:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeDirectionChangeSchema]),
    response: knowledgeDirectionChangedSchema,
  },

  // The entries a card body names, for its references, and what one task's
  // work declared it used, for its record (docs/knowledge.md, "References in
  // an answer" and "Knowledge used on a task"): scoped and refused as the
  // browser's reads are.
  "gm:knowledge:refs": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeRefsArgsSchema]),
    response: knowledgeRefsSchema,
  },
  "gm:knowledge:uses": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([knowledgeUsesArgsSchema]),
    response: knowledgeUsesSchema,
  },
} as const satisfies Record<string, ChannelDeclaration>;
