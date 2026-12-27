import type { Json } from "@shared/editors/data";
import { numberOf, placeOf, valueAt } from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import { fieldsOfRow, newRow, ofKind, rowKindOf, shownAs } from "@shared/editors/rows";
import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { Button } from "../core/Button";
import { IconButton } from "../core/IconButton";
import { QuestionSheet } from "../core/QuestionSheet";
import { GameField, GameRecord } from "./GameField";
import { column, type GameEdit, row as line, type PictureReader, small, written } from "./parts";

export type RowsProps = {
  /** The list: what each row has, and the kinds a row can be. */
  field: Omit<Field, "key">;
  value: Json | undefined;
  /** An edit at a place inside the list; the whole list when the place is empty. */
  onEdit: GameEdit;
  readPicture?: PictureReader | undefined;
};

/**
 * A list a record holds: effects, loot, waves, a deck, what happens when. What
 * a row can be comes from the game's own editor, so nothing here knows a game.
 */
export function Rows({ field, value, onEdit, readPicture }: RowsProps) {
  const list = { ...field, key: "" };
  const rows = Array.isArray(value) ? value : [];
  const weightOf = (row: Json) =>
    Math.max(0, numberOf(valueAt(row, placeOf(field.weight ?? "weight"))));
  const all = field.weight ? rows.reduce<number>((sum, row) => sum + weightOf(row), 0) : 0;
  const swap = (n: number, to: number) =>
    onEdit(
      [],
      rows.map((row, at) => (at === n ? rows[to] : at === to ? rows[n] : row) as Json),
    );
  return (
    <div style={column("var(--space-2)")}>
      {rows.map((row, n) => {
        const called = `${field.label} ${n + 1}`;
        const fields = fieldsOfRow(list, row);
        const kind = rowKindOf(list, row);
        // A row with kinds is headed by its kind, any other by its first field.
        const heads = !field.kinds && fields[0]?.kind !== "list" && !fields[0]?.optional;
        const [head, rest] = heads ? [fields.slice(0, 1), fields.slice(1)] : [[], fields];
        return (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset would draw a frame of its own
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: a row is its place in the list
            key={n}
            role="group"
            aria-label={called}
            data-row={n}
            style={{
              ...column("var(--space-2)"),
              padding: "var(--space-3)",
              background: "var(--bg-1)",
              border: "2px solid var(--control-line)",
              borderRadius: "var(--radius-m)",
            }}
          >
            <div style={{ ...line("var(--space-1)"), flexWrap: "nowrap" }}>
              <span style={{ ...small, minWidth: 16 }}>{n + 1}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                {field.kinds && (
                  <GameField
                    bare
                    boxed
                    field={{
                      label: `${called}, ${m.editorPropertyKind()}`,
                      kind: "choice",
                      options: field.kinds,
                    }}
                    value={kind?.value ?? ""}
                    onChange={(to) => onEdit([String(n)], ofKind(list, row, String(to)))}
                  />
                )}
                {head.map((one) => (
                  <GameField
                    key={one.key}
                    bare
                    boxed
                    field={{ ...one, label: `${called}, ${one.label}` }}
                    value={valueAt(row, placeOf(one.key))}
                    onChange={(now, inside = []) =>
                      onEdit([String(n), ...placeOf(one.key), ...inside], now)
                    }
                  />
                ))}
              </div>
              <IconButton
                label={m.editorRowUp({ name: called })}
                size={28}
                off={n === 0}
                onClick={() => swap(n, n - 1)}
              >
                ↑
              </IconButton>
              <IconButton
                label={m.editorRowDown({ name: called })}
                size={28}
                off={n === rows.length - 1}
                onClick={() => swap(n, n + 1)}
              >
                ↓
              </IconButton>
              <IconButton
                label={m.editorRemoveOne({ name: called })}
                size={28}
                onClick={() =>
                  onEdit(
                    [],
                    rows.filter((_, at) => at !== n),
                  )
                }
              >
                ×
              </IconButton>
            </div>
            {rest.length > 0 && (
              <div
                style={{ ...line("var(--space-2)"), flexWrap: "nowrap", alignItems: "flex-end" }}
              >
                <div
                  style={{
                    flex: 1,
                    minWidth: 0,
                    display: "grid",
                    alignItems: "end",
                    gridTemplateColumns: "repeat(auto-fit, minmax(min(130px, 100%), 1fr))",
                    gap: "var(--space-2) var(--space-3)",
                  }}
                >
                  <GameRecord
                    fields={rest}
                    value={row}
                    name={called}
                    onEdit={(at, now) => onEdit([String(n), ...at], now)}
                    readPicture={readPicture}
                  />
                </div>
                {field.weight && (
                  <span
                    style={{
                      ...small,
                      minWidth: 48,
                      lineHeight: "40px",
                      textAlign: "end",
                      color: "var(--fg-1)",
                    }}
                  >
                    {written(all > 0 ? (weightOf(row) / all) * 100 : 0, 1)}%
                  </span>
                )}
              </div>
            )}
          </div>
        );
      })}
      <span>
        <Button
          size="sm"
          variant="secondary"
          aria-label={m.editorRowAdd({ name: field.label })}
          onClick={() => onEdit([], [...rows, newRow(list)])}
        >
          {m.editorAdd()}
        </Button>
      </span>
    </div>
  );
}

/** A list in a table's cell: its rows in a few words, and all of them a press away. */
export function RowsCell(props: RowsProps) {
  const [open, setOpen] = useState(false);
  const { field, value } = props;
  const words = shownAs({ ...field, key: "" }, value);
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        aria-label={words ? `${field.label}: ${words}` : field.label}
        onClick={() => setOpen(true)}
      >
        <span
          style={{
            maxWidth: 220,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {words || m.editorRowsNone()}
        </span>
      </Button>
      {open && (
        <QuestionSheet title={field.label} onBack={() => setOpen(false)}>
          <Rows {...props} />
          <div style={line("var(--space-2)")}>
            <Button onClick={() => setOpen(false)}>{m.editorDone()}</Button>
          </div>
        </QuestionSheet>
      )}
    </>
  );
}
