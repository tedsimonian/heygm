/**
 * In a game, whoever files work says which area it belongs to (docs/studio-stage.md,
 * "Who stands where"). A model leaves an optional fact out, and work that names
 * no area stands at Code with a helper that has no name, so the filing is
 * refused with the areas to choose from. The host judges no choice, only that
 * one is made.
 */

import { WORK_AREA_RULE, workAreaOf } from "@shared/workAreas";
import type { StudioSupervisorOptions } from "./studioSupervisorOptions";

type Options = Pick<StudioSupervisorOptions, "tasks" | "gameNotebook">;

/**
 * Why work the GM files cannot stand yet, or undefined. Work outside a game
 * names none, a review stands at Tests, and another try of a task keeps the
 * area that task has.
 */
export function unnamedAreaRefusal(
  { tasks, gameNotebook }: Options,
  work: {
    repoId?: string | undefined;
    parent?: string | undefined;
    shape?: { area?: string | undefined; review_of?: string; escalate_from?: string } | undefined;
  },
): string | undefined {
  const { shape } = work;
  if (workAreaOf(shape?.area) || shape?.review_of) return undefined;
  const named = (ref: string | undefined) => (ref ? tasks.resolve(ref.trim()) : undefined);
  if (named(shape?.escalate_from)?.shape?.area) return undefined;
  const repoId = work.repoId ?? named(work.parent)?.repoId;
  if (!repoId || !gameNotebook?.isGame(repoId)) return undefined;
  // i18n-exempt: served only to the GM that files the work
  return `This project is a game and the call names no area. Call again with area. ${WORK_AREA_RULE}`;
}
