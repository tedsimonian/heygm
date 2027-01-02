import * as m from "@shared/i18n/messages.generated";
import type React from "react";
import { Button } from "./Button";
import { IconButton } from "./IconButton";

/**
 * The small bar of a view the person can zoom and drag, such as the studio's
 * board or an editor's map (design skill `components/core/ViewControls.prompt.md`).
 * It shows only once the view left its rest, so a view nobody moved stays bare.
 */
export function ViewControls({
  moved,
  onZoom,
  onReset,
  canZoomIn = true,
  canZoomOut = true,
  style,
}: {
  /** Whether the view stands anywhere but at rest. */
  moved: boolean;
  /** One step closer (1) or further away (-1), kept on the view's middle. */
  onZoom: (step: 1 | -1) => void;
  onReset: () => void;
  canZoomIn?: boolean;
  canZoomOut?: boolean;
  style?: React.CSSProperties;
}) {
  if (!moved) return null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields, and these move a view
    <div role="group" aria-label={m.uiView()} className="gm-view-controls" style={style}>
      <IconButton label={m.uiViewZoomOut()} disabled={!canZoomOut} onClick={() => onZoom(-1)}>
        <Sign />
      </IconButton>
      <IconButton label={m.uiViewZoomIn()} disabled={!canZoomIn} onClick={() => onZoom(1)}>
        <Sign plus />
      </IconButton>
      <Button variant="ghost" size="sm" onClick={onReset}>
        {m.uiViewReset()}
      </Button>
    </div>
  );
}

function Sign({ plus = false }: { plus?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      {plus && <path d="M12 5v14" />}
    </svg>
  );
}
