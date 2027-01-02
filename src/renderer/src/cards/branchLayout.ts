import type { BranchPoint } from "@shared/taskBranches";

/**
 * Where the branch drawing puts each point and how its lines run
 * (docs/advanced-information.md, "The branch drawing"): one row for each
 * point, newest first, one column for each line.
 */
export const COLUMN = 22;
/** A row's room around its words, and one line of them: a point has its words, a name at a line's newest, and what starts there. */
const ROOM = 18;
const WORDS = 20;
const BEND = 10;

export type BranchRow =
  | { kind: "point"; point: BranchPoint; y: number; height: number; starts: number[]; tip: boolean }
  | { kind: "gap"; id: string; line: number; count: number; height: number };
export type BranchPath = { id: string; line: number; d: string; faint: boolean };

export const columnX = (line: number): number => COLUMN / 2 + line * COLUMN;

export function branchLayout(points: readonly BranchPoint[]): {
  rows: BranchRow[];
  paths: BranchPath[];
  height: number;
} {
  const places = new Map<string, { line: number; y: number }>();
  const starts = new Map<string, number[]>();
  const named = new Set<number>();
  const byId = new Map(points.map((point) => [point.id, point]));
  for (const point of points) {
    const before = byId.get(point.from[0] ?? "");
    if (before && before.line !== point.line)
      starts.set(before.id, [...(starts.get(before.id) ?? []), point.line]);
  }

  const rows: BranchRow[] = [];
  let top = 0;
  for (const point of points) {
    const tip = !named.has(point.line);
    named.add(point.line);
    const from = starts.get(point.id) ?? [];
    const height = ROOM + WORDS * (1 + Number(tip) + Number(from.length > 0));
    const y = top + height / 2;
    places.set(point.id, { line: point.line, y });
    rows.push({ kind: "point", point, y, height, starts: from, tip });
    top += height;
    if (point.skipped > 0 && point.from.length > 0) {
      rows.push({
        kind: "gap",
        id: `gap-${point.id}`,
        line: point.line,
        count: point.skipped,
        height: WORDS,
      });
      top += WORDS;
    }
  }

  const paths = points.flatMap((point): BranchPath[] => {
    const here = places.get(point.id);
    if (!here) return [];
    const x = columnX(here.line);
    // The oldest save drawn has older ones under it: its line goes on, and fades.
    if (point.from.length === 0)
      return point.skipped > 0
        ? [{ id: `${point.id}-older`, line: here.line, d: `M${x} ${here.y}V${top}`, faint: true }]
        : [];
    return point.from.flatMap((id, nth): BranchPath[] => {
      const before = places.get(id);
      if (!before) return [];
      const bx = columnX(before.line);
      const side = Math.sign(x - bx) * BEND;
      const key = `${point.id}-${id}`;
      if (side === 0)
        return [
          {
            id: key,
            line: here.line,
            d: `M${x} ${here.y}V${before.y}`,
            faint: point.skipped > 0,
          },
        ];
      // A copy leaves the save it started from, then runs up to its first point.
      if (nth === 0)
        return [
          {
            id: key,
            line: here.line,
            d: `M${x} ${here.y}V${before.y - BEND}Q${x} ${before.y} ${x - side} ${before.y}H${bx}`,
            faint: false,
          },
        ];
      // A line that was taken in runs up from its own last point, then across.
      return [
        {
          id: key,
          line: before.line,
          d: `M${bx} ${before.y}V${here.y + BEND}Q${bx} ${here.y} ${bx + side} ${here.y}H${x}`,
          faint: false,
        },
      ];
    });
  });
  return { rows, paths, height: top };
}
