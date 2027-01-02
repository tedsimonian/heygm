import {
  entriesOf,
  type Json,
  numberOf,
  placeOf,
  textOf,
  valueAt,
  withEntry,
  withoutEntry,
  withValue,
} from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import {
  linesOf,
  neighborsOf,
  pressed,
  type TreePoint,
  totalOf,
  towards,
} from "@shared/editors/tree";
import * as m from "@shared/i18n/messages.generated";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Button } from "../core/Button";
import { GroupedPills } from "../core/GroupedPills";
import { KeyWords } from "../core/KeyCap";
import { ViewControls } from "../core/ViewControls";
import { motionEase, motionToken } from "../motion";
import { blankRecord } from "./Collection";
import { GameRecord } from "./GameField";
import type { PropertyEdits } from "./Properties";
import {
  clamp,
  column,
  details,
  frame,
  type GameEdit,
  type GoTo,
  group,
  heading,
  type PictureReader,
  roundStep,
  row,
  small,
  usePicture,
  written,
} from "./parts";

export type SkillTreeProps = {
  /** The points: a list, or an object that names each by its key. */
  value: Json | undefined;
  /** The key each point is called by. */
  name: string;
  fields: readonly Field[];
  x?: string;
  y?: string;
  /** The key that holds the ids a point is joined to. */
  links?: string;
  /** A line leads only from the point that names it, as a level-up tree's does. */
  oneWay?: boolean;
  /** The key of what a point costs; 1 without it. */
  cost?: string | undefined;
  /** The key that marks where a build begins. */
  start?: string | undefined;
  /** The key of its size, 1 to 3. */
  size?: string | undefined;
  picture?: string | undefined;
  /** Number fields to add up while trying a build. */
  totals?: readonly { key: string; label: string }[];
  onEdit: GameEdit;
  readPicture?: PictureReader | undefined;
  properties?: PropertyEdits | undefined;
  goTo?: GoTo | undefined;
  /** Hears which point is chosen, so its owner can come back to it. */
  onOpen?: ((id: string | null) => void) | undefined;
  /** The points as the game holds them, so a changed number shows what was there. */
  saved?: Json | undefined;
};

type View = { x: number; y: number; w: number };
type Drag =
  | { of: "view"; from: View; px: number; py: number }
  | { of: "point"; id: string; dx: number; dy: number; x: number; y: number }
  /** A line being pulled from a point's dot, to where the pointer is. */
  | { of: "line"; id: string; x: number; y: number };

/**
 * The usual distance from a point to its nearest, which every size on the
 * drawing follows, and half a card's width: as much as points side by side leave.
 */
function spacingOf(points: readonly TreePoint[]): { gap: number; half: number } {
  // A big tree is measured by a sample of its points.
  const every = Math.ceil(points.length / 60);
  const some = points.filter((_, n) => n % every === 0);
  const least = (far: (from: TreePoint, to: TreePoint) => number) =>
    some
      .map((from) =>
        Math.min(...points.filter(({ id }) => id !== from.id).map((to) => far(from, to) || 1e99)),
      )
      .filter((one) => one < 1e99)
      .sort((a, b) => a - b);
  const near = least((from, to) => Math.hypot(to.x - from.x, to.y - from.y));
  const gap = near[Math.floor(near.length / 2)] ?? 100;
  const beside = least((from, to) =>
    Math.abs(to.y - from.y) < gap * 0.5 ? Math.abs(to.x - from.x) : 1e99,
  );
  return { gap, half: clamp((beside[0] ?? gap * 2) * 0.42, gap * 0.3, gap * 0.66) };
}

function around(
  points: readonly TreePoint[],
  spacing: number,
  shape: number,
  reach = { x: spacing, y: spacing },
): View {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [left, right] = [Math.min(...xs) - reach.x, Math.max(...xs) + reach.x];
  const [top, bottom] = [Math.min(...ys) - reach.y, Math.max(...ys) + reach.y];
  const w = Math.max(right - left, (bottom - top) * shape, spacing * 4);
  return { w, x: (left + right - w) / 2, y: (top + bottom - w / shape) / 2 };
}

/** What one press of a key or a button zooms, and a double click. */
const STEP = 1.4;

/** A line that was just joined draws itself from one end; those of a tree being opened stand there at once. */
function drawsItself(line: SVGGElement | null): void {
  const tree = line?.ownerSVGElement;
  const way = line?.querySelector<SVGPathElement>("[data-line-way]");
  if (!tree || !way || performance.now() - Number(tree.dataset.since ?? Infinity) < 500) return;
  const [duration, long] = [motionToken(way, "--dur-med"), way.getTotalLength()];
  if (duration <= 0) return;
  way.animate(
    [
      { strokeDasharray: `${long}`, strokeDashoffset: long },
      { strokeDasharray: `${long}`, strokeDashoffset: 0 },
    ],
    { duration, easing: motionEase(way) },
  );
}

/** Points joined by lines, to move, join and edit, or to try a build on. */
export function SkillTree({
  value,
  name,
  fields,
  x: xKey = "x",
  y: yKey = "y",
  links: linksKey = "links",
  oneWay = false,
  cost,
  start,
  size,
  picture,
  totals = [],
  onEdit,
  readPicture,
  properties,
  goTo,
  onOpen,
  saved,
}: SkillTreeProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<"edit" | "try">("edit");
  const [chosenId, setChosenId] = useState<string | null>(null);
  useEffect(() => {
    if (!goTo) return;
    setMode("edit");
    setView(null);
    setChosenId(goTo.id);
  }, [goTo]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: told once for each point chosen
  useEffect(() => onOpen?.(chosenId), [chosenId]);
  // The point a line is being drawn from by keyboard, until another is picked.
  const [joiningId, setJoiningId] = useState<string | null>(null);
  // The point, or the line, under the pointer: it shows its dots, or its ×.
  const [over, setOver] = useState<string | null>(null);
  // The point the keyboard is on.
  const [focusId, setFocusId] = useState<string | null>(null);
  const [taken, setTaken] = useState<ReadonlySet<string>>(new Set());
  const [drag, setDrag] = useState<Drag | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [shape, setShape] = useState(1.6);
  // A press that moved was a drag, so the click after it chooses nothing.
  const moved = useRef(false);

  const [xAt, yAt, linksAt] = [placeOf(xKey), placeOf(yKey), placeOf(linksKey)];
  const points: TreePoint[] = entriesOf(value).map(({ id, key, value: record }) => {
    const joined = valueAt(record, linksAt);
    const at = drag?.of === "point" && drag.id === id ? drag : null;
    return {
      id,
      key,
      value: record,
      x: at?.x ?? numberOf(valueAt(record, xAt)),
      y: at?.y ?? numberOf(valueAt(record, yAt)),
      links: Array.isArray(joined) ? joined.map(textOf) : [],
      start: start !== undefined && valueAt(record, placeOf(start)) === true,
    };
  });
  const byId = new Map(points.map((point) => [point.id, point]));
  const spacing = useRef<{ gap: number; half: number } | null>(null);
  if (!spacing.current && points.length > 0) spacing.current = spacingOf(points);
  const { gap, half } = spacing.current ?? { gap: 100, half: 50 };
  const snap = roundStep(gap / 20);
  const chosen = chosenId === null ? undefined : byId.get(chosenId);
  const called = (point: TreePoint) => textOf(valueAt(point.value, placeOf(name))) || point.id;
  // A tree with pictures or sizes is drawn as circles; a plain one as cards with a name and a cost.
  const cards = !picture && !size;
  // At rest the whole tree fits. Cards hold their own names, so they need less room at the edges.
  // It holds still while something is dragged, so the ground never moves under the hand.
  const fit = useRef<View | null>(null);
  if (!drag || !fit.current)
    fit.current = around(
      points,
      gap,
      shape,
      cards ? { x: half + gap * 0.2, y: gap * 0.45 } : undefined,
    );
  const rest = fit.current;
  /** The view a move leaves: never further out than the whole tree, and never off its edges. */
  const look = (to: View) => {
    const w = clamp(to.w, Math.min(gap * 2, rest.w), rest.w);
    setView(
      w > rest.w * 0.998
        ? null
        : {
            w,
            x: clamp(to.x, rest.x, rest.x + rest.w - w),
            y: clamp(to.y, rest.y, rest.y + (rest.w - w) / shape),
          },
    );
  };
  const shown = view ?? rest;
  const height = shown.w / shape;

  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    element.dataset.since = String(performance.now());
    const watch = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box?.width && box.height) setShape(box.width / box.height);
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  /** Zooms about a place on the drawing, so what is under the pointer stays there. */
  const zoom = (times: number, about = { x: shown.x + shown.w / 2, y: shown.y + height / 2 }) => {
    const w = clamp(shown.w * times, Math.min(gap * 2, rest.w), rest.w);
    const by = w / shown.w;
    look({ w, x: about.x - (about.x - shown.x) * by, y: about.y - (about.y - shown.y) * by });
  };
  const placeUnder = (event: { clientX: number; clientY: number }) => {
    const box = svg.current?.getBoundingClientRect();
    const by = shown.w / (box?.width || 1);
    return {
      x: shown.x + (event.clientX - (box?.left ?? 0)) * by,
      y: shown.y + (event.clientY - (box?.top ?? 0)) * by,
    };
  };
  // React hears the wheel passively, and this one must keep the page from scrolling.
  const wheel = useRef<(event: WheelEvent) => void>(() => {});
  wheel.current = (event) => {
    event.preventDefault();
    zoom(1.0015 ** event.deltaY, placeUnder(event));
  };
  useEffect(() => {
    const element = svg.current;
    const heard = (event: WheelEvent) => wheel.current(event);
    element?.addEventListener("wheel", heard, { passive: false });
    return () => element?.removeEventListener("wheel", heard);
  }, []);

  const tidy = (now: number) => Number((Math.round(now / snap) * snap).toPrecision(10));
  const move = (point: TreePoint, x: number, y: number) => {
    onEdit([point.key, ...xAt], tidy(x));
    onEdit([point.key, ...yAt], tidy(y));
  };
  const linksOf = (point: TreePoint): Json[] => {
    const held = valueAt(point.value, linksAt);
    return Array.isArray(held) ? held : [];
  };
  const part = (from: TreePoint, to: TreePoint) => {
    const without = (point: TreePoint, other: string) => {
      const left = linksOf(point).filter((one) => textOf(one) !== other);
      if (left.length < linksOf(point).length) onEdit([point.key, ...linksAt], left);
    };
    without(from, to.id);
    if (!oneWay) without(to, from.id);
  };
  const join = (from: TreePoint, to: TreePoint) => {
    if (from.id === to.id || neighborsOf(points, oneWay).get(from.id)?.has(to.id)) return;
    const own = valueAt(to.value, ["id"]);
    onEdit([from.key, ...linksAt], [...linksOf(from), typeof own === "number" ? own : to.id]);
  };
  /** A new point joined to `from`, at a place or beside it. */
  const add = (from = chosen ?? points.at(-1), place?: { x: number; y: number }) => {
    let record: Json = blankRecord(value, name, fields);
    const set = (at: string[], now: Json) => {
      record = withValue(record, at, now) ?? record;
    };
    set(xAt, tidy(place?.x ?? (from?.x ?? 0) + gap));
    set(yAt, tidy(place?.y ?? from?.y ?? 0));
    const own = from && valueAt(from.value, ["id"]);
    // A one-way line leads to the new point, so the one it comes from names it.
    set(linksAt, from && !oneWay ? [typeof own === "number" ? own : from.id] : []);
    const next = withEntry(value, record as { [key: string]: Json });
    if (from && oneWay) {
      const made = entriesOf(next.data).find(({ id }) => id === next.id)?.value.id;
      const names = [...linksOf(from), typeof made === "number" ? made : next.id];
      next.data = withValue(next.data, [from.key, ...linksAt], names) ?? next.data;
    }
    onEdit([], next.data);
    setChosenId(next.id);
  };
  const remove = (point: TreePoint) => {
    let next = value as Json;
    for (const other of points)
      if (other.links.includes(point.id))
        next =
          withValue(
            next,
            [other.key, ...linksAt],
            linksOf(other).filter((one) => textOf(one) !== point.id),
          ) ?? next;
    setChosenId(null);
    onEdit([], withoutEntry(next, point.key));
  };
  const press = (point: TreePoint) => {
    if (mode === "try") setTaken(pressed(points, taken, point.id, oneWay));
    else setChosenId(point.id);
  };
  const radiusOf = (point: TreePoint) =>
    gap * (0.16 + 0.07 * clamp(numberOf(valueAt(point.value, placeOf(size ?? ""))) || 1, 1, 3));
  /** How far a point reaches from its middle, sideways and up. */
  const reachOf = (point: TreePoint) =>
    cards ? { x: half, y: gap * 0.25 } : { x: radiusOf(point), y: radiusOf(point) };
  /** The point a line let go at this place would join. */
  const under = (at: { x: number; y: number }, but: string) =>
    points.find((point) => {
      const reach = reachOf(point);
      return (
        point.id !== but &&
        Math.abs(point.x - at.x) < reach.x + gap * 0.08 &&
        Math.abs(point.y - at.y) < reach.y + gap * 0.08
      );
    });
  const pulled = drag?.of === "line" ? byId.get(drag.id) : undefined;
  const target = drag?.of === "line" ? under(drag, drag.id) : undefined;
  const focusOn = (point: TreePoint) => {
    setChosenId(point.id);
    svg.current?.querySelector<SVGElement>(`[data-point="${CSS.escape(point.id)}"]`)?.focus();
  };

  const costLabel = fields.find(({ key }) => key === cost)?.label ?? "";
  /** What stands under a card's name: where a build begins, or what it costs. */
  const priceOf = (point: TreePoint) =>
    point.start
      ? m.editorTreeStart()
      : cost
        ? `${costLabel} ${written(totalOf([point], new Set([point.id]), cost))}`.trim()
        : "";
  const joined = [...((chosen && neighborsOf(points, oneWay).get(chosen.id)) ?? [])].flatMap(
    (id) => byId.get(id) ?? [],
  );
  // With one picked, what it is not joined to steps back, so its own lines stand out.
  const near = new Set(
    mode === "edit" && chosen && !drag && joiningId === null
      ? [chosen.id, ...joined.map(({ id }) => id)]
      : points.map(({ id }) => id),
  );
  const far = { opacity: 0.45 };
  const step = { transition: "opacity var(--dur-med) var(--ease-out)" };
  const stop = chosen?.id ?? points.find((point) => point.start)?.id ?? points[0]?.id;
  // Names are drawn only while they can be read.
  const named = shown.w / gap < 14;
  const lineOf = ([a, b]: [string, string]) => {
    const [from, to] = [byId.get(a), byId.get(b)];
    const lit = mode === "try" && taken.has(a) && taken.has(b);
    if (!from || !to) return null;
    const id = `${a} ${b}`;
    const bare = mode === "edit" && !drag && over === id;
    const stroke = lit ? "var(--accent)" : bare ? "var(--hot)" : "var(--control-edge)";
    const [midX, midY] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
    const tip = gap * 0.07;
    // Straight up and down it leaves and arrives; at its middle it runs with twice the sideways way.
    const way = cards
      ? `M${from.x} ${from.y}C${from.x} ${midY} ${to.x} ${midY} ${to.x} ${to.y}`
      : `M${from.x} ${from.y}L${to.x} ${to.y}`;
    const turn = (Math.atan2(to.y - from.y, (to.x - from.x) * (cards ? 2 : 1)) * 180) / Math.PI;
    return (
      <g
        key={id}
        data-line={id}
        ref={drawsItself}
        style={{
          ...step,
          ...(near.size < points.length && a !== chosen?.id && b !== chosen?.id && over !== id
            ? far
            : {}),
        }}
        onPointerEnter={() => setOver(id)}
        onPointerLeave={() => setOver(null)}
      >
        <path
          data-line-way=""
          d={way}
          fill="none"
          stroke={stroke}
          strokeWidth={gap * (lit ? 0.05 : 0.025)}
        />
        {oneWay && (
          <path
            d={`M${-tip} ${-tip}L${tip} 0L${-tip} ${tip}Z`}
            fill={stroke}
            transform={`translate(${midX} ${midY}) rotate(${turn})`}
          />
        )}
        {mode === "edit" && (
          // A line is thin, so a wider clear one is what the pointer finds.
          <path
            data-line-reach=""
            d={way}
            fill="none"
            stroke="transparent"
            strokeWidth={gap * 0.2}
          />
        )}
        {(bare || (mode === "edit" && !drag && (a === chosen?.id || b === chosen?.id))) && (
          // biome-ignore lint/a11y/noStaticElementInteractions: the keyboard has the same beside the point's own fields
          <g
            data-line-remove=""
            style={{ cursor: "pointer" }}
            transform={`translate(${midX} ${midY}) scale(${gap / 100})`}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              setOver(null);
              part(from, to);
            }}
          >
            <title>{m.editorTreePart()}</title>
            <rect
              x="-11"
              y="-11"
              width="22"
              height="22"
              rx="5"
              fill="var(--bg-2)"
              stroke={bare ? "var(--danger)" : "var(--control-edge)"}
              strokeWidth="2"
            />
            <path
              d="M-4 -4L4 4M4 -4L-4 4"
              stroke={bare ? "var(--danger)" : "var(--fg-1)"}
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
        )}
      </g>
    );
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape stops joining wherever the focus is in here
    <div
      style={column("var(--space-3)")}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || joiningId === null) return;
        event.stopPropagation();
        setJoiningId(null);
      }}
    >
      <div style={row("var(--space-3)")}>
        <GroupedPills
          name={m.editorTreeMode()}
          htmlName="skill-tree-mode"
          value={mode}
          options={[
            { value: "edit", label: m.editorTreeEdit() },
            { value: "try", label: m.editorTreeTry() },
          ]}
          onChange={(next) => {
            setMode(next);
            setJoiningId(null);
          }}
        />
        {mode === "edit" && (
          <span style={{ marginInlineStart: "auto" }}>
            <Button size="sm" variant="secondary" onClick={() => add()}>
              {m.editorAdd()}
            </Button>
          </span>
        )}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-4)" }}>
        <div style={{ position: "relative", display: "grid", flex: "99 1 340px", minWidth: 0 }}>
          {/* biome-ignore lint/a11y/useSemanticElements: a drawing whose points are the controls */}
          <svg
            ref={svg}
            role="group"
            aria-label={mode === "try" ? m.editorTreeTry() : m.editorTreeEdit()}
            viewBox={`${shown.x} ${shown.y} ${shown.w} ${height}`}
            style={{
              ...frame,
              // Dots like graph paper, so it reads as ground to move things on.
              background:
                "radial-gradient(var(--bg-3) 1.5px, transparent 1.6px) 0 0 / 20px 20px, var(--bg-1)",
              width: "100%",
              boxSizing: "border-box",
              height: "min(62vh, 640px)",
              minHeight: 320,
              touchAction: "none",
              cursor: drag?.of === "view" ? "grabbing" : "grab",
            }}
            onPointerDown={(event) => {
              moved.current = false;
              setDrag({ of: "view", from: shown, px: event.clientX, py: event.clientY });
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (!drag) return;
              if (drag.of === "view") {
                const by = shown.w / event.currentTarget.getBoundingClientRect().width;
                const [dx, dy] = [event.clientX - drag.px, event.clientY - drag.py];
                if (Math.hypot(dx, dy) > 3) moved.current = true;
                if (moved.current)
                  look({ ...drag.from, x: drag.from.x - dx * by, y: drag.from.y - dy * by });
                return;
              }
              const at = placeUnder(event);
              if (drag.of === "line") {
                setDrag({ ...drag, ...at });
                return;
              }
              const [x, y] = [at.x - drag.dx, at.y - drag.dy];
              if (Math.hypot(x - drag.x, y - drag.y) > gap * 0.04) moved.current = true;
              if (moved.current) setDrag({ ...drag, x: tidy(x), y: tidy(y) });
            }}
            onPointerUp={() => {
              const point = drag?.of === "point" ? byId.get(drag.id) : undefined;
              if (point && moved.current) move(point, point.x, point.y);
              else if (drag?.of === "line" && pulled) {
                if (target) join(pulled, target);
                // Let go on empty ground, the line makes a point there; beside its own, nothing.
                else if (Math.hypot(drag.x - pulled.x, drag.y - pulled.y) > gap * 0.5)
                  add(pulled, drag);
              } else if (drag?.of === "view" && !moved.current) {
                setChosenId(null);
                setJoiningId(null);
              }
              setDrag(null);
            }}
            onPointerCancel={() => setDrag(null)}
            onDoubleClick={(event) => {
              if (!(event.target as Element).closest("[data-point], [data-line]"))
                zoom(1 / STEP, placeUnder(event));
            }}
            onKeyDown={(event) => {
              if (event.metaKey || event.ctrlKey || event.altKey) return;
              if (event.key === "+" || event.key === "=") zoom(1 / STEP);
              else if (event.key === "-") zoom(STEP);
              else if (event.key === "0") setView(null);
              else return;
              event.preventDefault();
            }}
          >
            {linesOf(points, oneWay).map(lineOf)}
            {pulled && drag?.of === "line" && (
              <line
                x1={pulled.x}
                y1={pulled.y}
                x2={target?.x ?? drag.x}
                y2={target?.y ?? drag.y}
                stroke="var(--hot)"
                strokeWidth={gap * 0.04}
                strokeDasharray={target ? undefined : `${gap * 0.1} ${gap * 0.07}`}
                style={{ pointerEvents: "none" }}
              />
            )}
            {points.map((point) => {
              const r = radiusOf(point);
              const reach = reachOf(point);
              const lit =
                mode === "try"
                  ? taken.has(point.id)
                  : point.id === (target ?? chosen)?.id || point.id === joiningId;
              const dots =
                mode === "edit" &&
                !drag &&
                (over === point.id || (!over && point.id === chosen?.id));
              return (
                // biome-ignore lint/a11y/useSemanticElements: a point on a drawing has no element of its own
                <g
                  key={point.id}
                  role="button"
                  data-point={point.id}
                  tabIndex={point.id === stop ? 0 : -1}
                  aria-label={called(point)}
                  aria-pressed={lit}
                  aria-keyshortcuts={mode === "edit" ? "J Delete" : undefined}
                  style={{
                    cursor: "pointer",
                    outline: "none",
                  }}
                  onPointerEnter={() => setOver(point.id)}
                  onPointerLeave={() => setOver(null)}
                  onFocus={(event) => {
                    if (!event.target.matches(":focus-visible")) return;
                    setChosenId(point.id);
                    setFocusId(point.id);
                  }}
                  onBlur={() => setFocusId(null)}
                  onPointerDown={(event) => {
                    event.stopPropagation();
                    moved.current = false;
                    if (mode === "try") return;
                    const from = joiningId === null ? undefined : byId.get(joiningId);
                    if (from && from.id !== point.id) {
                      join(from, point);
                      setJoiningId(null);
                      return;
                    }
                    const at = placeUnder(event);
                    svg.current?.setPointerCapture(event.pointerId);
                    setChosenId(point.id);
                    if ((event.target as Element).closest("[data-dot]")) {
                      setDrag({ of: "line", id: point.id, ...at });
                      return;
                    }
                    setDrag({
                      of: "point",
                      id: point.id,
                      dx: at.x - point.x,
                      dy: at.y - point.y,
                      x: point.x,
                      y: point.y,
                    });
                  }}
                  onClick={() => {
                    if (mode === "try") press(point);
                  }}
                  onKeyDown={(event) => {
                    if (event.metaKey || event.ctrlKey) return;
                    const joining = joiningId === null ? undefined : byId.get(joiningId);
                    if (joining && (event.key === "Enter" || event.key === "Escape")) {
                      if (event.key === "Enter") join(joining, point);
                      setJoiningId(null);
                      event.preventDefault();
                      event.stopPropagation();
                      return;
                    }
                    const to = (
                      {
                        ArrowLeft: [-1, 0],
                        ArrowRight: [1, 0],
                        ArrowUp: [0, -1],
                        ArrowDown: [0, 1],
                      } as const
                    )[event.key];
                    if (to && event.altKey && mode === "edit")
                      move(point, point.x + to[0] * snap, point.y + to[1] * snap);
                    else if (to) {
                      const next = towards(points, point, to);
                      if (next) focusOn(next);
                    } else if (event.key === "Enter" || event.key === " ") press(point);
                    else if (event.key === "Delete" && mode === "edit") remove(point);
                    else if (event.key.toLowerCase() === "j" && mode === "edit" && !event.altKey)
                      setJoiningId(point.id);
                    else return;
                    event.preventDefault();
                  }}
                >
                  <title>{called(point)}</title>
                  {focusId === point.id && (
                    <rect
                      x={point.x - reach.x - gap * 0.07}
                      y={point.y - reach.y - gap * 0.07}
                      width={2 * reach.x + gap * 0.14}
                      height={2 * reach.y + gap * 0.14}
                      rx={gap * 0.14}
                      fill="none"
                      stroke="var(--hot)"
                      strokeWidth={gap * 0.03}
                    />
                  )}
                  {/* One that steps back still hides the line that runs behind it. */}
                  {cards ? (
                    <rect
                      x={point.x - reach.x}
                      y={point.y - reach.y}
                      width={2 * reach.x}
                      height={2 * reach.y}
                      rx={gap * 0.08}
                      fill="var(--bg-1)"
                    />
                  ) : (
                    <circle cx={point.x} cy={point.y} r={r} fill="var(--bg-1)" />
                  )}
                  <g style={{ ...step, ...(near.has(point.id) || over === point.id ? {} : far) }}>
                    {cards ? (
                      <PointCard
                        x={point.x}
                        y={point.y}
                        half={(half * 100) / gap}
                        scale={gap / 100}
                        name={named || lit ? called(point) : ""}
                        under={named || lit ? priceOf(point) : ""}
                        lit={lit}
                      />
                    ) : (
                      <>
                        <circle
                          data-face=""
                          cx={point.x}
                          cy={point.y}
                          r={r}
                          fill={mode === "try" && lit ? "var(--accent)" : "var(--bg-2)"}
                          stroke={
                            lit
                              ? "var(--accent)"
                              : point.start
                                ? "var(--fg-1)"
                                : "var(--control-edge)"
                          }
                          strokeWidth={gap * (lit || point.start ? 0.05 : 0.025)}
                        />
                        <PointFace
                          path={picture ? textOf(valueAt(point.value, placeOf(picture))) : ""}
                          letter={[...called(point)][0]?.toUpperCase() ?? ""}
                          read={readPicture}
                          x={point.x}
                          y={point.y}
                          r={r}
                          lit={mode === "try" && lit}
                        />
                        {(named || lit) && (
                          <text
                            x={point.x}
                            y={point.y + r + gap * 0.17}
                            textAnchor="middle"
                            fontSize={gap * 0.13}
                            fill="var(--fg-1)"
                            // An edge of the ground's own color, so a line behind the name never crosses it.
                            stroke="var(--bg-1)"
                            strokeWidth={gap * 0.05}
                            style={{
                              paintOrder: "stroke",
                              pointerEvents: "none",
                              userSelect: "none",
                            }}
                          >
                            {called(point)}
                          </text>
                        )}
                      </>
                    )}
                  </g>
                  {dots &&
                    [0, 1, 2, 3].map((turn) => {
                      const [dx, dy] = [
                        Math.cos((turn * Math.PI) / 2),
                        Math.sin((turn * Math.PI) / 2),
                      ];
                      return (
                        <g key={turn} data-dot="" style={{ cursor: "crosshair" }}>
                          <title>{m.editorTreeDot()}</title>
                          <circle
                            cx={point.x + dx * reach.x}
                            cy={point.y + dy * reach.y}
                            r={gap * 0.12}
                            fill="transparent"
                          />
                          <circle
                            cx={point.x + dx * reach.x}
                            cy={point.y + dy * reach.y}
                            r={gap * 0.06}
                            fill="var(--hot)"
                            stroke="var(--bg-0)"
                            strokeWidth={gap * 0.02}
                          />
                        </g>
                      );
                    })}
                </g>
              );
            })}
          </svg>
          <ViewControls
            moved={view !== null}
            canZoomIn={shown.w > gap * 2}
            onZoom={(way) => zoom(way > 0 ? 1 / STEP : STEP)}
            onReset={() => setView(null)}
            style={{
              position: "absolute",
              bottom: "var(--space-3)",
              insetInlineEnd: "var(--space-3)",
            }}
          />
        </div>
        <section
          aria-label={mode === "try" ? m.editorTreeTry() : m.editorTreeEdit()}
          style={{ ...details, flex: "1 1 260px" }}
        >
          {mode === "try" ? (
            <>
              <h3 style={heading}>{m.editorTreeTry()}</h3>
              <p role="status" style={{ margin: 0, fontWeight: 600 }}>
                {m.editorTreePoints({ count: written(totalOf(points, taken, cost)) })}
              </p>
              {totals.map(({ key, label }) => (
                <span key={key} style={{ display: "flex", gap: "var(--space-3)" }}>
                  <span style={{ flex: 1, color: "var(--fg-2)" }}>{label}</span>
                  <span style={{ fontWeight: 600 }}>{written(totalOf(points, taken, key))}</span>
                </span>
              ))}
              <span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={taken.size === 0}
                  onClick={() => setTaken(new Set())}
                >
                  {m.editorTreeClear()}
                </Button>
              </span>
            </>
          ) : chosen ? (
            <>
              <GameRecord
                key={chosen.id}
                fields={fields}
                value={chosen.value as { [key: string]: Json }}
                saved={entriesOf(saved).find(({ id }) => id === chosen.id)?.value}
                name={called(chosen)}
                onEdit={(at, now) => onEdit([chosen.key, ...at], now)}
                readPicture={readPicture}
                properties={properties}
              />
              <div style={group}>
                <h3 style={heading}>{m.editorTreeJoined()}</h3>
                {joined.length === 0 && <span style={small}>{m.editorNothingYet()}</span>}
                {joined.map((other) => (
                  <span
                    key={other.id}
                    style={{
                      ...frame,
                      ...row("var(--space-2)"),
                      flexWrap: "nowrap",
                      paddingInlineStart: "var(--space-3)",
                    }}
                  >
                    <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                      {called(other)}
                    </span>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={m.editorTreePartFrom({ name: called(other) })}
                      onClick={() => part(chosen, other)}
                    >
                      {m.editorRemove()}
                    </Button>
                  </span>
                ))}
                <span role="status" style={small}>
                  {joiningId !== null && <KeyWords>{m.editorTreeJoinPick()}</KeyWords>}
                </span>
                <span>
                  <Button
                    size="sm"
                    variant="secondary"
                    aria-pressed={joiningId !== null}
                    onClick={() => setJoiningId(joiningId === null ? chosen.id : null)}
                  >
                    {joiningId === null ? m.editorTreeJoin() : m.editorTreeJoinStop()}
                  </Button>
                </span>
              </div>
              <div style={group}>
                <span>
                  <Button size="sm" variant="danger" onClick={() => remove(chosen)}>
                    {m.editorRemove()}
                  </Button>
                </span>
              </div>
            </>
          ) : (
            <span style={small}>
              {points.length === 0 ? m.editorNothingYet() : m.editorPickOne()}
            </span>
          )}
        </section>
      </div>
      <span style={small}>{mode === "try" ? m.editorTreeTryHint() : m.editorTreeHint()}</span>
    </div>
  );
}

/** A point as a card. It is drawn at a hundred to the usual distance, so its letters keep a size a browser lays out. */
function PointCard({
  x,
  y,
  half,
  scale,
  name,
  under,
  lit,
}: {
  x: number;
  y: number;
  half: number;
  scale: number;
  name: string;
  under: string;
  lit: boolean;
}) {
  const line: CSSProperties = {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    maxWidth: "100%",
  };
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <rect
        x={-half}
        y="-22"
        width={half * 2}
        height="50"
        rx="8"
        fill="var(--control-edge)"
        opacity="0.5"
      />
      <rect
        data-face=""
        x={-half}
        y="-25"
        width={half * 2}
        height="50"
        rx="8"
        fill="var(--bg-2)"
        stroke={lit ? "var(--accent)" : "var(--control-edge)"}
        strokeWidth={lit ? 4 : 2}
      />
      <foreignObject
        x={-half + 3}
        y="-23"
        width={half * 2 - 6}
        height="46"
        style={{ pointerEvents: "none" }}
      >
        <div
          style={{
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "var(--font-ui)",
            fontSize: 13,
            lineHeight: 1.15,
            textAlign: "center",
            color: "var(--fg-1)",
            userSelect: "none",
          }}
        >
          <span
            style={{
              // A long name takes a second line before it is cut; its whole name is read out and in its fields.
              fontWeight: 600,
              display: "-webkit-box",
              overflow: "hidden",
              WebkitBoxOrient: "vertical",
              WebkitLineClamp: 2,
              overflowWrap: "anywhere",
            }}
          >
            {name}
          </span>
          {under && <span style={{ ...line, color: "var(--fg-2)", fontSize: 12 }}>{under}</span>}
        </div>
      </foreignObject>
    </g>
  );
}

/** What a point shows inside: its picture, or its first letter. */
function PointFace({
  path,
  letter,
  read,
  x,
  y,
  r,
  lit,
}: {
  path: string;
  letter: string;
  read: PictureReader | undefined;
  x: number;
  y: number;
  r: number;
  lit: boolean;
}) {
  const url = usePicture(path, read);
  if (url)
    return <image href={url} x={x - r * 0.7} y={y - r * 0.7} width={r * 1.4} height={r * 1.4} />;
  return (
    <text
      x={x}
      y={y + r * 0.33}
      textAnchor="middle"
      fontSize={r * 0.95}
      fill={lit ? "var(--on-accent)" : "var(--fg-2)"}
      style={{ pointerEvents: "none", userSelect: "none", fontFamily: "var(--font-title)" }}
    >
      {letter}
    </text>
  );
}
