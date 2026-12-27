import {
  entriesOf,
  firstValue,
  type Json,
  placeOf,
  textOf,
  valueAt,
  withEntry,
  withoutEntry,
} from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import { shownAs } from "@shared/editors/rows";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useRef, useState } from "react";
import { Button } from "../core/Button";
import { IconButton } from "../core/IconButton";
import { blankRecord } from "./Collection";
import { GameField, mayLack } from "./GameField";
import { PropertyButtons, type PropertyEdits } from "./Properties";
import { column, frame, type GameEdit, type GoTo, row, small, useRing } from "./parts";

export type GameTableProps = {
  value: Json | undefined;
  /** The key each record is called by. */
  name: string;
  fields: readonly Field[];
  onEdit: GameEdit;
  properties?: PropertyEdits | undefined;
  /** The ids to show, for an owner that searches and adds by itself. */
  only?: ReadonlySet<string>;
  goTo?: GoTo | undefined;
};

type Order = { key: string; down: boolean };

/** Many of one kind as a sheet, to compare and edit numbers side by side. */
export function GameTable({ value, name, fields, onEdit, properties, only, goTo }: GameTableProps) {
  const body = useRef<HTMLTableSectionElement>(null);
  useEffect(() => {
    const at = [...(body.current?.rows ?? [])].find((one) => one.dataset.record === goTo?.id);
    at?.scrollIntoView({ block: "center" });
    at?.querySelector<HTMLElement>("input, select, textarea")?.focus();
  }, [goTo]);
  const [order, setOrder] = useState<{ by: Order; ids: string[] } | null>(null);
  const entries = entriesOf(value);
  // The order is taken once, on the press: a row never jumps away from under the typing.
  const place = new Map(order?.ids.map((id, n) => [id, n]));
  const rows = entries
    .filter(({ id }) => only?.has(id) ?? true)
    .sort((a, b) => (order ? (place.get(a.id) ?? 1e9) - (place.get(b.id) ?? 1e9) : 0));
  const sortBy = (key: string) => {
    const down = order?.by.key === key && !order.by.down;
    const field = columns.find((one) => one.key === key);
    const held = (entry: (typeof entries)[number]) => {
      const value = valueAt(entry.value, placeOf(key));
      return typeof value === "number" && field?.kind !== "pick"
        ? value
        : field
          ? shownAs(field, value)
          : value;
    };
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
  const line = "2px solid var(--control-line)";
  return (
    <div style={{ ...column("var(--space-3)"), alignItems: "flex-start" }}>
      <div style={{ ...frame, boxSizing: "border-box", maxWidth: "100%", overflowX: "auto" }}>
        <table style={{ borderCollapse: "collapse" }}>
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
                  style={{ padding: 0, background: "var(--bg-3)", textAlign: "start" }}
                >
                  <SortButton
                    mark={order?.by.key === field.key ? (order.by.down ? "▼" : "▲") : ""}
                    onPress={() => sortBy(field.key)}
                  >
                    {field.label}
                    {field.unit ? ` (${field.unit})` : ""}
                  </SortButton>
                </th>
              ))}
              {!only && <td style={{ background: "var(--bg-3)" }} />}
            </tr>
          </thead>
          <tbody ref={body}>
            {rows.map((entry) => {
              const called = textOf(valueAt(entry.value, placeOf(name))) || entry.id;
              return (
                <tr key={entry.id} data-record={entry.id}>
                  {columns.map((field) => {
                    const at = placeOf(field.key);
                    const held = valueAt(entry.value, at);
                    const label = `${called}, ${field.label}`;
                    return (
                      <td
                        key={field.key}
                        style={{
                          borderTop: line,
                          padding: field.kind === "yesno" ? "2px var(--space-3)" : 2,
                          minWidth:
                            field.kind === "number" ? 84 : field.kind === "yesno" ? 40 : 150,
                        }}
                      >
                        {mayLack(field) && held === undefined ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={m.editorPropertyTurnOnFor({ name: label })}
                            onClick={() => onEdit([entry.key, ...at], firstValue(field))}
                          >
                            {m.editorPropertyTurnOn()}
                          </Button>
                        ) : (
                          <span style={{ ...row("0px"), flexWrap: "nowrap" }}>
                            <GameField
                              bare
                              field={{ ...field, label }}
                              value={held}
                              onChange={(now, inside = []) =>
                                onEdit([entry.key, ...at, ...inside], now)
                              }
                            />
                            {mayLack(field) && (
                              <IconButton
                                label={m.editorPropertyTurnOffFor({ name: label })}
                                size={28}
                                tone="quiet"
                                onClick={() => onEdit([entry.key, ...at], undefined)}
                              >
                                ×
                              </IconButton>
                            )}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  {!only && (
                    <td style={{ borderTop: line, padding: 2 }}>
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={m.editorRemoveOne({ name: called })}
                        onClick={() => onEdit([], withoutEntry(value, entry.key))}
                      >
                        {m.editorRemove()}
                      </Button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <span style={small}>
        {rows.length > 0
          ? m.editorTableHint()
          : entries.length > 0
            ? m.editorNothingFound()
            : m.editorNothingYet()}
      </span>
      <div style={row("var(--space-2)")}>
        {!only && (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onEdit([], withEntry(value, blankRecord(value, name, fields)).data)}
          >
            {m.editorAdd()}
          </Button>
        )}
        {properties && <PropertyButtons fields={fields} properties={properties} />}
      </div>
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
        color: "var(--fg-1)",
        fontFamily: "inherit",
        fontWeight: 600,
        background: "transparent",
        border: "none",
        borderRadius: "var(--radius-s)",
        width: "100%",
        minHeight: 40,
        padding: "0 var(--space-3)",
        textAlign: "start",
        cursor: "pointer",
        whiteSpace: "nowrap",
        ...ring,
      }}
    >
      {children} <span aria-hidden="true">{mark}</span>
    </button>
  );
}
