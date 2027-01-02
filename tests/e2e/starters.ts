import { OPENAI_CODEX_MODELS } from "@earendil-works/pi-ai/providers/openai-codex.models";
import { XAI_MODELS } from "@earendil-works/pi-ai/providers/xai.models";
import { CLAUDE_MODELS } from "../../src/core/claude/claudeModels";
import { newestStarters } from "../../src/shared/modelListing";
import { type Slot, STARTER_SLOTS } from "../../src/shared/modelSlots";

/** What a journey's app serves for a provider whose catalog is Pi's bundled one (PI_OFFLINE). */
const BUNDLED: Readonly<Record<string, readonly string[]>> = {
  "openai-codex": Object.keys(OPENAI_CODEX_MODELS),
  xai: Object.keys(XAI_MODELS),
};

/**
 * The model id a provider starts in a slot: the newest bundled generation
 * of its starter row (`newestStarters`), and the row itself for a provider
 * whose list a journey's stand-in answers, such as Claude's. So a spec that needs "Claude's medium model" names the slot and follows
 * the map when a provider ships a new model, never a pinned id. The catalog
 * specs (model-lists, decision-models) keep their ids: there the catalog is
 * the subject.
 */
export function starterFor(provider: string, slot: Slot): string {
  const served = BUNDLED[provider] ?? Object.keys(STARTER_SLOTS[provider] ?? {});
  const entry = [...newestStarters(provider, served)].find(([, slots]) => slots.includes(slot));
  if (!entry) throw new Error(`No starter model for ${provider} in the ${slot} slot`);
  return entry[0];
}

export function claudeStarter(slot: Slot): { id: string; name: string } {
  const id = starterFor("anthropic-claude", slot);
  const model = CLAUDE_MODELS.find((row) => row.id === id);
  if (!model) throw new Error(`Claude starter ${id} is not in the shipped catalog`);
  return model;
}
