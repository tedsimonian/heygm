import {
  entriesOf,
  type Json,
  type JsonObject,
  numberOf,
  placeOf,
  sameValue,
  textOf,
  valueAt,
  withEntry,
  withoutEntry,
  withValue,
} from "@shared/editors/data";
import * as m from "@shared/i18n/messages.generated";
import { useId, useRef, useState } from "react";
import { Button } from "../core/Button";
import { GroupedPills } from "../core/GroupedPills";
import { blankRecord } from "./Collection";
import { GameField, Slide } from "./GameField";
import {
  column,
  type GameEdit,
  heading,
  type PictureReader,
  pictureKey,
  roundStep,
  row,
  section,
  small,
  useRolled,
  written,
} from "./parts";
import { type GameInPlace, Showcase } from "./Showcase";

export type DropChancesProps = {
  value: Json | undefined;
  /** The key each thing is called by. */
  name: string;
  /** The key of its weight. */
  weight?: string;
  onEdit: GameEdit;
  readPicture?: PictureReader | undefined;
  /** The same as the game holds it, so what is not saved yet shows. */
  saved?: Json | undefined;
  /** The running game, which then stands in the big picture's place. */
  game?: GameInPlace | undefined;
};

const DROPS = 1000;

/** A drop table: one thing as a big picture with its real chance, how often it drops to slide or type, and a test of many drops. */
export function DropChances({
  value,
  name,
  weight = "weight",
  onEdit,
  readPicture,
  saved,
  game,
}: DropChancesProps) {
  const at = placeOf(weight);
  const things = entriesOf(value).map((entry) => ({
    ...entry,
    called: textOf(valueAt(entry.value, placeOf(name))) || entry.id,
    weight: Math.max(0, numberOf(valueAt(entry.value, at))),
  }));
  const all = things.reduce((sum, thing) => sum + thing.weight, 0);
  // The slider's end holds still under a drag, or the biggest one would run from the hand.
  const [look, setLook] = useState<"game" | "picture">(game && !game.off ? "game" : "picture");
  const view = useId();
  const [openId, setOpenId] = useState<string | null>(null);
  const open = things.find(({ id }) => id === openId) ?? things[0];
  const before = new Map(entriesOf(saved).map(({ id, value: record }) => [id, record]));
  const shareOf = (thing: { weight: number }) => (all > 0 ? (thing.weight / all) * 100 : 0);
  const percent = (share: number) => `${written(share, share < 1 ? 3 : 1)}%`;
  const [held, setHeld] = useState<number | null>(null);
  const most = held ?? roundStep(Math.max(1, ...things.map((thing) => thing.weight)));
  const fine = roundStep(most / 200);
  const [tried, setTried] = useState<Record<string, number> | null>(null);
  const tryDrops = () => {
    const counts: Record<string, number> = {};
    for (let n = 0; n < DROPS; n++) {
      let left = Math.random() * all;
      const got =
        things.find((thing) => {
          left -= thing.weight;
          return left < 0;
        }) ?? things.at(-1);
      if (got) counts[got.id] = (counts[got.id] ?? 0) + 1;
    }
    setTried(counts);
  };
  const add = () => {
    let record: Json = blankRecord(value, name);
    const typical = things.length > 0 ? Math.round(all / things.length) : 1;
    record = withValue(record, at, Math.max(1, typical)) ?? record;
    setTried(null);
    const next = withEntry(value, record as JsonObject);
    onEdit([], next.data);
    setOpenId(next.id);
  };
  const weigh = (now: number) => {
    setTried(null);
    if (open) onEdit([open.key, ...at], now);
  };
  const share = open ? shareOf(open) : 0;
  const often =
    share >= 100
      ? m.editorChanceAlways()
      : share > 50
        ? m.editorChanceMostly()
        : share > 0
          ? m.editorOneIn({ count: written(100 / share, share > 20 ? 1 : 0) })
          : m.editorChanceNever();
  const pictured = pictureKey(things.map((thing) => thing.value));
  const was = open && valueAt(before.get(open.id), at);
  return (
    <section style={section}>
      <div style={row("var(--space-3)")}>
        <h3 style={heading}>{m.editorChances()}</h3>
        {game && (
          <GroupedPills
            name={m.editorView()}
            htmlName={view}
            value={look}
            options={[
              { value: "game", label: m.editorViewGame() },
              { value: "picture", label: m.editorViewPicture() },
            ]}
            onChange={(next) => {
              setLook(next);
              game.onShow(next === "game");
            }}
          />
        )}
        <span style={{ marginInlineStart: "auto" }}>
          <Button size="sm" variant="secondary" onClick={add}>
            {m.editorAdd()}
          </Button>
        </span>
      </div>
      <Showcase
        items={things.map((thing) => ({
          id: thing.id,
          label: thing.called,
          picture: pictured ? textOf(thing.value[pictured]) : "",
          fact: tried
            ? m.editorDroppedCount({ count: written(tried[thing.id] ?? 0) })
            : percent(shareOf(thing)),
          changed: saved !== undefined && !sameValue(thing.value, before.get(thing.id)),
        }))}
        openId={open?.id}
        onPick={setOpenId}
        readPicture={readPicture}
        odds={open && <Odds share={share} words={percent} often={often} />}
        place={look === "game" ? game?.view : undefined}
        empty={m.editorNothingYet()}
      >
        {open && (
          <section aria-label={open.called} style={column("var(--space-4)")}>
            <GameField
              field={{ label: m.editorName() }}
              value={valueAt(open.value, placeOf(name))}
              onChange={(now) => onEdit([open.key, ...placeOf(name)], now)}
            />
            <div style={column("var(--space-1)")}>
              <GameField
                field={{ label: m.editorWeight(), kind: "number", min: 0, step: fine }}
                value={open.weight}
                was={was}
                onChange={(now) => weigh(numberOf(now))}
              />
              <Slide
                label={m.editorChance()}
                aria-valuetext={often}
                value={open.weight}
                min={0}
                max={Math.max(most, open.weight)}
                step={fine}
                was={typeof was === "number" && was !== open.weight ? was : undefined}
                onPointerDown={() => setHeld(most)}
                onPointerUp={() => setHeld(null)}
                onPointerCancel={() => setHeld(null)}
                onChange={weigh}
              />
            </div>
            <span style={small}>{m.editorChancesHint()}</span>
            <div style={row("var(--space-2)")}>
              <Button size="sm" variant="secondary" disabled={all <= 0} onClick={tryDrops}>
                {m.editorDropTest({ count: written(DROPS) })}
              </Button>
              <Button
                size="sm"
                variant="danger"
                aria-label={m.editorRemoveOne({ name: open.called })}
                onClick={() => {
                  setTried(null);
                  const n = things.indexOf(open);
                  setOpenId((things[n + 1] ?? things[n - 1])?.id ?? null);
                  onEdit([], withoutEntry(value, open.key));
                }}
              >
                {m.editorRemove()}
              </Button>
            </div>
          </section>
        )}
      </Showcase>
    </section>
  );
}

/** Its real chance: the number, and as many of a hundred squares. */
function Odds({
  share,
  words,
  often,
}: {
  share: number;
  words: (share: number) => string;
  often: string;
}) {
  const drawn = useRef<HTMLDivElement>(null);
  const rolled = useRolled(share, drawn);
  const lit = Math.round(share);
  return (
    <div
      ref={drawn}
      data-odds=""
      style={{ ...column("var(--space-3)"), flex: "0 1 190px", minWidth: 120 }}
    >
      <span>
        <span style={{ display: "block", fontSize: "var(--text-display)", lineHeight: 1 }}>
          {words(rolled)}
        </span>
        <span style={small}>{often}</span>
      </span>
      <span
        aria-hidden="true"
        style={{ display: "grid", gridTemplateColumns: "repeat(10, 1fr)", gap: 4 }}
      >
        {Array.from({ length: 100 }, (_, n) => (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: a square is its place among the hundred
            key={n}
            data-lit={n < lit || undefined}
            style={{
              aspectRatio: "1",
              borderRadius: "var(--radius-xs)",
              background: n < lit ? "var(--accent)" : "var(--bg-3)",
              transition: "background var(--dur-med) var(--ease-out)",
            }}
          />
        ))}
      </span>
    </div>
  );
}
