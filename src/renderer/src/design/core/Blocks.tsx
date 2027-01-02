import "./blocks.css";

/**
 * How far a long job is, as a row of blocks (design skill
 * `components/core/Blocks`): each lights once, from the start edge, and the
 * row is full only when the job is done. Words beside it say the step.
 */
export function Blocks({
  value,
  of,
  label,
  words,
}: {
  /** How many are lit. */
  value: number;
  /** How many there are. */
  of: number;
  /** What the job is. */
  label: string;
  /** The step it is on, read out instead of a number. */
  words?: string;
}) {
  return (
    <div
      className="gm-blocks"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={of}
      aria-valuenow={value}
      aria-valuetext={words}
    >
      {Array.from({ length: of }, (_, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a block is only its place
        <i key={at} data-on={at < value ? "" : undefined} />
      ))}
    </div>
  );
}
