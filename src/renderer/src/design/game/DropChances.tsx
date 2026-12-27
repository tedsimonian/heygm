import {
  entriesOf,
  type Json,
  type JsonObject,
  numberOf,
  placeOf,
  textOf,
  valueAt,
  withEntry,
  withoutEntry,
  withValue,
} from "@shared/editors/data";
import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { Button } from "../core/Button";
import { Input } from "../core/Input";
import { NumberInput } from "../core/NumberStepper";
import { blankRecord } from "./Collection";
import { type GameEdit, heading, roundStep, row, section, small, written } from "./parts";

export type DropChancesProps = {
  value: Json | undefined;
  /** The key each thing is called by. */
  name: string;
  /** The key of its weight. */
  weight?: string;
  onEdit: GameEdit;
};

const DROPS = 1000;

/** A drop table: how often each thing drops, by sliding or typing, its real chance, and a test of many drops. */
export function DropChances({ value, name, weight = "weight", onEdit }: DropChancesProps) {
  const at = placeOf(weight);
  const things = entriesOf(value).map((entry) => ({
    ...entry,
    called: textOf(valueAt(entry.value, placeOf(name))) || entry.id,
    weight: Math.max(0, numberOf(valueAt(entry.value, at))),
  }));
  const all = things.reduce((sum, thing) => sum + thing.weight, 0);
  // The slider's end holds still under a drag, or the biggest one would run from the hand.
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
    onEdit([], withEntry(value, record as JsonObject).data);
  };
  return (
    <section style={section}>
      <h3 style={heading}>{m.editorChances()}</h3>
      <p style={{ ...small, margin: 0, maxWidth: "62ch" }}>
        {things.length === 0 ? m.editorNothingYet() : m.editorChancesHint()}
      </p>
      {things.map((thing) => {
        const share = all > 0 ? (thing.weight / all) * 100 : 0;
        const often =
          share >= 100
            ? m.editorChanceAlways()
            : share > 50
              ? m.editorChanceMostly()
              : share > 0
                ? m.editorOneIn({ count: written(100 / share, share > 20 ? 1 : 0) })
                : m.editorChanceNever();
        const weigh = (now: number) => {
          setTried(null);
          onEdit([thing.key, ...at], now);
        };
        const label = `${thing.called}, ${m.editorChance()}`;
        return (
          <div key={thing.id} data-drop={thing.id} style={row("var(--space-2) var(--space-3)")}>
            <span style={{ flex: "2 1 150px" }}>
              <Input
                aria-label={`${thing.called}, ${m.editorName()}`}
                value={textOf(valueAt(thing.value, placeOf(name)))}
                onChange={({ target }) => onEdit([thing.key, ...placeOf(name)], target.value)}
              />
            </span>
            <input
              type="range"
              aria-label={label}
              aria-valuetext={often}
              value={thing.weight}
              min={0}
              max={Math.max(most, thing.weight)}
              step="any"
              onPointerDown={() => setHeld(most)}
              onPointerUp={() => setHeld(null)}
              onPointerCancel={() => setHeld(null)}
              onChange={({ target }) =>
                weigh(Number((Math.round(target.valueAsNumber / fine) * fine).toPrecision(10)))
              }
              style={{ flex: "3 1 110px" }}
            />
            <span style={{ width: 84 }}>
              <NumberInput
                aria-label={`${thing.called}, ${m.editorWeight()}`}
                min={0}
                value={thing.weight}
                onChange={weigh}
              />
            </span>
            <span style={{ ...small, width: 120 }}>
              <span
                style={{
                  display: "block",
                  color: "var(--fg-1)",
                  fontSize: "var(--text-base)",
                  fontWeight: 600,
                }}
              >
                {written(share, share < 1 ? 3 : 1)}%
              </span>
              {tried ? m.editorDroppedCount({ count: written(tried[thing.id] ?? 0) }) : often}
            </span>
            <Button
              size="sm"
              variant="ghost"
              aria-label={m.editorRemoveOne({ name: thing.called })}
              onClick={() => {
                setTried(null);
                onEdit([], withoutEntry(value, thing.key));
              }}
            >
              {m.editorRemove()}
            </Button>
          </div>
        );
      })}
      <div style={row("var(--space-2)")}>
        <Button size="sm" variant="secondary" onClick={add}>
          {m.editorAdd()}
        </Button>
        <Button size="sm" variant="ghost" disabled={all <= 0} onClick={tryDrops}>
          {m.editorDropTest({ count: written(DROPS) })}
        </Button>
      </div>
    </section>
  );
}
