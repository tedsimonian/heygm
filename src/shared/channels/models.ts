import { z } from "zod";
import { localOrchestratorSettingSchema, localOrchestratorViewSchema } from "../localOrchestrator";
import { modelCheckSchema } from "../modelCheck";
import { modelSlotsViewSchema, reasoningChoiceSchema, slotSchema } from "../modelSlots";
import {
  modelsCatalogViewSchema,
  piModelRefViewSchema,
  quotaSnapshotViewSchema,
  routingSettingsSchema,
} from "../quota";
import { studioSpeedSchema } from "../studioSpeed";
import type { ChannelDeclaration } from "./common";

/** The GM's account and model, quota, routing and the models helpers use. */
export const modelChannels = {
  "gm:settings:gm-account:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.string().nullable(),
  },
  "gm:settings:gm-account:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().nullable()]),
    response: z.string().nullable(),
  },
  "gm:quota:snapshot": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: quotaSnapshotViewSchema.nullable(),
  },
  "gm:quota:refresh": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: quotaSnapshotViewSchema.nullable(),
  },
  // The person opened Subscriptions: an allowance read only on a press is
  // read now (docs/quota.md).
  "gm:quota:opened": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: quotaSnapshotViewSchema.nullable(),
  },
  // Check for new models on one account's row: its model list read now,
  // with no model turn (docs/model-lists.md, "Checking one account now").
  // A last element names the computer that runs work whose own account it
  // is (`model-check-on-computers`).
  "gm:models:check": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string().min(1).max(200), z.string().min(1).max(64).optional()]),
    response: modelCheckSchema,
  },
  "gm:quota:models": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: modelsCatalogViewSchema.nullable(),
  },
  "gm:settings:routing:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: routingSettingsSchema,
  },
  "gm:settings:routing:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([routingSettingsSchema]),
    response: routingSettingsSchema,
  },
  "gm:settings:gm-model:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: piModelRefViewSchema.nullable(),
  },
  "gm:settings:gm-model:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([piModelRefViewSchema.nullable()]),
    response: piModelRefViewSchema.nullable(),
  },
  // The dev-only local seat (roadmap 1.7): a packaged build answers
  // `available: false` and refuses the write; docs/local-orchestrator.md.
  "gm:settings:local-orchestrator:get": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: localOrchestratorViewSchema,
  },
  "gm:settings:local-orchestrator:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([localOrchestratorSettingSchema]),
    response: localOrchestratorViewSchema,
  },
  "gm:models:available": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: z.array(piModelRefViewSchema),
  },
  "gm:models:slots": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: modelSlotsViewSchema,
  },
  "gm:models:slots:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    /** key, slot, on - adds or removes one slot from an offering's membership. */
    request: z.tuple([z.string(), slotSchema, z.boolean()]),
    response: modelSlotsViewSchema,
  },
  "gm:models:speed:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string(), studioSpeedSchema]),
    response: modelSlotsViewSchema,
  },
  "gm:models:reasoning:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string(), slotSchema, reasoningChoiceSchema.nullable()]),
    response: modelSlotsViewSchema,
  },
  /**
   * Chooses OpenAI's Persistent reasoning for one offering in one level
   * (docs/model-lists.md, "Persistent"): saved as Max with a Persistent mark,
   * refused where no account's list offers it.
   */
  "gm:models:reasoning:persistent:set": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.tuple([z.string(), slotSchema]),
    response: modelSlotsViewSchema,
  },
  "gm:models:slots:reset": {
    effect: "change",
    surface: "core",
    reach: "views",
    request: z.union([z.tuple([]), z.tuple([z.string()])]),
    response: modelSlotsViewSchema,
  },
} as const satisfies Record<string, ChannelDeclaration>;
