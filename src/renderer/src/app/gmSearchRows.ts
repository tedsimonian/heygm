import { type GmsView, switches } from "@shared/gms";
import * as m from "@shared/i18n/messages.generated";
import { reachWords } from "../devices/GmSwitcher";
import { commandMatches } from "./commandRows";

/** Command search's row for one kept GM (docs/keyboard.md, `gms.open`). */
export type GmSearchRow = {
  gmId: string;
  label: string;
  context: string;
  refusal: string | null;
};

/**
 * Show your GM on each computer this one keeps a GM of,
 * while more than one is kept, found by its computer's name; the shown one
 * says it is shown already.
 */
export function gmSearchRows(view: GmsView | null, query: string): GmSearchRow[] {
  if (!view || !switches(view)) return [];
  return view.rows.flatMap((row) => {
    const label = m.commandGmsShow({ name: row.name });
    if (!commandMatches(label, query, [row.name, m.commandGmsOpenWords()])) return [];
    return [
      {
        gmId: row.id,
        label,
        context: reachWords(row),
        refusal:
          row.id === view.shown
            ? m.refuseGmShownNow()
            : row.reach === "cannot-control"
              ? m.refuseGmCannotControl()
              : null,
      },
    ];
  });
}
