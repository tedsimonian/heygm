import { entriesOf, type Json, numberOf, placeOf, textOf, valueAt } from "@shared/boards/data";
import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { Button } from "../core/Button";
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
  if (things.length === 0) return <p style={small}>{m.boardNothingYet()}</p>;
  return (
    <div style={{ ...column("var(--space-3)"), alignItems: "flex-start" }}>
      <div style={{ width: "100%", overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            maxWidth: 560,
            borderCollapse: "separate",
            borderSpacing: "var(--space-3) var(--space-1)",
          }}
        >
          <thead>
            <tr style={{ ...small, textAlign: "start" }}>
              <th scope="col" style={{ textAlign: "start", fontWeight: 500 }}>
                {m.boardName()}
              </th>
              <th scope="col" style={{ textAlign: "start", fontWeight: 500 }}>
                {m.boardWeight()}
              </th>
              <th scope="col" colSpan={2} style={{ textAlign: "start", fontWeight: 500 }}>
                {m.boardChance()}
              </th>
              {tried && (
                <th scope="col" style={{ textAlign: "start", fontWeight: 500 }}>
                  {m.boardDropped()}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {things.map((thing) => {
              const share = all > 0 ? (thing.weight / all) * 100 : 0;
              return (
                <tr key={thing.id}>
                  <th scope="row" style={{ textAlign: "start", fontWeight: 400 }}>
                    {thing.called}
                  </th>
                  <td style={{ minWidth: 88, maxWidth: 110 }}>
                    <NumberBox
                      aria-label={`${thing.called}, ${m.boardWeight()}`}
                      field={{ min: 0 }}
                      value={thing.weight}
                      onChange={(now) => {
                        setTried(null);
                        onEdit([thing.key, ...at], now);
                      }}
                    />
                  </td>
                  <td style={{ width: "40%", minWidth: 36 }} aria-hidden="true">
                    <div
                      style={{
                        height: 8,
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
                  <td style={{ fontFamily: "var(--font-mono)" }}>
                    {written(share, share < 1 ? 3 : 1)}%
                  </td>
                  {tried && (
                    <td style={{ fontFamily: "var(--font-mono)" }}>
                      {written(tried[thing.id] ?? 0)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div style={row("var(--space-3)")}>
        <Button size="sm" variant="secondary" disabled={all <= 0} onClick={tryDrops}>
          {m.boardDropTest({ count: written(DROPS) })}
        </Button>
      </div>
    </div>
  );
}
