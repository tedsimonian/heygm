import { type Json, numberOf, placeOf, valueAt, withValue } from "@shared/editors/data";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useRef, useState } from "react";
import { Button } from "../core/Button";
import { NumberBox } from "./GameField";
import { clamp, column, frame, type GameEdit, roundStep, row, small, written } from "./parts";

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

const W = 640;
const H = 260;
const PAD = { left: 56, right: 16, top: 16, bottom: 28 };

/** One number for each step, drawn as a line to drag. */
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
  const svg = useRef<SVGSVGElement>(null);
  const place = y ? placeOf(y) : [];
  const points = Array.isArray(value) ? value.map((one) => numberOf(valueAt(one, place))) : [];
  const [at, setAt] = useState(0);
  // The scale holds still under a drag, or the point would run from the pointer.
  const [held, setHeld] = useState<number | null>(null);
  const highest = Math.max(...points, min + 1);
  const unit = roundStep((highest - min) / 4);
  const top = held ?? max ?? min + Math.ceil((highest - min) / unit + 0.25) * unit;
  const grid = roundStep((top - min) / 5);
  const xOf = (n: number) =>
    PAD.left + ((W - PAD.left - PAD.right) * n) / Math.max(1, points.length - 1);
  const yOf = (now: number) =>
    H - PAD.bottom - ((H - PAD.top - PAD.bottom) * (clamp(now, min, top) - min)) / (top - min || 1);
  const put = (n: number, now: number) => {
    const kept = clamp(round ? Math.round(now) : Math.round(now * 100) / 100, min, max);
    if (kept !== points[n]) onEdit([String(n), ...place], kept);
  };
  const fromPointer = (event: React.PointerEvent): number => {
    const box = svg.current?.getBoundingClientRect();
    if (!box) return min;
    const here = ((event.clientY - box.top) / box.height) * H;
    return min + ((H - PAD.bottom - here) / (H - PAD.top - PAD.bottom)) * (top - min);
  };
  const amount = points[chosenOf(at, points.length)] ?? 0;
  const by = Math.max(round ? 1 : 0.01, roundStep((top - min) / 100));
  const every = Math.ceil(points.length / 12);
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
    <div style={column("var(--space-2)")}>
      <span style={{ fontWeight: 500 }}>{label}</span>
      {/* biome-ignore lint/a11y/useSemanticElements: a drawing whose points are the controls */}
      <svg
        ref={svg}
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label={label}
        style={{ ...frame, width: "100%", maxWidth: 860, touchAction: "none" }}
      >
        {Array.from(
          { length: Math.floor((top - min) / grid + 1e-6) + 1 },
          (_, n) => min + n * grid,
        ).map((line) => (
          <g key={line}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={yOf(line)}
              y2={yOf(line)}
              stroke="var(--line-1)"
            />
            <text
              x={PAD.left - 8}
              y={yOf(line) + 4}
              textAnchor="end"
              fontSize="11"
              fill="var(--fg-3)"
            >
              {written(line)}
            </text>
          </g>
        ))}
        <polyline
          points={points.map((now, n) => `${xOf(n)},${yOf(now)}`).join(" ")}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {points.map((now, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a step is its place in the list
          <g key={n}>
            {n % every === 0 && (
              <text x={xOf(n)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--fg-3)">
                {n + 1}
              </text>
            )}
            <circle
              role="slider"
              tabIndex={n === chosen ? 0 : -1}
              aria-label={nameOf(n)}
              aria-orientation="vertical"
              aria-valuenow={now}
              aria-valuemin={min}
              aria-valuemax={max ?? top}
              cx={xOf(n)}
              cy={yOf(now)}
              r={n === chosen ? 7 : clamp(W / points.length / 6, 3, 5)}
              fill={n === chosen ? "var(--accent)" : "var(--bg-1)"}
              stroke="var(--accent)"
              strokeWidth="2"
              style={{ cursor: "ns-resize", outlineOffset: 3 }}
              onFocus={() => setAt(n)}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                event.currentTarget.focus();
                setHeld(top);
              }}
              onPointerMove={(event) => {
                if (held !== null) put(n, fromPointer(event));
              }}
              onPointerUp={() => setHeld(null)}
              onPointerCancel={() => setHeld(null)}
              onKeyDown={(event) => {
                if (event.metaKey || event.ctrlKey || event.altKey) return;
                const up = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
                const next = { ArrowLeft: n - 1, ArrowRight: n + 1 }[event.key];
                if (up) put(n, now + up * by * (event.shiftKey ? 10 : 1));
                else if (next !== undefined)
                  svg.current?.querySelectorAll<SVGElement>("[role=slider]")[next]?.focus();
                else return;
                event.preventDefault();
              }}
            />
          </g>
        ))}
      </svg>
      <div style={row("var(--space-4)")}>
        <span style={row("var(--space-2)")}>
          <span style={small}>{nameOf(chosen)}</span>
          <span style={{ width: 120 }}>
            <NumberBox
              key={chosen}
              aria-label={nameOf(chosen)}
              field={{ min, max, step: round ? 1 : undefined }}
              value={points[chosen]}
              onChange={(now) => put(chosen, now as number)}
            />
          </span>
        </span>
        {free && (
          <span style={row("var(--space-1)")}>
            <Button size="sm" variant="ghost" onClick={addAfter}>
              + {m.editorCurveAdd({ step: nameOf(chosen) })}
            </Button>
            <Button size="sm" variant="ghost" disabled={points.length < 2} onClick={remove}>
              {m.editorRemoveOne({ name: nameOf(chosen) })}
            </Button>
          </span>
        )}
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
      <span style={{ ...small, color: "var(--fg-3)" }}>{m.editorCurveHint()}</span>
    </div>
  );
}
