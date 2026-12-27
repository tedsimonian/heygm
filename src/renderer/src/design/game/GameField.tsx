import {
  firstValue,
  type Json,
  type JsonObject,
  placeOf,
  textOf,
  valueAt,
} from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useId, useState } from "react";
import { fieldStyle, Input } from "../core/Input";
import { Switch } from "../core/Switch";
import { TextArea } from "../core/TextArea";
import { AddProperty, type PropertyEdits, PropertyMenu, RenameProperty } from "./Properties";
import { clamp, column, type GameEdit, type PictureReader, row, small, usePicture } from "./parts";

export type GameFieldProps = {
  /** What it edits: its label, its kind and its bounds. */
  field: Omit<Field, "key" | "kind"> & { kind?: Field["kind"] };
  value: Json | undefined;
  onChange: (now: Json) => void;
  readPicture?: PictureReader | undefined;
  /** The name is read out but not drawn, as in a table's cell. */
  bare?: boolean;
  /** What stands at the end of its name: a switch, a menu. */
  aside?: React.ReactNode;
  /** Words an empty text shows as an example. */
  placeholder?: string;
  autoFocus?: boolean;
};

/** One value of a game, in the control its kind asks for. */
export function GameField({
  field,
  value,
  onChange,
  readPicture,
  bare,
  aside,
  placeholder,
  autoFocus,
}: GameFieldProps) {
  const id = useId();
  const { kind = "text", label, options = [] } = field;
  const name = bare ? { "aria-label": label } : { id };
  const control =
    kind === "yesno" ? (
      <Switch aria-label={label} checked={value === true} onChange={onChange} />
    ) : kind === "number" ? (
      <NumberBox {...name} field={field} value={value} onChange={onChange} />
    ) : kind === "choice" ? (
      <Choice {...name} options={options} value={value} onChange={onChange} />
    ) : kind === "long" ? (
      <TextArea
        {...name}
        value={textOf(value)}
        rows={bare ? 1 : 3}
        onChange={(event) => onChange(event.target.value)}
      />
    ) : kind === "tags" ? (
      <Tags {...name} value={value} onChange={onChange} />
    ) : (
      <Input
        {...name}
        value={textOf(value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        // A code that was a number stays one while it still reads as one.
        onChange={({ target }) =>
          onChange(typeof value === "number" ? asNumber(target.value) : target.value)
        }
      />
    );
  if (bare) return control;
  return (
    <div style={{ ...column("var(--space-1)"), minWidth: 0 }}>
      <span style={{ ...row("var(--space-2)"), flexWrap: "nowrap" }}>
        {kind === "yesno" ? (
          <span style={{ ...small, flex: 1 }}>{label}</span>
        ) : (
          <label htmlFor={id} style={{ ...small, flex: 1 }}>
            {label}
            {field.unit ? ` (${field.unit})` : ""}
          </label>
        )}
        {aside}
      </span>
      {kind === "picture" && (
        <GamePicture path={textOf(value)} label={label} read={readPicture} size={72} />
      )}
      {control}
    </div>
  );
}

const asNumber = (typed: string): Json =>
  typed.trim() !== "" && Number.isFinite(Number(typed)) ? Number(typed) : typed;

type Named = { id?: string; "aria-label"?: string };

/** Keeps what is typed until it reads as a number, so "-" and "1." can be written. */
export function NumberBox({
  field,
  value,
  onChange,
  ...name
}: Named &
  Pick<GameFieldProps, "value" | "onChange"> & {
    field: Pick<Field, "min" | "max" | "step">;
  }) {
  const [typed, setTyped] = useState(textOf(value));
  useEffect(() => {
    setTyped((held) => (held !== "" && Number(held) === value ? held : textOf(value)));
  }, [value]);
  return (
    <Input
      {...name}
      type="number"
      mono
      value={typed}
      min={field.min}
      max={field.max}
      step={field.step ?? "any"}
      onChange={({ target }) => {
        setTyped(target.value);
        const now = target.valueAsNumber;
        if (Number.isFinite(now) && now === clamp(now, field.min, field.max)) onChange(now);
      }}
      onBlur={() => {
        const now = Number(typed);
        if (typed === "" || !Number.isFinite(now)) setTyped(textOf(value));
        else if (now !== value) {
          const kept = clamp(now, field.min, field.max);
          setTyped(String(kept));
          onChange(kept);
        }
      }}
    />
  );
}

const tagsOf = (words: string) =>
  words
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

/** Typed with commas; a comma being typed is not yet a tag. */
function Tags({ value, onChange, ...name }: Named & Pick<GameFieldProps, "value" | "onChange">) {
  const held = Array.isArray(value) ? value.map(textOf).join(", ") : textOf(value);
  const [typed, setTyped] = useState(held);
  useEffect(() => {
    setTyped((now) => (tagsOf(now).join(", ") === held ? now : held));
  }, [held]);
  return (
    <Input
      {...name}
      value={typed}
      placeholder={m.editorTagsHint()}
      onChange={({ target }) => {
        setTyped(target.value);
        onChange(tagsOf(target.value));
      }}
    />
  );
}

function Choice({
  options,
  value,
  onChange,
  ...name
}: Named &
  Pick<GameFieldProps, "value" | "onChange"> & {
    options: NonNullable<Field["options"]>;
  }) {
  const [focus, setFocus] = useState(false);
  const at = options.findIndex((option) => option.value === value);
  return (
    <select
      {...name}
      value={String(at)}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      onChange={({ target }) => {
        const picked = options[Number(target.value)];
        if (picked) onChange(picked.value);
      }}
      style={fieldStyle(focus, "md", false, undefined)}
    >
      {/* The game holds a value the editor's list does not name: it is shown, never changed by itself. */}
      {at < 0 && <option value="-1">{textOf(value)}</option>}
      {options.map((option, n) => (
        <option key={String(option.value)} value={n}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/** A picture inside the game, or its first letter where there is none. */
export function GamePicture({
  path,
  label,
  read,
  size,
}: {
  path: string;
  label: string;
  read: PictureReader | undefined;
  size: number;
}) {
  const url = usePicture(path, read);
  const box = { width: size, height: size, borderRadius: "var(--radius-s)", flexShrink: 0 };
  // The name stands beside it, so the picture says nothing of its own.
  if (url)
    return (
      <img src={url} alt="" style={{ ...box, objectFit: "contain", imageRendering: "auto" }} />
    );
  return (
    <span
      aria-hidden="true"
      style={{
        ...box,
        display: "grid",
        placeItems: "center",
        background: "var(--bg-3)",
        color: "var(--fg-2)",
        fontFamily: "var(--font-title)",
        fontSize: size / 2.4,
      }}
    >
      {[...label][0]?.toUpperCase()}
    </span>
  );
}

export type GameRecordProps = {
  fields: readonly Field[];
  value: JsonObject;
  /** The place inside the record, and what is there now. */
  onEdit: GameEdit;
  readPicture?: PictureReader | undefined;
  /** Lets the person add, rename and remove the properties themselves. */
  properties?: PropertyEdits | undefined;
};

/** Every field of one record: one power, one point, one enemy. */
export function GameRecord({ fields, value, onEdit, readPicture, properties }: GameRecordProps) {
  const [renaming, setRenaming] = useState<string | null>(null);
  return (
    <div style={column("var(--space-4)")}>
      {fields.map((field) => {
        const at = placeOf(field.key);
        const held = valueAt(value, at);
        const optional = mayLack(field);
        const off = optional && held === undefined;
        const aside = (
          <>
            {optional && <UsesProperty field={field} value={held} at={at} onEdit={onEdit} />}
            {properties && (
              <PropertyMenu
                field={field}
                properties={properties}
                last={fields.length === 1}
                onRename={() => setRenaming(field.key)}
              />
            )}
          </>
        );
        if (properties && renaming === field.key)
          return (
            <RenameProperty
              key={field.key}
              field={field}
              properties={properties}
              onDone={() => setRenaming(null)}
            />
          );
        return off ? (
          <div key={field.key} style={{ ...row("var(--space-2)"), flexWrap: "nowrap" }}>
            <span style={{ ...small, flex: 1 }}>
              {field.label} · {m.editorPropertyOff()}
            </span>
            {aside}
          </div>
        ) : (
          <GameField
            key={field.key}
            field={field}
            value={held}
            onChange={(now) => onEdit(at, now)}
            readPicture={readPicture}
            aside={aside}
          />
        );
      })}
      {properties && (
        <AddProperty
          properties={properties}
          taken={[...Object.keys(value), ...fields.map(({ key }) => key)]}
        />
      )}
    </div>
  );
}

/** A yes or no is its own switch, so it never has a second one. */
export const mayLack = (field: Field): boolean => field.optional === true && field.kind !== "yesno";

/** Whether this record uses a property that some go without: off, the game finds nothing there. */
export function UsesProperty({
  field,
  of,
  value,
  at,
  onEdit,
}: {
  field: Field;
  /** The record's name, where its own is not beside it. */
  of?: string;
  value: Json | undefined;
  at: string[];
  onEdit: GameEdit;
}) {
  const name = m.editorPropertyUses({ name: field.label });
  return (
    <Switch
      aria-label={of ? `${of}, ${name}` : name}
      checked={value !== undefined}
      onChange={(on) => onEdit(at, on ? firstValue(field) : undefined)}
    />
  );
}

export type GameSliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number | undefined;
  unit?: string | undefined;
  onChange: (now: number) => void;
};

/** One number, by sliding or typing. */
export function GameSlider({ label, value, min, max, step, unit, onChange }: GameSliderProps) {
  const id = useId();
  const by = step ?? (Number.isInteger(min) && Number.isInteger(max) ? 1 : (max - min) / 100);
  return (
    <div style={column("var(--space-1)")}>
      <label htmlFor={id} style={small}>
        {label}
        {unit ? ` (${unit})` : ""}
      </label>
      <div style={{ ...row("var(--space-3)"), flexWrap: "nowrap" }}>
        <input
          id={id}
          type="range"
          value={value}
          min={min}
          max={max}
          step={by}
          onChange={({ target }) => onChange(target.valueAsNumber)}
          style={{ flex: 1, minWidth: 80, accentColor: "var(--accent)" }}
        />
        <div style={{ width: 96 }}>
          <NumberBox
            aria-label={label}
            field={{ min, max, step: by }}
            value={value}
            onChange={(now) => onChange(now as number)}
          />
        </div>
      </div>
    </div>
  );
}
