import { CONSOLE_EYES, CONSOLE_GRID, CONSOLE_SHELL } from "../design/core/consoleMark";

/**
 * The mark the Wrapped picture carries (`wrappedDraw.ts`, `mark`) at 16 px,
 * for Wrapped's doors (docs/usage.md, "The December door"): the GM's console,
 * in the color of the text around it.
 */
export function WrappedMark({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${CONSOLE_GRID} ${CONSOLE_GRID}`}
      fill="currentColor"
      shapeRendering="crispEdges"
      aria-hidden="true"
      data-wrapped-mark=""
    >
      <path d={CONSOLE_SHELL} opacity={0.7} />
      <path d={CONSOLE_EYES} />
    </svg>
  );
}
