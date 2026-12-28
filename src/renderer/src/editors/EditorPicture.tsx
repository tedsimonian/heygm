import {
  entriesOf,
  isObject,
  type Json,
  numberOf,
  placeOf,
  textOf,
  valueAt,
} from "@shared/editors/data";
import type { Editor, EditorData } from "@shared/editors/editor";
import { tileColor, tilesOf } from "../design/game/MapGrid";

const W = 240;
const H = 130;

const Bars = ({ values }: { values: readonly number[] }) => {
  const shown = values.slice(0, 24);
  const most = Math.max(...shown, 1);
  const wide = 200 / Math.max(1, shown.length);
  return shown.map((now, n) => (
    <rect
      // biome-ignore lint/suspicious/noArrayIndexKey: a bar is its place in the list
      key={n}
      x={20 + n * wide}
      y={112 - (now / most) * 92}
      width={wide * 0.8}
      height={Math.max(2, (now / most) * 92)}
      rx="2"
      fill={n === shown.length - 1 ? "var(--accent)" : "var(--control-edge)"}
    />
  ));
};

const Boxes = ({ names }: { names: readonly string[] }) => {
  const shown = names.slice(0, 8);
  const left = (W - Math.min(4, shown.length) * 50 + 6) / 2;
  const top = (H - Math.ceil(shown.length / 4) * 50 + 6) / 2;
  return shown.map((name, n) => {
    const [x, y] = [left + (n % 4) * 50, top + Math.floor(n / 4) * 50];
    return (
      // biome-ignore lint/suspicious/noArrayIndexKey: a box is its place in the list
      <g key={n}>
        <rect
          x={x}
          y={y}
          width="44"
          height="44"
          rx="6"
          fill="var(--bg-3)"
          stroke="var(--control-line)"
          strokeWidth="2"
        />
        <text
          x={x + 22}
          y={y + 30}
          textAnchor="middle"
          fontSize="22"
          fill={["var(--hot)", "var(--accent)", "var(--warn)"][n % 3]}
          style={{ fontFamily: "var(--font-title)" }}
        >
          {[...name][0]?.toUpperCase()}
        </text>
      </g>
    );
  });
};

/** A small drawing of what the editor's first part shows, from the game's own data. */
function drawn(editor: Editor, data: EditorData) {
  const of = (bound: { "@path": string }) => valueAt(data, placeOf(bound["@path"]));
  const records = (value: Json | undefined) => entriesOf(value).map((entry) => entry.value);
  for (const part of editor.components)
    switch (part.component) {
      case "Collection":
      case "Table":
        return (
          <Boxes
            names={records(of(part.items)).map((one) => textOf(valueAt(one, placeOf(part.name))))}
          />
        );
      case "Curve":
        return (
          <Bars
            values={[of(part.points)]
              .flat()
              .map((one) => numberOf(isObject(one) ? valueAt(one, placeOf(part.y ?? "")) : one))}
          />
        );
      case "Chances":
        return (
          <Bars
            values={records(of(part.items)).map((one) =>
              numberOf(valueAt(one, placeOf(part.weight))),
            )}
          />
        );
      case "SkillTree": {
        const points = entriesOf(of(part.nodes)).map(({ id, value }) => {
          const links = valueAt(value, placeOf(part.links));
          return {
            id,
            x: numberOf(valueAt(value, placeOf(part.x))),
            y: numberOf(valueAt(value, placeOf(part.y))),
            links: Array.isArray(links) ? links.map(textOf) : [],
          };
        });
        const [xs, ys] = [points.map(({ x }) => x), points.map(({ y }) => y)];
        const [left, top] = [Math.min(...xs), Math.min(...ys)];
        const [wide, tall] = [Math.max(...xs) - left, Math.max(...ys) - top];
        const by = Math.min(190 / (wide || 1), 86 / (tall || 1));
        const spot = new Map(
          points.map(({ id, x, y }) => [
            id,
            { x: W / 2 + (x - left - wide / 2) * by, y: H / 2 + (y - top - tall / 2) * by },
          ]),
        );
        return (
          <>
            {points.flatMap(({ id, links }) =>
              links.map((to) => (
                <line
                  key={`${id} ${to}`}
                  x1={spot.get(id)?.x}
                  y1={spot.get(id)?.y}
                  x2={(spot.get(to) ?? spot.get(id))?.x}
                  y2={(spot.get(to) ?? spot.get(id))?.y}
                  stroke="var(--control-edge)"
                  strokeWidth="2"
                />
              )),
            )}
            {[...spot].map(([id, { x, y }]) => (
              <rect
                key={id}
                x={x - 8}
                y={y - 6}
                width="16"
                height="12"
                rx="3"
                fill="var(--accent)"
              />
            ))}
          </>
        );
      }
      case "MapGrid": {
        const rows = tilesOf(of(part.rows)).slice(0, 60);
        const wide = Math.min(60, Math.max(1, ...rows.map((line) => line.length)));
        const by = Math.min(208 / wide, 110 / Math.max(1, rows.length));
        const [x, y] = [(W - by * wide) / 2, (H - by * rows.length) / 2];
        return rows.map((line, down) =>
          line.slice(0, wide).map((tile, across) => {
            const n = part.tiles.findIndex((one) => one.value === tile);
            return (
              n >= 0 && (
                <rect
                  // biome-ignore lint/suspicious/noArrayIndexKey: a tile is its place on the map
                  key={`${across} ${down}`}
                  x={x + across * by}
                  y={y + down * by}
                  width={by + 0.3}
                  height={by + 0.3}
                  fill={tileColor(part.tiles, n)}
                />
              )
            );
          }),
        );
      }
    }
  // An editor of single fields: sliders, each at a place of its own.
  return [36, 65, 94].map((y, n) => (
    <g key={y}>
      <rect x="30" y={y - 3} width="180" height="6" rx="3" fill="var(--control-line)" />
      <rect x="30" y={y - 3} width={60 + n * 45} height="6" rx="3" fill="var(--accent)" />
      <rect x={84 + n * 45} y={y - 10} width="12" height="20" rx="4" fill="var(--fg-1)" />
    </g>
  ));
}

/** What an editor looks like at a glance, on its card in the list of all editors. */
export function EditorPicture({ editor, data }: { editor: Editor | null; data: EditorData }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {editor && drawn(editor, data)}
    </svg>
  );
}
