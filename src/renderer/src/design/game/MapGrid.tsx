import { type Json, textOf } from "@shared/boards/data";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useRef, useState } from "react";
import { Button } from "../core/Button";
import { clamp, column, frame, type GameEdit, row, small, useRing } from "./parts";

export type MapTile = { value: string | number; label: string; color?: string | undefined };
export type MapGridProps = {
  /** The rows: texts with one character for each tile, or lists of values. */
  value: Json | undefined;
  tiles: readonly MapTile[];
  /** The map's name, read out. */
  label?: string;
  onEdit: GameEdit;
};

// Tiles with no color of their own still look apart; the tokens follow the theme.
const SPARE = ["--bg-3", "--accent", "--ok", "--warn", "--danger", "--hot", "--captain", "--fg-3"];

/** A grid to paint: a level, a room, a bag. */
export function MapGrid({ value, tiles, label, onEdit }: MapGridProps) {
  const [brush, setBrush] = useState(0);
  const [at, setAt] = useState({ x: 0, y: 0 });
  const [focused, setFocused] = useState(false);
  // A drag is one edit, sent when the pointer lifts.
  const stroke = useRef<Json[][] | null>(null);
  const [drawn, setDrawn] = useState<Json[][] | null>(null);
  const kept = (Array.isArray(value) ? value : []).map((line) =>
    Array.isArray(line) ? line : ([...textOf(line)] as Json[]),
  );
  const rows = drawn ?? kept;
  const wide = Math.max(0, ...rows.map((line) => line.length));
  const words = Array.isArray(value) && value.some((line) => typeof line === "string");
  const pack = (next: Json[][]): Json => (words ? next.map((line) => line.join("")) : next);
  const colorOf = (n: number) => tiles[n]?.color ?? `var(${SPARE[n % SPARE.length]})`;
  const indexOf = (tile: Json | undefined) => tiles.findIndex((one) => one.value === tile);
  const painted = (from: Json[][], x: number, y: number): Json[][] => {
    const tile = tiles[brush]?.value;
    if (tile === undefined || from[y]?.[x] === undefined || from[y][x] === tile) return from;
    return from.map((line, n) => (n === y ? line.map((one, k) => (k === x ? tile : one)) : line));
  };
  const cell = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: clamp(Math.floor(((event.clientX - box.left) / box.width) * wide), 0, wide - 1),
      y: clamp(
        Math.floor(((event.clientY - box.top) / box.height) * rows.length),
        0,
        rows.length - 1,
      ),
    };
  };
  const paint = (event: React.PointerEvent<SVGSVGElement>) => {
    const here = cell(event);
    setAt(here);
    stroke.current = painted(stroke.current ?? kept, here.x, here.y);
    setDrawn(stroke.current);
  };
  const lift = () => {
    if (stroke.current && stroke.current !== kept) onEdit([], pack(stroke.current));
    stroke.current = null;
    setDrawn(null);
  };
  const filler = tiles[0]?.value ?? "";
  const resize = (by: { rows?: number; columns?: number }) => {
    let next = kept;
    if (by.rows === 1) next = [...next, Array.from({ length: wide }, () => filler)];
    if (by.rows === -1) next = next.slice(0, -1);
    if (by.columns === 1) next = next.map((line) => [...line, filler]);
    if (by.columns === -1) next = next.map((line) => line.slice(0, Math.max(1, wide - 1)));
    onEdit([], pack(next));
  };
  if (rows.length === 0) return <p style={small}>{m.boardNothingYet()}</p>;
  const under = tiles[indexOf(rows[at.y]?.[at.x])]?.label ?? textOf(rows[at.y]?.[at.x]);
  const size = clamp(Math.floor(720 / wide), 8, 36);
  return (
    <div style={{ ...column("var(--space-3)"), alignItems: "flex-start" }}>
      <div role="radiogroup" aria-label={m.boardMapTiles()} style={row("var(--space-2)")}>
        {tiles.map((tile, n) => (
          <TileButton
            key={String(tile.value)}
            color={colorOf(n)}
            chosen={n === brush}
            onPress={() => setBrush(n)}
          >
            {tile.label}
          </TileButton>
        ))}
      </div>
      <svg
        role="application"
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys walk the map
        tabIndex={0}
        aria-label={`${label ?? m.boardMap()}. ${m.boardMapCell({ row: formatNumber(at.y + 1), column: formatNumber(at.x + 1), tile: under })}`}
        viewBox={`0 0 ${wide * 10} ${rows.length * 10}`}
        style={{
          ...frame,
          width: wide * size,
          maxWidth: "100%",
          borderRadius: "var(--radius-xs)",
          touchAction: "none",
          cursor: "crosshair",
          outline: "none",
          boxShadow: focused ? "var(--focus-ring)" : "none",
        }}
        onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
        onBlur={() => setFocused(false)}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          paint(event);
        }}
        onPointerMove={(event) => {
          if (stroke.current) paint(event);
        }}
        onPointerUp={lift}
        onPointerCancel={lift}
        onKeyDown={(event) => {
          if (event.metaKey || event.ctrlKey || event.altKey) return;
          const to = {
            ArrowLeft: [-1, 0],
            ArrowRight: [1, 0],
            ArrowUp: [0, -1],
            ArrowDown: [0, 1],
          }[event.key];
          if (to)
            setAt({
              x: clamp(at.x + (to[0] ?? 0), 0, wide - 1),
              y: clamp(at.y + (to[1] ?? 0), 0, rows.length - 1),
            });
          else if (event.key === " " || event.key === "Enter") {
            const next = painted(kept, at.x, at.y);
            if (next !== kept) onEdit([], pack(next));
          } else return;
          event.preventDefault();
        }}
      >
        {rows.map((line, y) =>
          line.map((tile, x) => {
            const n = indexOf(tile);
            return (
              <rect
                // biome-ignore lint/suspicious/noArrayIndexKey: a tile is its place on the map
                key={`${x},${y}`}
                x={x * 10}
                y={y * 10}
                width="9.6"
                height="9.6"
                fill={n < 0 ? "transparent" : colorOf(n)}
                stroke={n < 0 ? "var(--danger)" : "none"}
              />
            );
          }),
        )}
        <rect
          x={at.x * 10}
          y={at.y * 10}
          width="9.6"
          height="9.6"
          fill="none"
          stroke="var(--fg-1)"
          strokeWidth="1"
          opacity={focused ? 1 : 0}
        />
      </svg>
      <div style={row("var(--space-2)")}>
        <Button size="sm" variant="ghost" onClick={() => resize({ columns: 1 })}>
          {m.boardMapWider()}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={wide < 2}
          onClick={() => resize({ columns: -1 })}
        >
          {m.boardMapNarrower()}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => resize({ rows: 1 })}>
          {m.boardMapTaller()}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={rows.length < 2}
          onClick={() => resize({ rows: -1 })}
        >
          {m.boardMapShorter()}
        </Button>
        <span style={{ ...small, color: "var(--fg-3)" }}>{m.boardMapHint()}</span>
      </div>
    </div>
  );
}

function TileButton({
  color,
  chosen,
  onPress,
  children,
}: {
  color: string;
  chosen: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const { ring, ...focus } = useRing();
  return (
    // biome-ignore lint/a11y/useSemanticElements: a swatch and its name, pressed as one
    <button
      type="button"
      role="radio"
      aria-checked={chosen}
      onClick={onPress}
      {...focus}
      style={{
        ...frame,
        ...row("var(--space-2)"),
        borderColor: chosen ? "var(--accent)" : "var(--line-1)",
        background: chosen ? "var(--accent-dim)" : "var(--bg-1)",
        padding: "var(--space-1) var(--space-3)",
        color: "var(--fg-1)",
        font: "inherit",
        cursor: "pointer",
        ...ring,
      }}
    >
      <span
        aria-hidden="true"
        style={{ width: 14, height: 14, borderRadius: 2, background: color }}
      />
      {children}
    </button>
  );
}
