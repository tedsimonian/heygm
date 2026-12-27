import {
  entriesOf,
  type Json,
  placeOf,
  textOf,
  valueAt,
  withEntry,
  withoutEntry,
} from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { Button } from "../core/Button";
import { IconButton } from "../core/IconButton";
import { blankRecord } from "./Collection";
import { GameField, mayLack, UsesProperty } from "./GameField";
import { AddProperty, type PropertyEdits, PropertyMenu, RenameProperty } from "./Properties";
import { column, type GameEdit, row, small, useRing } from "./parts";

export type GameTableProps = {
  value: Json | undefined;
  /** The key each record is called by. */
  name: string;
  fields: readonly Field[];
  onEdit: GameEdit;
  properties?: PropertyEdits | undefined;
};

type Order = { key: string; down: boolean };

/** Many of one kind as a sheet, to compare and edit numbers side by side. */
export function GameTable({ value, name, fields, onEdit, properties }: GameTableProps) {
  const [renaming, setRenaming] = useState<string | null>(null);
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
    : [{ key: name, label: m.editorName(), kind: "text" }, ...fields];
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
                  {properties && renaming === field.key ? (
                    <RenameProperty
                      field={field}
                      properties={properties}
                      onDone={() => setRenaming(null)}
                    />
                  ) : (
                    <span style={{ ...row("0px"), flexWrap: "nowrap" }}>
                      <SortButton
                        mark={order?.by.key === field.key ? (order.by.down ? "↓" : "↑") : ""}
                        onPress={() => sortBy(field.key)}
                      >
                        {field.label}
                        {field.unit ? ` (${field.unit})` : ""}
                      </SortButton>
                      {properties && fields.includes(field) && (
                        <PropertyMenu
                          field={field}
                          properties={properties}
                          last={fields.length === 1}
                          onRename={() => setRenaming(field.key)}
                        />
                      )}
                    </span>
                  )}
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
                  const held = valueAt(entry.value, at);
                  const edit: GameEdit = (to, now) => onEdit([entry.key, ...to], now);
                  return (
                    <td
                      key={field.key}
                      style={{
                        minWidth: field.kind === "number" ? 92 : field.kind === "yesno" ? 40 : 150,
                      }}
                    >
                      <span style={{ ...row("var(--space-2)"), flexWrap: "nowrap" }}>
                        {mayLack(field) && (
                          <UsesProperty
                            field={field}
                            of={called}
                            value={held}
                            at={at}
                            onEdit={edit}
                          />
                        )}
                        {!(mayLack(field) && held === undefined) && (
                          <GameField
                            bare
                            field={{ ...field, label: `${called}, ${field.label}` }}
                            value={held}
                            onChange={(now) => edit(at, now)}
                          />
                        )}
                      </span>
                    </td>
                  );
                })}
                <td>
                  <IconButton
                    label={m.editorRemoveOne({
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
        {entries.length === 0 && <p style={small}>{m.editorNothingYet()}</p>}
      </div>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => onEdit([], withEntry(value, blankRecord(value, name)).data)}
      >
        {m.editorAdd()}
      </Button>
      {properties && (
        <AddProperty
          properties={properties}
          taken={[...new Set(entries.flatMap((entry) => Object.keys(entry.value)))]}
        />
      )}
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
