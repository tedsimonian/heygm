import type { StepCheck } from "@shared/game/path";

/** A check's mark by shape as well as color: a tick, an empty ring, or a dashed ring. */
export function CheckMark({ result }: { result: StepCheck["result"] }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 22 22"
      fill="none"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="fm-game-check"
      data-result={result}
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="9" strokeDasharray={result === "untested" ? "3 4" : undefined} />
      {result === "passed" && <path d="m7 11.5 2.8 2.8L15 8.5" />}
    </svg>
  );
}
