import {
  type Connections,
  type LookAt,
  type Thing,
  type ThingGroup,
  touchedBy,
} from "@shared/editors/connections";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { Button } from "../design";
import { Input } from "../design/core/Input";
import { focusWithRing } from "../design/focus";
import { GamePicture } from "../design/game/GameField";
import type { PictureReader } from "../design/game/parts";
import { knownName } from "./known";

/** How many of one list stand in the picture before the rest wait behind a press. */
const SHOWN = 8;
/** With more things than this, one is easier to find by its name. */
const FIND_FROM = 24;
const LOOK_SHOWN = 3;

const lookWords = (repoId: string, one: LookAt): { says: string; why?: string } =>
  one.kind === "lost"
    ? {
        says: m.editorLost({
          name: one.thing.name,
          gone: knownName(repoId, one.list, one.gone) ?? one.gone,
        }),
      }
    : { says: m.connectsUnreached({ name: one.thing.name }), why: one.why };

/**
 * How it connects (docs/game-editors.md): the things of one game and what uses
 * what, drawn from the game's own editors. It changes nothing; a press shows
 * what a change to one thing would touch, and opens it where it is edited.
 */
export function ConnectsScreen({
  repoId,
  found,
  picked,
  onPick,
  onOpen,
}: {
  repoId: string;
  found: Connections;
  /** The key of the thing that is pressed. */
  picked: string | null;
  onPick: (thing: Thing | null) => void;
  onOpen: (thing: Thing, editor: string) => void;
}) {
  const { columns, connections, look } = found;
  const readPicture = useCallback(
    (path: string) => window.heygm.game.editorPicture(repoId, path),
    [repoId],
  );
  const [find, setFind] = useState("");
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  const [allLook, setAllLook] = useState(false);
  const groups = columns.flat();
  const total = groups.reduce((sum, { things }) => sum + things.length, 0);
  const group = groups.find(({ things }) => things.some(({ key }) => key === picked));
  const thing = group?.things.find(({ key }) => key === picked);
  const near = thing ? touchedBy(connections, thing.key) : new Map<string, string>();
  const wrong = new Set(look.map((one) => one.thing.key));
  const sought = find.trim().toLowerCase();
  const held = (one: Thing) => one === thing || near.has(one.key);
  const shownOf = ({ source, things }: ThingGroup): Thing[] => {
    if (sought) return things.filter((one) => held(one) || one.name.toLowerCase().includes(sought));
    if (things.length <= SHOWN || whole.has(source)) return things;
    // What matters now comes in first, and each still stands in the game's own order.
    const first = [...things].sort(
      (a, b) =>
        Number(b === thing) - Number(a === thing) ||
        Number(near.has(b.key)) - Number(near.has(a.key)) ||
        Number(wrong.has(b.key)) - Number(wrong.has(a.key)),
    );
    const in8 = new Set(first.slice(0, SHOWN));
    return things.filter((one) => in8.has(one));
  };
  const openable = group?.editor;
  return (
    <main data-editors-main="" data-connects="">
      <header data-editors-head="">
        <div>
          <h2>{m.connectsTitle()}</h2>
          <p>{look.length > 0 ? m.connectsLook({ count: look.length }) : m.connectsFine()}</p>
        </div>
        {total > FIND_FROM && (
          <Input
            type="search"
            aria-label={m.editorFind()}
            placeholder={m.editorFind()}
            value={find}
            onChange={(event) => setFind(event.target.value)}
            style={{ width: 200 }}
          />
        )}
        {thing && openable && (
          <Button variant="secondary" onClick={() => onOpen(thing, openable)}>
            {m.connectsOpen({ name: thing.name })}
          </Button>
        )}
      </header>
      {look.length > 0 && (
        <ul data-connects-look="">
          {look.slice(0, allLook ? undefined : LOOK_SHOWN).map((one) => {
            const { says, why } = lookWords(repoId, one);
            return (
              <li key={`${one.thing.key}${one.kind === "lost" ? one.gone : ""}`}>
                <i data-light="wait" />
                <span>
                  {says}
                  {why && <small>{why}</small>}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`${m.editorOpenLink()}: ${one.thing.name}`}
                  onClick={() => onOpen(one.thing, one.editor)}
                >
                  {m.editorOpenLink()}
                </Button>
              </li>
            );
          })}
          {look.length > LOOK_SHOWN && !allLook && (
            <li>
              <Button size="sm" variant="ghost" onClick={() => setAllLook(true)}>
                {m.connectsMore({ count: formatNumber(look.length - LOOK_SHOWN) })}
              </Button>
            </li>
          )}
        </ul>
      )}
      <p role="status" data-editors-about="">
        {!thing
          ? m.connectsHint()
          : near.size > 0
            ? m.connectsTouches({ name: thing.name, count: near.size })
            : m.connectsAlone({ name: thing.name })}
      </p>
      <Picture
        columns={columns}
        connections={connections}
        shownOf={shownOf}
        picked={thing?.key ?? null}
        near={near}
        wrong={wrong}
        sought={sought}
        whole={whole}
        onWhole={(source) =>
          setWhole((was) => {
            const now = new Set(was);
            if (!now.delete(source)) now.add(source);
            return now;
          })
        }
        onPick={onPick}
        readPicture={readPicture}
      />
    </main>
  );
}

/** A field called Set says nothing new under the heading Sets. */
const saysSame = (title: string, label = ""): boolean =>
  title.toLowerCase().startsWith(label.toLowerCase());

type Spot = { x: number; y: number };
const middle = (at: DOMRect, right: boolean): Spot => ({
  x: right ? at.right : at.left,
  y: at.top + at.height / 2,
});
/** Where a line can pass a column: between two of what stands in it, or over or under them all. */
const gapsOf = (stands: readonly DOMRect[]): number[] => [
  (stands[0]?.top ?? 0) - 8,
  ...stands.slice(1).map((one, n) => ((stands[n]?.bottom ?? one.top) + one.top) / 2),
  (stands.at(-1)?.bottom ?? 0) + 8,
];
/** A soft line from stop to stop, level at each; between two in one column it swings out beside them. */
const lineThrough = ([first, ...rest]: readonly Spot[], beside: boolean): string => {
  let [x, y] = [first?.x ?? 0, first?.y ?? 0];
  let d = `M${x} ${y}`;
  for (const to of rest) {
    const [c1, c2] = beside ? [x + 28, to.x + 28] : [(x + to.x) / 2, (x + to.x) / 2];
    d += `C${c1} ${y} ${c2} ${to.y} ${to.x} ${to.y}`;
    [x, y] = [to.x, to.y];
  }
  return d;
};

function Picture({
  columns,
  connections,
  shownOf,
  picked,
  near,
  wrong,
  sought,
  whole,
  onWhole,
  onPick,
  readPicture,
}: {
  columns: ThingGroup[][];
  connections: Connections["connections"];
  shownOf: (group: ThingGroup) => Thing[];
  picked: string | null;
  near: ReadonlyMap<string, string>;
  wrong: ReadonlySet<string>;
  sought: string;
  whole: ReadonlySet<string>;
  onWhole: (source: string) => void;
  onPick: (thing: Thing | null) => void;
  readPicture: PictureReader;
}) {
  const web = useRef<HTMLDivElement>(null);
  const lines = useRef<SVGSVGElement>(null);
  /** The picture is one stop for Tab, at the thing the keyboard was on last. */
  const [stop, setStop] = useState<string | null>(null);
  const drawn = columns.map((column) =>
    column.map((group) => {
      const things = shownOf(group);
      return { group, things, rest: group.things.length - things.length };
    }),
  );
  const keys = drawn.flat().flatMap(({ things }) => things.map(({ key }) => key));
  const tabStop = [stop, picked].find((key) => key && keys.includes(key)) ?? keys[0];

  const draw = useCallback(() => {
    const [box, svg] = [web.current, lines.current];
    if (!box || !svg) return;
    const from = box.getBoundingClientRect();
    const spots = new Map<string, { column: number; at: DOMRect }>();
    const all = [...box.querySelectorAll<HTMLElement>("[data-connects-column]")].map(
      (one, column) => {
        for (const thing of one.querySelectorAll<HTMLElement>("[data-thing]"))
          spots.set(thing.dataset.thing ?? "", { column, at: thing.getBoundingClientRect() });
        const stands = [...one.querySelectorAll("h3, button")].map((it) =>
          it.getBoundingClientRect(),
        );
        return { at: one.getBoundingClientRect(), gaps: gapsOf(stands) };
      },
    );
    // What waits behind "more" is led to that line, so nothing looks unused that is not.
    const more = new Map(
      columns.flat().flatMap(({ source, things }) => things.map(({ key }) => [key, `+${source}`])),
    );
    const paths = new Map<string, { on: boolean; d: string }>();
    for (const { from: user, to: used } of connections) {
      const a = spots.get(user) ?? spots.get(more.get(user) ?? "");
      const b = spots.get(used) ?? spots.get(more.get(used) ?? "");
      if (!a || !b || a === b) continue;
      const on = picked !== null && (user === picked || used === picked);
      const right = b.at.left > a.at.left;
      const stops = [middle(a.at, a.column === b.column || right)];
      // Past the columns between, a line runs through a gap and never behind a name.
      const step = Math.sign(b.column - a.column);
      const goal = b.at.top + b.at.height / 2;
      for (let n = a.column + step; step !== 0 && n !== b.column; n += step) {
        const between = all[n];
        const y = stops.at(-1)?.y ?? goal;
        const aim = y + (goal - y) / (Math.abs(b.column - n) + 1);
        const gap = between?.gaps.reduce((best, one) =>
          Math.abs(one - aim) < Math.abs(best - aim) ? one : best,
        );
        if (between && gap !== undefined)
          stops.push(
            { x: right ? between.at.left : between.at.right, y: gap },
            { x: right ? between.at.right : between.at.left, y: gap },
          );
      }
      stops.push(middle(b.at, a.column === b.column || !right));
      const d = lineThrough(
        stops.map(({ x, y }) => ({ x: x - from.left, y: y - from.top })),
        a.column === b.column,
      );
      paths.set(d, { on: on || (paths.get(d)?.on ?? false), d });
    }
    svg.setAttribute("width", `${from.width}`);
    svg.setAttribute("height", `${from.height}`);
    svg.replaceChildren(
      ...[...paths.values()]
        .sort((a, b) => Number(a.on) - Number(b.on))
        .map(({ on, d }) => {
          const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
          path.setAttribute("d", d);
          if (on) path.dataset.on = "";
          return path;
        }),
    );
  }, [columns, connections, picked]);
  // The lines follow where the names stand, whatever the width, the language or the text size.
  useLayoutEffect(draw);
  useLayoutEffect(() => {
    if (!web.current) return;
    const watch = new ResizeObserver(draw);
    watch.observe(web.current);
    return () => watch.disconnect();
  }, [draw]);

  const move = (event: React.KeyboardEvent) => {
    const here = (event.target as HTMLElement).closest<HTMLElement>("[data-connects-column]");
    const all = [...(web.current?.querySelectorAll<HTMLElement>("[data-connects-column]") ?? [])];
    const inside = (column: HTMLElement | undefined) => [
      ...(column?.querySelectorAll<HTMLElement>("button") ?? []),
    ];
    if (!here) return;
    const own = inside(here);
    const n = own.indexOf(event.target as HTMLElement);
    const back = getComputedStyle(here).direction === "rtl" ? "ArrowRight" : "ArrowLeft";
    let to: HTMLElement | undefined;
    if (event.key === "ArrowDown") to = own[n + 1];
    else if (event.key === "ArrowUp") to = own[n - 1];
    else if (event.key === "Home") to = own[0];
    else if (event.key === "End") to = own.at(-1);
    else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      const y = (one: HTMLElement) => one.getBoundingClientRect().top;
      const at = y(event.target as HTMLElement);
      const beside = inside(all[all.indexOf(here) + (event.key === back ? -1 : 1)]);
      to = beside.sort((a, b) => Math.abs(y(a) - at) - Math.abs(y(b) - at))[0];
    } else return;
    event.preventDefault();
    if (to) focusWithRing(to);
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the arrows move between the buttons inside
    <div data-connects-web="" onKeyDown={move}>
      <div ref={web} data-picked={picked === null ? undefined : ""}>
        <svg ref={lines} aria-hidden="true" />
        {drawn.map((column) => (
          <div key={column[0]?.group.source} data-connects-column="">
            {column.map(({ group, things, rest }) => (
              <section key={group.source} aria-label={group.title}>
                {(group.things.length > 1 || group.things[0]?.name !== group.title) && (
                  <h3>{group.title}</h3>
                )}
                {things.map((one) => (
                  <button
                    key={one.key}
                    type="button"
                    data-thing={one.key}
                    data-near={near.has(one.key) ? "" : undefined}
                    data-wrong={wrong.has(one.key) ? "" : undefined}
                    aria-pressed={one.key === picked}
                    tabIndex={one.key === tabStop ? 0 : -1}
                    onFocus={() => setStop(one.key)}
                    onClick={() => onPick(one.key === picked ? null : one)}
                  >
                    {one.picture ? (
                      <GamePicture
                        path={one.picture}
                        label={one.name}
                        read={readPicture}
                        size={22}
                      />
                    ) : (
                      <i data-connects-dot="" />
                    )}
                    <span>
                      <span>{one.name}</span>
                      {!saysSame(group.title, near.get(one.key)) && (
                        <small>{near.get(one.key)}</small>
                      )}
                    </span>
                  </button>
                ))}
                {((rest > 0 && !sought) || whole.has(group.source)) && (
                  <button
                    type="button"
                    data-thing={`+${group.source}`}
                    data-connects-more=""
                    tabIndex={-1}
                    onClick={() => onWhole(group.source)}
                  >
                    {whole.has(group.source)
                      ? m.connectsFewer()
                      : m.connectsMore({ count: formatNumber(rest) })}
                  </button>
                )}
              </section>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
