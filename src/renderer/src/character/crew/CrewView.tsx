import * as m from "@shared/i18n/messages.generated";
import { IconButton } from "../../design/core/IconButton";

// The board's view controls, in the corner of its room once the view has
// moved: back to the whole board, further, and closer. With one of them
// focused the arrow keys move the board (./sceneCameraInput.ts).

const icon = (d: string) => (
  <svg
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={d} />
  </svg>
);
const OUT = icon("M5 12h14");
const IN = icon("M5 12h14M12 5v14");
const WHOLE = icon("M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5");

/** What the view can still do. */
export type ViewState = { moved: boolean; canZoomIn: boolean; canZoomOut: boolean };
export const WHOLE_VIEW: ViewState = { moved: false, canZoomIn: true, canZoomOut: false };

export function CrewView({
  moved,
  canZoomIn,
  canZoomOut,
  onZoom,
  onReset,
}: ViewState & { onZoom: (way: 1 | -1) => void; onReset: () => void }) {
  if (!moved) return null;
  return (
    <fieldset className="fm-crew-view" data-crew-view="" aria-label={m.crewViewControls()}>
      <IconButton size={30} label={m.crewViewReset()} onClick={onReset}>
        {WHOLE}
      </IconButton>
      <IconButton
        size={30}
        label={m.uiFileViewerZoomOut()}
        off={!canZoomOut}
        onClick={() => onZoom(-1)}
      >
        {OUT}
      </IconButton>
      <IconButton
        size={30}
        label={m.uiFileViewerZoomIn()}
        off={!canZoomIn}
        onClick={() => onZoom(1)}
      >
        {IN}
      </IconButton>
    </fieldset>
  );
}
