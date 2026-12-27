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
import { useEffect, useRef, useState } from "react";
import { Button } from "../core/Button";
import { GroupedPills } from "../core/GroupedPills";
import { IconButton } from "../core/IconButton";
import { blankRecord } from "./Collection";
import { GameRecord } from "./GameField";
import type { PropertyEdits } from "./Properties";
import {
  clamp,
  column,
  frame,
  type GameEdit,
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
};

type View = { x: number; y: number; w: number };
type Drag =
  | { of: "view"; from: View; px: number; py: number }
  | { of: "point"; id: string; dx: number; dy: number; x: number; y: number }
  /** A line being pulled from a point's dot, to where the pointer is. */
  | { of: "line"; id: string; x: number; y: number };

/** The usual distance from a point to its nearest: what every size on the drawing follows. */
function spacingOf(points: readonly TreePoint[]): number {
  if (points.length < 2) return 100;
  // A big tree is measured by a sample of its points.
  const every = Math.ceil(points.length / 60);
  const near = points
    .filter((_, n) => n % every === 0)
    .map((from) =>
      points.reduce((least, to) => {
        const far = Math.hypot(to.x - from.x, to.y - from.y);
        return to.id !== from.id && far > 0 && far < least ? far : least;
      }, Number.POSITIVE_INFINITY),
    )
    .filter(Number.isFinite)
    .sort((a, b) => a - b);
  return near[Math.floor(near.length / 2)] ?? 100;
}

function around(points: readonly TreePoint[], spacing: number, shape: number): View {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [left, right] = [Math.min(...xs) - spacing, Math.max(...xs) + spacing];
  const [top, bottom] = [Math.min(...ys) - spacing, Math.max(...ys) + spacing];
  const w = Math.max(right - left, (bottom - top) * shape, spacing * 4);
  return { w, x: (left + right - w) / 2, y: (top + bottom - w / shape) / 2 };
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
}: SkillTreeProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [mode, setMode] = useState<"edit" | "try">("edit");
  const [chosenId, setChosenId] = useState<string | null>(null);
  // The point a line is being drawn from by keyboard, until another is picked.
  const [joiningId, setJoiningId] = useState<string | null>(null);
  // The point, or the line, under the pointer: it shows its dots, or its ×.
  const [over, setOver] = useState<string | null>(null);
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
  const spacing = useRef(0);
  if (!spacing.current && points.length > 0) spacing.current = spacingOf(points);
  const gap = spacing.current || 100;
  const snap = roundStep(gap / 20);
  const chosen = chosenId === null ? undefined : byId.get(chosenId);
  const called = (point: TreePoint) => textOf(valueAt(point.value, placeOf(name))) || point.id;
  const shown = view ?? around(points, gap, shape);
  const height = shown.w / shape;

  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const watch = new ResizeObserver(([entry]) => {
      const box = entry?.contentRect;
      if (box?.width && box.height) setShape(box.width / box.height);
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, []);

  /** Zooms about a place on the drawing, so what is under the pointer stays there. */
  const zoom = (times: number, about = { x: shown.x + shown.w / 2, y: shown.y + height / 2 }) => {
    const w = clamp(shown.w * times, gap * 2, around(points, gap, shape).w * 3);
    const by = w / shown.w;
    setView({ w, x: about.x - (about.x - shown.x) * by, y: about.y - (about.y - shown.y) * by });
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
    let record: Json = blankRecord(value, name);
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
  /** The point a line let go at this place would join. */
  const under = (at: { x: number; y: number }, but: string) =>
    points.find(
      (point) =>
        point.id !== but &&
        Math.hypot(point.x - at.x, point.y - at.y) < radiusOf(point) + gap * 0.12,
    );
  const pulled = drag?.of === "line" ? byId.get(drag.id) : undefined;
  const target = drag?.of === "line" ? under(drag, drag.id) : undefined;
  const focusOn = (point: TreePoint) => {
    setChosenId(point.id);
    svg.current?.querySelector<SVGElement>(`[data-point="${CSS.escape(point.id)}"]`)?.focus();
  };

  const joined = [...((chosen && neighborsOf(points, oneWay).get(chosen.id)) ?? [])].flatMap(
    (id) => byId.get(id) ?? [],
  );
  const stop = chosen?.id ?? points.find((point) => point.start)?.id ?? points[0]?.id;
  // Names are drawn only while they can be read.
  const named = shown.w / gap < 14;
  const lineOf = ([a, b]: [string, string]) => {
    const [from, to] = [byId.get(a), byId.get(b)];
    const lit = mode === "try" && taken.has(a) && taken.has(b);
    if (!from || !to) return null;
    const id = `${a} ${b}`;
    const bare = mode === "edit" && !drag && over === id;
    const stroke = lit || bare ? "var(--accent)" : "var(--line-2)";
    const [midX, midY] = [(from.x + to.x) / 2, (from.y + to.y) / 2];
    const turn = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    const tip = gap * 0.07;
    return (
      <g
        key={id}
        data-line={id}
        onPointerEnter={() => setOver(id)}
        onPointerLeave={() => setOver(null)}
      >
        <line
          x1={from.x}
          y1={from.y}
          x2={to.x}
          y2={to.y}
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
          <line
            x1={from.x}
            y1={from.y}
            x2={to.x}
            y2={to.y}
            stroke="transparent"
            strokeWidth={gap * 0.2}
          />
        )}
        {bare && (
          // biome-ignore lint/a11y/noStaticElementInteractions: the keyboard has the same × beside the point's own fields
          <g
            data-line-remove=""
            style={{ cursor: "pointer" }}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              setOver(null);
              part(from, to);
            }}
          >
            <title>{m.editorTreePart()}</title>
            <circle cx={midX} cy={midY} r={gap * 0.13} fill="var(--danger)" />
            <path
              d="M-1 -1L1 1M1 -1L-1 1"
              stroke="var(--bg-0)"
              strokeWidth="0.45"
              strokeLinecap="round"
              transform={`translate(${midX} ${midY}) scale(${gap * 0.045})`}
            />
          </g>
        )}
      </g>
    );
  };

  return (
    <div style={column("var(--space-3)")}>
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
          <Button size="sm" variant="secondary" onClick={() => add()}>
            {m.editorAdd()}
          </Button>
        )}
        <span style={{ marginInlineStart: "auto", ...row("var(--space-1)") }}>
          <IconButton label={m.editorZoomOut()} size={28} onClick={() => zoom(1.25)}>
            −
          </IconButton>
          <IconButton label={m.editorZoomIn()} size={28} onClick={() => zoom(0.8)}>
            +
          </IconButton>
          <Button size="sm" variant="ghost" onClick={() => setView(null)}>
            {m.editorZoomAll()}
          </Button>
        </span>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-4)" }}>
        {/* biome-ignore lint/a11y/useSemanticElements: a drawing whose points are the controls */}
        <svg
          ref={svg}
          role="group"
          aria-label={mode === "try" ? m.editorTreeTry() : m.editorTreeEdit()}
          viewBox={`${shown.x} ${shown.y} ${shown.w} ${height}`}
          style={{
            ...frame,
            background: "var(--bg-0)",
            flex: "3 1 340px",
            minWidth: 0,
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
                setView({ ...drag.from, x: drag.from.x - dx * by, y: drag.from.y - dy * by });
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
        >
          {linesOf(points, oneWay).map(lineOf)}
          {pulled && drag?.of === "line" && (
            <line
              x1={pulled.x}
              y1={pulled.y}
              x2={target?.x ?? drag.x}
              y2={target?.y ?? drag.y}
              stroke="var(--accent)"
              strokeWidth={gap * 0.04}
              strokeDasharray={target ? undefined : `${gap * 0.1} ${gap * 0.07}`}
              style={{ pointerEvents: "none" }}
            />
          )}
          {points.map((point) => {
            const r = radiusOf(point);
            const lit =
              mode === "try"
                ? taken.has(point.id)
                : point.id === (target ?? chosen)?.id || point.id === joiningId;
            const dots =
              mode === "edit" && !drag && (over === point.id || (!over && point.id === chosen?.id));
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
                style={{ cursor: "pointer", outline: "none" }}
                onPointerEnter={() => setOver(point.id)}
                onPointerLeave={() => setOver(null)}
                onFocus={(event) => {
                  if (event.target.matches(":focus-visible")) setChosenId(point.id);
                }}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  moved.current = false;
                  if (mode === "try") return;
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
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={r}
                  fill={mode === "try" && lit ? "var(--accent)" : "var(--bg-2)"}
                  stroke={lit ? "var(--accent)" : point.start ? "var(--fg-1)" : "var(--fg-3)"}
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
                    stroke="var(--bg-0)"
                    strokeWidth={gap * 0.05}
                    style={{ paintOrder: "stroke", pointerEvents: "none", userSelect: "none" }}
                  >
                    {called(point)}
                  </text>
                )}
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
                          cx={point.x + dx * r}
                          cy={point.y + dy * r}
                          r={gap * 0.12}
                          fill="transparent"
                        />
                        <circle
                          cx={point.x + dx * r}
                          cy={point.y + dy * r}
                          r={gap * 0.06}
                          fill="var(--accent)"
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
        <section
          aria-label={mode === "try" ? m.editorTreeTry() : m.editorTreeEdit()}
          style={{
            ...frame,
            ...column("var(--space-4)"),
            flex: "1 1 220px",
            maxWidth: 380,
            padding: "var(--space-5)",
            alignSelf: "start",
          }}
        >
          {mode === "try" ? (
            <>
              <p role="status" style={{ margin: 0, fontSize: "var(--text-md)", fontWeight: 500 }}>
                {m.editorTreePoints({ count: written(totalOf(points, taken, cost)) })}
              </p>
              {totals.map(({ key, label }) => (
                <span key={key} style={{ display: "flex", gap: "var(--space-3)" }}>
                  <span style={{ flex: 1, color: "var(--fg-2)" }}>{label}</span>
                  <span>{written(totalOf(points, taken, key))}</span>
                </span>
              ))}
              <span style={small}>{m.editorTreeTryHint()}</span>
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
                onEdit={(at, now) => onEdit([chosen.key, ...at], now)}
                readPicture={readPicture}
                properties={properties}
              />
              {joined.length > 0 && (
                <div style={column("var(--space-1)")}>
                  <span style={small}>{m.editorTreeJoined()}</span>
                  {joined.map((other) => (
                    <span key={other.id} style={{ ...row("var(--space-2)"), flexWrap: "nowrap" }}>
                      <span style={{ flex: 1 }}>{called(other)}</span>
                      <IconButton
                        label={m.editorTreePartFrom({ name: called(other) })}
                        size={24}
                        onClick={() => part(chosen, other)}
                      >
                        ×
                      </IconButton>
                    </span>
                  ))}
                </div>
              )}
              <span role="status" style={small}>
                {joiningId === null ? m.editorTreeJoinHint() : m.editorTreeJoinPick()}
              </span>
              <div style={row("var(--space-2)")}>
                <Button size="sm" variant="danger" onClick={() => remove(chosen)}>
                  {m.editorRemove()}
                </Button>
              </div>
            </>
          ) : (
            <span style={small}>
              {points.length === 0 ? m.editorNothingYet() : m.editorTreeHint()}
            </span>
          )}
        </section>
      </div>
    </div>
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
