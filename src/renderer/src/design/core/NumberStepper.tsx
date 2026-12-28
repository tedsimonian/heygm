import { useLayoutEffect, useState } from "react";
import { Input } from "./Input";

export type NumberStepperProps = {
  id?: string;
  "aria-label"?: string;
  /** What a screen reader calls − and +, with what they change. */
  less: string;
  more: string;
  /** The number, or whatever stands where one should. */
  value: number | string;
  onChange: (now: number) => void;
  min?: number | undefined;
  max?: number | undefined;
  /** How far one press goes; 1 without it. Typing may go anywhere between. */
  step?: number | undefined;
};

const within = (now: number, min = Number.NEGATIVE_INFINITY, max = Number.POSITIVE_INFINITY) =>
  Math.min(max, Math.max(min, now));

/** Keeps what is typed until it reads as a number, so "-" and "1." can be written. */
export function NumberInput({
  value,
  onChange,
  min,
  max,
  step,
  style,
  ...name
}: Omit<NumberStepperProps, "less" | "more"> & { style?: React.CSSProperties }) {
  const held = String(value);
  const [typed, setTyped] = useState(held);
  // Before it is drawn: a number typed right after a discard must not land behind the old one.
  useLayoutEffect(() => {
    setTyped((now) => (now !== "" && Number(now) === value ? now : held));
  }, [value, held]);
  return (
    <Input
      {...name}
      type="number"
      value={typed}
      min={min}
      max={max}
      step={step ?? "any"}
      {...(style ? { style } : {})}
      onChange={({ target }) => {
        setTyped(target.value);
        const now = target.valueAsNumber;
        if (Number.isFinite(now) && now === within(now, min, max)) onChange(now);
      }}
      onBlur={() => {
        const now = Number(typed);
        if (typed === "" || !Number.isFinite(now)) setTyped(held);
        else if (now !== value) {
          const kept = within(now, min, max);
          setTyped(String(kept));
          onChange(kept);
        }
      }}
    />
  );
}

/** A number to type, with − and + beside it (design skill `components/core/NumberStepper.prompt.md`). */
export function NumberStepper({ less, more, ...field }: NumberStepperProps) {
  const { value, min, max, step = 1, onChange } = field;
  const now = typeof value === "number" ? value : 0;
  const button = (by: number, label: string, mark: string) => {
    const next = within(Number((now + by).toPrecision(12)), min, max);
    return <Side label={label} mark={mark} off={next === now} onPress={() => onChange(next)} />;
  };
  return (
    <span
      style={{
        display: "grid",
        gridTemplateColumns: "38px minmax(0, 1fr) 38px",
        boxSizing: "border-box",
        width: "100%",
        height: "var(--control-height)",
        border: "2px solid var(--control-line)",
        borderRadius: "var(--radius-m)",
        background: "var(--surface-input)",
      }}
    >
      {button(-step, less, "−")}
      <NumberInput
        {...field}
        style={{
          minHeight: 0,
          height: "100%",
          padding: 0,
          border: "none",
          borderRadius: "var(--radius-s)",
          background: "none",
          textAlign: "center",
        }}
      />
      {button(step, more, "+")}
    </span>
  );
}

function Side({
  label,
  mark,
  off,
  onPress,
}: {
  label: string;
  mark: string;
  off: boolean;
  onPress: () => void;
}) {
  const [over, setOver] = useState(false);
  const [lit, setLit] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={off || undefined}
      onClick={() => !off && onPress()}
      onPointerEnter={() => setOver(true)}
      onPointerLeave={() => setOver(false)}
      onFocus={(event) => setLit(event.target.matches(":focus-visible"))}
      onBlur={() => setLit(false)}
      style={{
        padding: 0,
        border: "none",
        borderRadius: "var(--radius-s)",
        background: over && !off ? "var(--bg-3)" : "none",
        color: over && !off ? "var(--fg-1)" : "var(--fg-2)",
        fontFamily: "inherit",
        fontSize: "var(--text-lg)",
        lineHeight: 1,
        opacity: off ? 0.45 : 1,
        cursor: off ? "default" : "pointer",
        outline: "none",
        boxShadow: lit ? "var(--focus-ring)" : "none",
      }}
    >
      {mark}
    </button>
  );
}
