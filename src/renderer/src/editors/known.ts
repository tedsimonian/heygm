import type { Editor, EditorData } from "@shared/editors/editor";
import { nameAt, namesIn } from "@shared/editors/links";

/** What the games' records are called, so one that was removed can still be named. */
const known = new Map<string, string>();

export function knowNames(repoId: string, editor: Editor, data: EditorData): void {
  for (const { at, name } of namesIn(editor, data)) known.set(`${repoId}${at}`, name);
}
/** The name of a record, still there or not, by its list (`sourceOf`) and its id. */
export const knownName = (repoId: string, source: string, id: string): string | undefined =>
  known.get(`${repoId}${nameAt(source, id)}`);
