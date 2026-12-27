import { type Json, numberOf, placeOf, valueAt, withValue } from "@shared/editors/data";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useRef, useState } from "react";
import { Button } from "../core/Button";
import { NumberStepper } from "../core/NumberStepper";
import { stepWords } from "./GameField";
import {
  clamp,
  column,
  type GameEdit,
  heading,
  roundStep,
  row,
  section,
  small,
  useRing,
  written,
} from "./parts";

export type LevelCurveProps = {
  /** A list of numbers, or of records that hold the number under `y`. */
  value: Json | undefined;
  label: string;
  y?: string | undefined;
  /** What one step is called: Level, Wave, Day; without it a step goes by its number. */
  step?: string;
  min?: number;
  max?: number | undefined;
  /** Whole numbers only. */
  round?: boolean;
  onEdit: GameEdit;
};

const chosenOf = (at: number, count: number) => Math.min(at, count - 1);

/** How high the tallest bar can be, in px, with its number over it. */
const TALL = 184;

/** One number for each step, drawn as bars to drag. */
export function LevelCurve({
  value,
  label,
  y,
  step,
  min = 0,
  max,
  round = true,
  onEdit,
}: LevelCurveProps) {
  const nameOf = (n: number) => [step, formatNumber(n + 1)].filter(Boolean).join(" ");
  const bars = useRef<HTMLDivElement>(null);
  const place = y ? placeOf(y) : [];
  const points = Array.isArray(value) ? value.map((one) => numberOf(valueAt(one, place))) : [];
  const [at, setAt] = useState(0);
  // The scale holds still under a drag, or the point would run from the pointer.
  const [held, setHeld] = useState<{ top: number; y: number; from: number } | null>(null);
  const top = held?.top ?? Math.max(...points, min + 1);
  const heightOf = (now: number) => ((clamp(now, min, top) - min) / (top - min)) * TALL;
  const put = (n: number, now: number) => {
    const kept = clamp(round ? Math.round(now) : Math.round(now * 100) / 100, min, max);
    if (kept !== points[n]) onEdit([String(n), ...place], kept);
  };
  const amount = points[chosenOf(at, points.length)] ?? 0;
  const by = Math.max(round ? 1 : 0.01, roundStep((top - min) / 100));
  // Numbers under the bars, as many as there is room for.
  const every = Math.ceil(points.length / 20);
  const chosen = chosenOf(at, points.length);
  // A step in a list of records with their own ids is a thing of its own, added elsewhere.
  const free =
    Array.isArray(value) && value.every((one) => !(one && typeof one === "object" && "id" in one));
  const addAfter = () => {
    if (!Array.isArray(value)) return;
    const [here, next] = [value[chosen], points[chosen + 1]];
    if (here === undefined) return;
    // Halfway to the next one, or the last rise once more.
    const rise = amount - (points[chosen - 1] ?? min);
    const middle = next === undefined ? amount + rise : (amount + next) / 2;
    const now = clamp(round ? Math.round(middle) : Math.round(middle * 100) / 100, min, max);
    onEdit([], value.toSpliced(chosen + 1, 0, withValue(here, place, now) ?? now));
    setAt(chosen + 1);
  };
  const remove = () => {
    if (Array.isArray(value)) onEdit([], value.toSpliced(chosen, 1));
  };
  if (points.length === 0) return <p style={small}>{m.editorNothingYet()}</p>;
  return (
    <section style={section}>
      <h3 style={heading}>{label}</h3>
      {/* biome-ignore lint/a11y/useSemanticElements: a drawing whose bars are the controls */}
      <div
        ref={bars}
        role="group"
        aria-label={label}
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: points.length > 40 ? 1 : points.length > 24 ? 3 : 6,
          paddingTop: 26,
          touchAction: "none",
        }}
      >
        {points.map((now, n) => (
          <Bar
            // biome-ignore lint/suspicious/noArrayIndexKey: a step is its place in the list
            key={n}
            name={nameOf(n)}
            under={n % every === 0 ? formatNumber(n + 1) : ""}
            now={now}
            min={min}
            max={max ?? Math.max(top, now)}
            height={heightOf(now)}
            chosen={n === chosen}
            onFocus={() => setAt(n)}
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              event.currentTarget.focus();
              setHeld({ top, y: event.clientY, from: now });
            }}
            onPointerMove={(event) => {
              const far = held ? held.y - event.clientY : 0;
              // The hand may shake on a press; a drag goes by steps that are easy to read.
              if (!held || (Math.abs(far) < 4 && now === held.from)) return;
              put(n, Math.round((held.from + (far / TALL) * (top - min)) / by) * by);
            }}
            onPointerUp={() => setHeld(null)}
            onKeyDown={(event) => {
              if (event.metaKey || event.ctrlKey || event.altKey) return;
              const up = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
              const next = { ArrowLeft: n - 1, ArrowRight: n + 1 }[event.key];
              if (up) put(n, now + up * by * (event.shiftKey ? 10 : 1));
              else if (next !== undefined)
                bars.current?.querySelectorAll<HTMLElement>("[role=slider]")[next]?.focus();
              else return;
              event.preventDefault();
            }}
          />
        ))}
      </div>
      <p role="status" style={{ ...small, margin: 0 }}>
        {chosen === 0
          ? m.editorCurveFirst({ step: nameOf(0), value: written(amount) })
          : (amount >= (points[chosen - 1] ?? 0) ? m.editorCurveMore : m.editorCurveLess)({
              step: nameOf(chosen),
              value: written(amount),
              change: written(Math.abs(amount - (points[chosen - 1] ?? 0))),
              before: nameOf(chosen - 1),
            })}{" "}
        {m.editorAllTogether({
          count: formatNumber(points.length),
          total: written(points.reduce((sum, one) => sum + one, 0)),
        })}
      </p>
      <div style={row("var(--space-2)")}>
        <span style={{ width: 170 }}>
          <NumberStepper
            key={chosen}
            aria-label={nameOf(chosen)}
            {...stepWords(nameOf(chosen))}
            min={min}
            max={max}
            step={by}
            value={amount}
            onChange={(now) => put(chosen, now)}
          />
        </span>
        {free && (
          <>
            <Button size="sm" variant="secondary" onClick={addAfter}>
              {m.editorCurveAdd({ step: nameOf(chosen) })}
            </Button>
            <Button size="sm" variant="ghost" disabled={points.length < 2} onClick={remove}>
              {m.editorRemoveOne({ name: nameOf(chosen) })}
            </Button>
          </>
        )}
      </div>
      <span style={{ ...small, color: "var(--fg-3)" }}>{m.editorCurveHint()}</span>
    </section>
  );
}

function Bar({
  name,
  under,
  now,
  min,
  max,
  height,
  chosen,
  onFocus,
  ...heard
}: {
  name: string;
  under: string;
  now: number;
  min: number;
  max: number;
  height: number;
  chosen: boolean;
  onFocus: () => void;
} & Pick<
  React.HTMLAttributes<HTMLDivElement>,
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onKeyDown"
>) {
  const { ring, ...focus } = useRing();
  const color = chosen ? "var(--accent)" : "var(--control-line)";
  return (
    <div style={{ ...column("var(--space-1)"), flex: 1, maxWidth: 72, position: "relative" }}>
      <div
        {...heard}
        role="slider"
        tabIndex={chosen ? 0 : -1}
        aria-label={name}
        aria-orientation="vertical"
        aria-valuenow={now}
        aria-valuemin={min}
        aria-valuemax={max}
        onPointerCancel={heard.onPointerUp}
        onFocus={(event) => {
          focus.onFocus(event);
          onFocus();
        }}
        onBlur={focus.onBlur}
        style={{
          display: "flex",
          alignItems: "flex-end",
          // The whole column takes the hand, so a low bar is as easy to catch as a high one.
          height: TALL,
          borderRadius: "var(--radius-s)",
          cursor: "ns-resize",
          touchAction: "none",
          ...ring,
        }}
      >
        <div
          style={{
            boxSizing: "border-box",
            width: "100%",
            height: Math.max(6, height),
            border: `2px solid ${color}`,
            borderTop: `4px solid ${chosen ? "var(--accent)" : "var(--control-edge)"}`,
            borderRadius: "var(--radius-s) var(--radius-s) 0 0",
            background: chosen ? "var(--accent)" : "var(--bg-3)",
          }}
        />
        {chosen && (
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: TALL - Math.max(6, height) - 22,
              left: "50%",
              transform: "translateX(-50%)",
              fontSize: "var(--text-sm)",
              fontWeight: 600,
              lineHeight: "20px",
              whiteSpace: "nowrap",
              pointerEvents: "none",
            }}
          >
            {written(now)}
          </span>
        )}
      </div>
      <span
        aria-hidden="true"
        style={{ ...small, height: 20, textAlign: "center", whiteSpace: "nowrap" }}
      >
        {under}
      </span>
    </div>
  );
}
