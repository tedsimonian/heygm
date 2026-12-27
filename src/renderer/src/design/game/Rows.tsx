import type { Json } from "@shared/editors/data";
import { numberOf, placeOf, valueAt } from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import { fieldsOfRow, kindOf, newRow, ofKind, shownAs } from "@shared/editors/rows";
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
        const kind = kindOf(list, row);
        // A row with kinds is headed by its kind, any other by its first field.
        const [head, rest] = field.kinds ? [[], fields] : [fields.slice(0, 1), fields.slice(1)];
        const part = (some: readonly Field[]) => (
          <GameRecord
            fields={some}
            value={row}
            name={called}
            onEdit={(at, now) => onEdit([String(n), ...at], now)}
            readPicture={readPicture}
          />
        );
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
            <div style={{ ...line("var(--space-1)"), flexWrap: "nowrap", alignItems: "flex-end" }}>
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
                {part(head)}
              </div>
              <span
                style={{
                  ...small,
                  color: "var(--fg-1)",
                  minWidth: field.weight ? 44 : 16,
                  textAlign: "end",
                  lineHeight: "28px",
                }}
              >
                {field.weight ? `${written(all > 0 ? (weightOf(row) / all) * 100 : 0, 1)}%` : n + 1}
              </span>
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
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(130px, 100%), 1fr))",
                  gap: "var(--space-2) var(--space-3)",
                }}
              >
                {part(rest)}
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
