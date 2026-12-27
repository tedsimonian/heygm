import { type Json, textOf } from "@shared/editors/data";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useRef, useState } from "react";
import { IconButton } from "../core/IconButton";
import { PointMenu } from "../core/PointMenu";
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

/** One change to the map's size: a new line before the nth, or the nth line gone. */
type Change = { line: "row" | "column"; n: number; does: "add" | "remove" };

/** Add before, add after, remove. */
const WORDS = {
  row: [m.editorMapRowAbove, m.editorMapRowBelow, m.editorMapRowRemove],
  column: [m.editorMapColumnLeft, m.editorMapColumnRight, m.editorMapColumnRemove],
} as const;

/** The space beside the map where the buttons of a row and a column stand, in px. */
const EDGE = 30;

/** A grid to paint: a level, a room, a bag. */
export function MapGrid({ value, tiles, label, onEdit }: MapGridProps) {
  const [brush, setBrush] = useState(0);
  const [at, setAt] = useState({ x: 0, y: 0 });
  const [focused, setFocused] = useState(false);
  // A drag is one edit, sent when the pointer lifts.
  const stroke = useRef<Json[][] | null>(null);
  const [drawn, setDrawn] = useState<Json[][] | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  // The tile under the pointer, whose row and column show their buttons.
  const [over, setOver] = useState<{ x: number; y: number } | null>(null);
  // What the button under the pointer would do, shown on the map first.
  const [aim, setAim] = useState<Change | null>(null);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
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
  const near = (event: { clientX: number; clientY: number }) => {
    const box = svg.current?.getBoundingClientRect() ?? new DOMRect(0, 0, 1, 1);
    return {
      x: clamp(Math.floor(((event.clientX - box.left) / box.width) * wide), 0, wide - 1),
      y: clamp(
        Math.floor(((event.clientY - box.top) / box.height) * rows.length),
        0,
        rows.length - 1,
      ),
    };
  };
  const paint = (event: React.PointerEvent) => {
    const here = near(event);
    setAt(here);
    stroke.current = painted(stroke.current ?? kept, here.x, here.y);
    setDrawn(stroke.current);
  };
  const openHere = () => {
    const box = svg.current?.getBoundingClientRect();
    if (box)
      setMenu({
        x: box.left + ((at.x + 0.5) / wide) * box.width,
        y: box.top + ((at.y + 0.5) / rows.length) * box.height,
      });
  };
  const lift = () => {
    if (stroke.current && stroke.current !== kept) onEdit([], pack(stroke.current));
    stroke.current = null;
    setDrawn(null);
  };
  const filler = tiles[0]?.value ?? "";
  const change = ({ line, n, does }: Change) => {
    const full = kept.map((one) => [
      ...one,
      ...Array.from({ length: Math.max(0, n - one.length) }, () => filler),
    ]);
    const put = <T,>(list: T[], one: T): T[] =>
      does === "add" ? list.toSpliced(n, 0, one) : list.toSpliced(n, 1);
    onEdit(
      [],
      pack(
        line === "row"
          ? put(
              kept,
              Array.from({ length: wide }, () => filler),
            )
          : full.map((one) => put(one, filler)),
      ),
    );
    setAim(null);
    setOver(null);
    // The place stays on the tile it was on, wherever that tile went.
    const follow = (place: number, count: number) =>
      does === "add"
        ? place + (n <= place ? 1 : 0)
        : clamp(place - (n < place ? 1 : 0), 0, count - 2);
    setAt(
      line === "row" ? { ...at, y: follow(at.y, rows.length) } : { ...at, x: follow(at.x, wide) },
    );
  };
  if (rows.length === 0) return <p style={small}>{m.editorNothingYet()}</p>;
  const under = tiles[indexOf(rows[at.y]?.[at.x])]?.label ?? textOf(rows[at.y]?.[at.x]);
  const size = clamp(Math.floor(720 / wide), 8, 36);
  return (
    <div style={{ ...column("var(--space-3)"), alignItems: "flex-start" }}>
      <div role="radiogroup" aria-label={m.editorMapTiles()} style={row("var(--space-2)")}>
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
      <div
        // The drawing's own directions, whichever way the words run.
        dir="ltr"
        style={{ position: "relative", maxWidth: "100%", padding: `${EDGE}px 0 0 ${EDGE}px` }}
        onPointerMove={(event) => {
          if (stroke.current || (event.target as Element).closest("[data-map-line]")) return;
          const here = near(event);
          if (here.x !== over?.x || here.y !== over.y) setOver(here);
        }}
        onPointerLeave={() => setOver(null)}
      >
        <svg
          ref={svg}
          role="application"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys walk the map
          tabIndex={0}
          aria-label={`${label ?? m.editorMap()}. ${m.editorMapCell({ row: formatNumber(at.y + 1), column: formatNumber(at.x + 1), tile: under })}`}
          viewBox={`0 0 ${wide * 10} ${rows.length * 10}`}
          style={{
            ...frame,
            width: wide * size,
            maxWidth: "100%",
            display: "block",
            boxSizing: "border-box",
            borderRadius: "var(--radius-xs)",
            touchAction: "none",
            cursor: "crosshair",
            outline: "none",
            boxShadow: focused ? "var(--focus-ring)" : "none",
          }}
          onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
          onBlur={() => setFocused(false)}
          onPointerDown={(event) => {
            if (event.button !== 0 || event.ctrlKey) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            paint(event);
          }}
          onPointerMove={(event) => {
            if (stroke.current) paint(event);
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            // A key opens it on the tile it stands on, with no place of its own.
            if (event.button === 2 || event.ctrlKey) {
              setAt(near(event));
              setMenu({ x: event.clientX, y: event.clientY });
            } else openHere();
          }}
          onPointerUp={lift}
          onPointerCancel={lift}
          onKeyDown={(event) => {
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
              event.preventDefault();
              openHere();
              return;
            }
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
          {aim && <Aim {...aim} wide={wide} tall={rows.length} />}
        </svg>
        {over && !drawn && (
          <>
            <LineButtons line="column" n={over.x} of={wide} onAim={setAim} onChange={change} />
            <LineButtons line="row" n={over.y} of={rows.length} onAim={setAim} onChange={change} />
          </>
        )}
      </div>
      <span style={{ ...small, color: "var(--fg-3)" }}>{m.editorMapHint()}</span>
      <PointMenu
        label={m.editorMapMenu()}
        at={menu}
        onClose={() => setMenu(null)}
        items={[
          ...(["row", "column"] as const).flatMap((line) => {
            const n = line === "row" ? at.y : at.x;
            const [before, after] = WORDS[line];
            return [
              {
                id: `${line}-before`,
                label: before(),
                onSelect: () => change({ line, n, does: "add" }),
              },
              {
                id: `${line}-after`,
                label: after(),
                onSelect: () => change({ line, n: n + 1, does: "add" }),
              },
            ];
          }),
          { separator: true as const },
          ...(["row", "column"] as const).map((line) => ({
            id: `${line}-remove`,
            label: WORDS[line][2](),
            disabled: (line === "row" ? rows.length : wide) < 2,
            onSelect: () => change({ line, n: line === "row" ? at.y : at.x, does: "remove" }),
          })),
        ]}
      />
    </div>
  );
}

/** Where a new line would come, or the line that would go. */
function Aim({ line, n, does, wide, tall }: Change & { wide: number; tall: number }) {
  const thick = does === "add" ? 2 : 10;
  const from = n * 10 - (does === "add" ? 1.2 : 0.2);
  const across = line === "column";
  return (
    <rect
      x={across ? from : 0}
      y={across ? 0 : from}
      width={across ? thick : wide * 10}
      height={across ? tall * 10 : thick}
      fill={does === "add" ? "var(--accent)" : "var(--danger)"}
      opacity={does === "add" ? 1 : 0.45}
      style={{ pointerEvents: "none" }}
    />
  );
}

/** The + − + beside the row or column under the pointer. The keyboard has the same in the menu. */
function LineButtons({
  line,
  n,
  of,
  onAim,
  onChange,
}: {
  line: Change["line"];
  n: number;
  of: number;
  onAim: (aim: Change | null) => void;
  onChange: (change: Change) => void;
}) {
  const across = line === "column";
  const [before, after, remove] = WORDS[line];
  const changes: [string, Change][] = [
    [before(), { line, n, does: "add" }],
    [remove(), { line, n, does: "remove" }],
    [after(), { line, n: n + 1, does: "add" }],
  ];
  // The middle of the line, on the part of the box the map fills.
  // Held off the corner, where a row's buttons and a column's would lie on each other.
  const middle = `max(${EDGE + 40}px, calc(${EDGE}px + (100% - ${EDGE}px) * ${(n + 0.5) / of}))`;
  return (
    <span
      data-map-line={line}
      style={{
        ...frame,
        position: "absolute",
        display: "flex",
        flexDirection: across ? "row" : "column",
        borderRadius: "var(--radius-pill)",
        background: "var(--bg-2)",
        ...(across
          ? { top: 0, left: middle, transform: "translateX(-50%)" }
          : { left: 0, top: middle, transform: "translateY(-50%)" }),
      }}
    >
      {changes.map(([label, change]) => (
        <IconButton
          key={label}
          label={label}
          size={24}
          tabIndex={-1}
          tone={change.does === "remove" ? "danger" : "accent"}
          disabled={change.does === "remove" && of < 2}
          onPointerEnter={() => onAim(change)}
          onPointerLeave={() => onAim(null)}
          onClick={() => onChange(change)}
        >
          {change.does === "add" ? "+" : "−"}
        </IconButton>
      ))}
    </span>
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
