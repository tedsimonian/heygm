import type { ImageGenerationRow, ImageGenerationView } from "@shared/imageGeneration";
import { type ContractChangeName, contractChange, listsChange } from "./contractChanges";

/**
 * Pictures on a Grok subscription (`grok-pictures.md`) and on an OpenRouter
 * balance (`openrouter-pictures.md`). A view from before a change reads the
 * Image generation list's row ids as a closed set, so the row it added would
 * leave its whole list unreadable there.
 */
export const GROK_PICTURES = contractChange("grok-pictures");
export const OPENROUTER_PICTURES = contractChange("openrouter-pictures");

/** The change that added each row after the first. */
const ROW_CHANGES: Partial<Record<ImageGenerationRow, ContractChangeName>> = {
  grok: GROK_PICTURES,
  openrouter: OPENROUTER_PICTURES,
};

const IMAGE_GENERATION_VIEWS = new Set([
  "gm:settings:image-generation:get",
  "gm:settings:image-generation:set",
]);

/** An answer as a view reads it: the Image generation list without the rows whose change the view lacks. */
export function pictureRowsFor(
  channel: string,
  value: unknown,
  changes: readonly string[] | null | undefined,
): unknown {
  if (!IMAGE_GENERATION_VIEWS.has(channel) || !value || typeof value !== "object") return value;
  const view = value as ImageGenerationView;
  if (!Array.isArray(view.rows)) return value;
  return {
    ...view,
    rows: view.rows.filter((row) => {
      const change = ROW_CHANGES[row.id];
      return !change || listsChange(changes, change);
    }),
  };
}
