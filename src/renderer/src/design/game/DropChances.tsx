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
import { IconButton } from "../core/IconButton";
import { Input } from "../core/Input";
import { blankRecord } from "./Collection";
import { NumberBox } from "./GameField";
import { clamp, column, type GameEdit, row, small, written } from "./parts";

export type DropChancesProps = {
  value: Json | undefined;
  /** The key each thing is called by. */
  name: string;
  /** The key of its weight. */
  weight?: string;
  onEdit: GameEdit;
};

const DROPS = 1000;

/** A drop table: each thing's weight, its real chance, and a test of many drops. */
export function DropChances({ value, name, weight = "weight", onEdit }: DropChancesProps) {
  const at = placeOf(weight);
  const things = entriesOf(value).map((entry) => ({
    ...entry,
    called: textOf(valueAt(entry.value, placeOf(name))) || entry.id,
    weight: Math.max(0, numberOf(valueAt(entry.value, at))),
  }));
  const all = things.reduce((sum, thing) => sum + thing.weight, 0);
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
    <div style={{ ...column("var(--space-3)"), alignItems: "flex-start" }}>
      <p style={{ ...small, margin: 0, maxWidth: "62ch" }}>{m.editorChancesHint()}</p>
      {things.length === 0 && <p style={small}>{m.editorNothingYet()}</p>}
      <div style={{ width: "100%", overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            maxWidth: 680,
            // The table's edge is the text's edge, whatever stands between its cells.
            marginInline: "calc(-1 * var(--space-2))",
            borderCollapse: "separate",
            borderSpacing: "var(--space-2) var(--space-2)",
          }}
        >
          <thead>
            <tr style={{ ...small, textAlign: "start" }}>
              <th scope="col" style={{ textAlign: "start", fontWeight: 500 }}>
                {m.editorName()}
              </th>
              <th scope="col" style={{ textAlign: "start", fontWeight: 500 }}>
                {m.editorWeight()}
              </th>
              <th scope="col" style={{ textAlign: "start", fontWeight: 500 }}>
                {m.editorChance()}
              </th>
              {tried && (
                <th scope="col" style={{ textAlign: "start", fontWeight: 500 }}>
                  {m.editorDropped()}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {things.map((thing) => {
              const share = all > 0 ? (thing.weight / all) * 100 : 0;
              return (
                <tr key={thing.id}>
                  <th scope="row" style={{ textAlign: "start", fontWeight: 400, minWidth: 100 }}>
                    <Input
                      aria-label={`${thing.called}, ${m.editorName()}`}
                      value={textOf(valueAt(thing.value, placeOf(name)))}
                      onChange={({ target }) => onEdit([thing.key, ...placeOf(name)], target.value)}
                    />
                  </th>
                  <td style={{ width: 88, minWidth: 80 }}>
                    <NumberBox
                      aria-label={`${thing.called}, ${m.editorWeight()}`}
                      field={{ min: 0 }}
                      value={thing.weight}
                      onChange={(now) => {
                        setTried(null);
                        onEdit([thing.key, ...at], now);
                      }}
                    />
                  </td>
                  <td style={{ width: "45%", minWidth: 96, ...small }}>
                    <span
                      style={{ display: "flex", flexWrap: "wrap", columnGap: "var(--space-2)" }}
                    >
                      <span style={{ fontFamily: "var(--font-mono)", color: "var(--fg-1)" }}>
                        {written(share, share < 1 ? 3 : 1)}%
                      </span>
                      {share > 0 &&
                        share < 100 &&
                        m.editorOneIn({ count: written(100 / share, share > 20 ? 1 : 0) })}
                    </span>
                    <div
                      aria-hidden="true"
                      style={{
                        height: 6,
                        borderRadius: "var(--radius-pill)",
                        background: "var(--bg-3)",
                      }}
                    >
                      <div
                        style={{
                          width: `${clamp(share, 0, 100)}%`,
                          height: "100%",
                          borderRadius: "inherit",
                          background: "var(--accent)",
                        }}
                      />
                    </div>
                  </td>
                  {tried && (
                    <td style={{ fontFamily: "var(--font-mono)" }}>
                      {written(tried[thing.id] ?? 0)}
                    </td>
                  )}
                  <td>
                    <IconButton
                      label={m.editorRemoveOne({ name: thing.called })}
                      size={24}
                      onClick={() => {
                        setTried(null);
                        onEdit([], withoutEntry(value, thing.key));
                      }}
                    >
                      ×
                    </IconButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={row("var(--space-3)")}>
        <Button size="sm" variant="secondary" onClick={add}>
          {m.editorAdd()}
        </Button>
        <Button size="sm" variant="secondary" disabled={all <= 0} onClick={tryDrops}>
          {m.editorDropTest({ count: written(DROPS) })}
        </Button>
      </div>
    </div>
  );
}
