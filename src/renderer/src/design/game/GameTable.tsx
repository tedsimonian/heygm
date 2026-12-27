import {
  entriesOf,
  type Json,
  placeOf,
  textOf,
  valueAt,
  withEntry,
  withoutEntry,
} from "@shared/boards/data";
import type { Field } from "@shared/boards/parts";
import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { Button } from "../core/Button";
import { IconButton } from "../core/IconButton";
import { blankRecord } from "./Collection";
import { GameField } from "./GameField";
import { column, type GameEdit, small, useRing } from "./parts";

export type GameTableProps = {
  value: Json | undefined;
  /** The key each record is called by. */
  name: string;
  fields: readonly Field[];
  onEdit: GameEdit;
};

type Order = { key: string; down: boolean };

/** Many of one kind as a sheet, to compare and edit numbers side by side. */
export function GameTable({ value, name, fields, onEdit }: GameTableProps) {
  const [order, setOrder] = useState<{ by: Order; ids: string[] } | null>(null);
  const entries = entriesOf(value);
  // The order is taken once, on the press: a row never jumps away from under the typing.
  const place = new Map(order?.ids.map((id, n) => [id, n]));
  const rows = order
    ? [...entries].sort((a, b) => (place.get(a.id) ?? 1e9) - (place.get(b.id) ?? 1e9))
    : entries;
  const sortBy = (key: string) => {
    const down = order?.by.key === key && !order.by.down;
    const held = (entry: (typeof entries)[number]) => valueAt(entry.value, placeOf(key));
    const sorted = [...entries].sort((a, b) => {
      const [x, y] = [held(a), held(b)];
      const sign =
        typeof x === "number" && typeof y === "number" ? x - y : textOf(x).localeCompare(textOf(y));
      return down ? -sign : sign;
    });
    setOrder({ by: { key, down }, ids: sorted.map(({ id }) => id) });
  };
  const columns: Field[] = fields.some(({ key }) => key === name)
    ? [...fields]
    : [{ key: name, label: m.boardName(), kind: "text" }, ...fields];
  return (
    <div style={{ ...column("var(--space-3)"), alignItems: "flex-start" }}>
      <div style={{ maxWidth: "100%", overflowX: "auto" }}>
        <table style={{ borderCollapse: "separate", borderSpacing: "var(--space-1)" }}>
          <thead>
            <tr>
              {columns.map((field) => (
                <th
                  key={field.key}
                  scope="col"
                  aria-sort={
                    order?.by.key === field.key
                      ? order.by.down
                        ? "descending"
                        : "ascending"
                      : undefined
                  }
                  style={{ textAlign: "start", fontWeight: 500 }}
                >
                  <SortButton
                    mark={order?.by.key === field.key ? (order.by.down ? "↓" : "↑") : ""}
                    onPress={() => sortBy(field.key)}
                  >
                    {field.label}
                    {field.unit ? ` (${field.unit})` : ""}
                  </SortButton>
                </th>
              ))}
              <td />
            </tr>
          </thead>
          <tbody>
            {rows.map((entry) => (
              <tr key={entry.id}>
                {columns.map((field) => {
                  const at = placeOf(field.key);
                  const called = textOf(valueAt(entry.value, placeOf(name))) || entry.id;
                  return (
                    <td
                      key={field.key}
                      style={{
                        minWidth: field.kind === "number" ? 92 : field.kind === "yesno" ? 40 : 150,
                      }}
                    >
                      <GameField
                        bare
                        field={{ ...field, label: `${called}, ${field.label}` }}
                        value={valueAt(entry.value, at)}
                        onChange={(now) => onEdit([entry.key, ...at], now)}
                      />
                    </td>
                  );
                })}
                <td>
                  <IconButton
                    label={m.boardRemoveOne({
                      name: textOf(valueAt(entry.value, placeOf(name))) || entry.id,
                    })}
                    size={28}
                    tone="quiet"
                    onClick={() => onEdit([], withoutEntry(value, entry.key))}
                  >
                    ×
                  </IconButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {entries.length === 0 && <p style={small}>{m.boardNothingYet()}</p>}
      </div>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => onEdit([], withEntry(value, blankRecord(value, name)).data)}
      >
        {m.boardAdd()}
      </Button>
    </div>
  );
}

function SortButton({
  mark,
  onPress,
  children,
}: {
  mark: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const { ring, ...focus } = useRing();
  return (
    <button
      type="button"
      onClick={onPress}
      {...focus}
      style={{
        ...small,
        fontFamily: "inherit",
        fontWeight: 500,
        background: "transparent",
        border: "none",
        borderRadius: "var(--radius-xs)",
        padding: "var(--space-1) var(--space-2)",
        cursor: "pointer",
        whiteSpace: "nowrap",
        ...ring,
      }}
    >
      {children} <span aria-hidden="true">{mark}</span>
    </button>
  );
}
