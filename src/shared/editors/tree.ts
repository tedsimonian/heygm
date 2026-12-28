import { type Json, numberOf, placeOf, valueAt } from "./data";

/**
 * A tree of points joined by lines (docs/game-editors.md, "The parts"), such as
 * a passive tree: who is joined to whom, and what a build that takes some of
 * the points costs and adds up to.
 */

export type TreePoint = {
  id: string;
  /** Where the point's record sits in the list. */
  key: string;
  value: Json;
  x: number;
  y: number;
  links: string[];
  start: boolean;
};

type Neighbors = ReadonlyMap<string, ReadonlySet<string>>;

/**
 * Each point's neighbors, whichever side of the line names the other. With
 * `oneWay` a line leads only from the point that names it.
 */
export function neighborsOf(points: readonly TreePoint[], oneWay = false): Neighbors {
  const joined = new Map(points.map(({ id }) => [id, new Set<string>()]));
  for (const { id, links } of points)
    for (const to of links) {
      if (to === id || !joined.has(to)) continue;
      joined.get(id)?.add(to);
      if (!oneWay) joined.get(to)?.add(id);
    }
  return joined;
}

/** Every line once, as the two ids it joins, the one it leads from first. */
export function linesOf(points: readonly TreePoint[], oneWay = false): [string, string][] {
  const lines: [string, string][] = [];
  for (const [id, others] of neighborsOf(points, oneWay))
    for (const other of others) if (oneWay || id < other) lines.push([id, other]);
  return lines;
}

const startsOf = (points: readonly TreePoint[]): string[] => {
  const marked = points.filter(({ start }) => start).map(({ id }) => id);
  return marked.length > 0 ? marked : points.slice(0, 1).map(({ id }) => id);
};

/** The points reached from `from` in as few steps as can be, each with the one before it. */
function reached(
  from: Iterable<string>,
  neighbors: Neighbors,
  inside: (id: string) => boolean,
): Map<string, string | null> {
  const before = new Map<string, string | null>([...from].map((id) => [id, null]));
  // A Map walks what is added to it on the way, so this is a queue.
  for (const id of before.keys())
    for (const next of neighbors.get(id) ?? [])
      if (!before.has(next) && inside(next)) before.set(next, id);
  return before;
}

/**
 * A press on a point while trying a build. A new point is taken with the
 * shortest way to it; one already taken goes, with all that hung on it.
 */
export function pressed(
  points: readonly TreePoint[],
  taken: ReadonlySet<string>,
  id: string,
  oneWay = false,
): Set<string> {
  const neighbors = neighborsOf(points, oneWay);
  const starts = startsOf(points);
  if (taken.has(id)) {
    const left = (one: string) => one !== id && taken.has(one);
    return new Set(reached(starts.filter(left), neighbors, left).keys());
  }
  const held = [...taken].filter((one) => neighbors.has(one));
  const before = reached(held.length > 0 ? [...held, ...starts] : starts, neighbors, () => true);
  if (!before.has(id)) return new Set(taken);
  const next = new Set(taken);
  for (let at: string | null | undefined = id; at; at = before.get(at)) next.add(at);
  return next;
}

/** A field's sum over the points taken; a point with no cost counts as one. */
export function totalOf(
  points: readonly TreePoint[],
  taken: ReadonlySet<string>,
  key: string | undefined,
): number {
  let sum = 0;
  for (const { id, value } of points)
    if (taken.has(id)) sum += key === undefined ? 1 : numberOf(valueAt(value, placeOf(key)));
  return Math.round(sum * 1000) / 1000;
}

/** The nearest point in a direction, for the arrow keys. */
export function towards(
  points: readonly TreePoint[],
  from: TreePoint,
  [dx, dy]: readonly [number, number],
): TreePoint | null {
  let best: { point: TreePoint; far: number } | null = null;
  for (const point of points) {
    const x = point.x - from.x;
    const y = point.y - from.y;
    const ahead = x * dx + y * dy;
    if (point.id === from.id || ahead <= 0) continue;
    const aside = Math.abs(x * dy - y * dx);
    const far = ahead + aside * 2;
    if (!best || far < best.far) best = { point, far };
  }
  return best?.point ?? null;
}
