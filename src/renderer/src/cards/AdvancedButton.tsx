import * as m from "@shared/i18n/messages.generated";
import { type AdvancedPlace, setAdvancedOpen } from "../app/advancedOpen";
import { useRestLabel } from "../design/core/restLabel";
import "./advancedPanel.css";

/**
 * The button that opens and closes the panel, on every card and job that has
 * one. `small`: its picture alone, where its words would take a row from the
 * card's body (`useFooterLift`); resting on it says them.
 */
export function AdvancedButton({
  place,
  open,
  small = false,
}: {
  place: AdvancedPlace;
  open: boolean;
  small?: boolean;
}) {
  const rest = useRestLabel(small ? m.cardAdvanced() : undefined);
  return (
    <button
      type="button"
      className="fm-advanced-button"
      data-advanced-button=""
      data-small={small ? "" : undefined}
      aria-expanded={open}
      aria-label={m.cardAdvanced()}
      onClick={() => setAdvancedOpen(place, !open)}
      {...rest}
    >
      <span>{m.cardAdvanced()}</span>
    </button>
  );
}
