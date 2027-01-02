import { joinEditorChanges } from "../game/editorWakes";
import type { StudioCore } from "./studioCore";
import { isGameNotice } from "./studioFacts";
import type { WakeFacts } from "./wakes";

/**
 * A change in the game around a helper that is not in a turn costs no turn
 * of its own: it waits on the lane for the next one (`isStandingNotice`),
 * or until the work may go into the game (`StudioFacts.hearsGameNow`), and a
 * person's saves of one editor wait as one notice. Nothing where the notice
 * goes to the helper now; `row` is the new inbox row, absent where an
 * earlier one took the change in.
 */
export function keptGameNotice(core: StudioCore, taskId: string, facts: WakeFacts | undefined) {
  if (!isGameNotice(facts) || core.tasks.get(taskId)?.turn.running) return undefined;
  if (core.facts.hearsGameNow(taskId, facts)) return undefined;
  const { inbox } = core.options;
  if (facts.kind === "editor-changed")
    for (const row of inbox.allFor(taskId))
      if (row.facts?.kind === "editor-changed" && row.facts.editor === facts.editor) {
        inbox.revise(row.id, { facts: joinEditorChanges(row.facts, facts) });
        return {};
      }
  return { row: inbox.enqueue(taskId, { facts }) };
}
