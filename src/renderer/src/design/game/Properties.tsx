import type { Json } from "@shared/editors/data";
import { keyFor } from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { Button } from "../core/Button";
import { Input } from "../core/Input";
import { RowMenu } from "../core/RowMenu";
import { GameField } from "./GameField";
import { clamp, column, frame, row, small } from "./parts";

/** What the person changes about the properties themselves, for every record at once. */
export type PropertyEdits = {
  add: (field: Field) => void;
  change: (key: string, to: { label?: string; optional?: boolean }) => void;
  remove: (key: string) => void;
  /** The keys the part itself draws with: they can be renamed, and never go. */
  needed: readonly string[];
};

/** What a record holds under a property it just got. */
export function firstValue(field: Pick<Field, "kind" | "min" | "max" | "options">): Json {
  if (field.kind === "number") return clamp(0, field.min, field.max);
  if (field.kind === "yesno") return false;
  if (field.kind === "tags") return [];
  if (field.kind === "choice") return field.options?.[0]?.value ?? "";
  return "";
}

/** A button that opens a small form, for a property every record gets. */
export function AddProperty({
  properties,
  taken,
}: {
  properties: PropertyEdits;
  /** The keys the records hold already. */
  taken: readonly string[];
}) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState<Field["kind"]>("number");
  const [unit, setUnit] = useState("");
  const [choices, setChoices] = useState<string[]>([]);
  if (!open)
    return (
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        + {m.editorPropertyAdd()}
      </Button>
    );
  const name = label.trim();
  const ready = name !== "" && (kind !== "choice" || choices.length > 1);
  const close = () => {
    setOpen(false);
    setLabel("");
    setUnit("");
    setChoices([]);
  };
  return (
    <form
      aria-label={m.editorPropertyAdd()}
      onSubmit={(event) => {
        event.preventDefault();
        if (!ready) return;
        properties.add({
          key: keyFor(name, taken),
          label: name.slice(0, 200),
          kind,
          ...(kind === "yesno" ? {} : { optional: true }),
          ...(kind === "number" && unit.trim() ? { unit: unit.trim().slice(0, 20) } : {}),
          ...(kind === "choice"
            ? {
                options: [...new Set(choices)]
                  .slice(0, 100)
                  .map((one) => ({ label: one, value: one })),
              }
            : {}),
        });
        close();
      }}
      style={{
        ...frame,
        ...column("var(--space-3)"),
        padding: "var(--space-4)",
        width: "100%",
        maxWidth: 380,
        boxSizing: "border-box",
      }}
    >
      <GameField
        field={{ label: m.editorPropertyName() }}
        value={label}
        onChange={(now) => setLabel(String(now))}
        placeholder={m.editorPropertyNameHint()}
        autoFocus
      />
      <GameField
        field={{
          label: m.editorPropertyKind(),
          kind: "choice",
          options: [
            { value: "number", label: m.editorKindNumber() },
            { value: "yesno", label: m.editorKindYesNo() },
            { value: "text", label: m.editorKindText() },
            { value: "choice", label: m.editorKindChoice() },
          ],
        }}
        value={kind}
        onChange={(now) => setKind(now as Field["kind"])}
      />
      {kind === "number" && (
        <GameField
          field={{ label: m.editorPropertyUnit() }}
          value={unit}
          onChange={(now) => setUnit(String(now))}
        />
      )}
      {kind === "choice" && (
        <GameField
          field={{ label: m.editorPropertyOptions(), kind: "tags" }}
          value={choices}
          onChange={(now) => setChoices(now as string[])}
        />
      )}
      <span style={small}>{m.editorPropertyAddHint()}</span>
      <div style={row("var(--space-2)")}>
        <Button size="sm" type="submit" disabled={!ready}>
          {m.editorPropertyAdd()}
        </Button>
        <Button size="sm" variant="ghost" onClick={close}>
          {m.editorClose()}
        </Button>
      </div>
    </form>
  );
}

/** One property's own menu: its name, whether some go without it, and taking it from all. */
export function PropertyMenu({
  field,
  properties,
  last,
  onRename,
}: {
  field: Field;
  properties: PropertyEdits;
  /** It is the only one left, so it stays. */
  last: boolean;
  onRename: () => void;
}) {
  const stays = last || properties.needed.includes(field.key);
  const why = stays ? { disabled: true, detail: m.editorPropertyNeeded() } : {};
  return (
    <RowMenu
      size={24}
      label={m.editorPropertyMenu({ name: field.label })}
      items={[
        { id: "rename", label: m.editorPropertyRename(), onSelect: onRename },
        ...(field.kind === "yesno"
          ? []
          : [
              {
                id: "optional",
                label: m.editorPropertyOptional(),
                checked: field.optional === true,
                onSelect: () => properties.change(field.key, { optional: !field.optional }),
                ...why,
              },
            ]),
        {
          id: "remove",
          label: m.editorPropertyRemove(),
          tone: "danger",
          onSelect: () => properties.remove(field.key),
          ...why,
        },
      ]}
    />
  );
}

/** A property's name while the person types a new one. */
export function RenameProperty({
  field,
  properties,
  onDone,
}: {
  field: Field;
  properties: PropertyEdits;
  onDone: () => void;
}) {
  const [label, setLabel] = useState(field.label);
  const finish = () => {
    const name = label.trim().slice(0, 200);
    if (name && name !== field.label) properties.change(field.key, { label: name });
    onDone();
  };
  return (
    <Input
      autoFocus
      aria-label={m.editorPropertyName()}
      value={label}
      onChange={({ target }) => setLabel(target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key === "Enter") finish();
        else if (event.key === "Escape") {
          event.stopPropagation();
          onDone();
        }
      }}
    />
  );
}
