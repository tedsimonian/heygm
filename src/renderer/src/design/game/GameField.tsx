import { firstValue, type Json, placeOf, textOf, valueAt, withValue } from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import { shownAs } from "@shared/editors/rows";
import * as m from "@shared/i18n/messages.generated";
import { useContext, useEffect, useId, useState } from "react";
import { Button } from "../core/Button";
import { Input } from "../core/Input";
import { NumberInput, NumberStepper } from "../core/NumberStepper";
import { Switch } from "../core/Switch";
import { TextArea } from "../core/TextArea";
import { PropertyButtons, type PropertyEdits } from "./Properties";
import {
  column,
  type GameEdit,
  group,
  heading,
  OpenLink,
  type PictureReader,
  row,
  small,
  usePicture,
} from "./parts";
import { Rows, RowsCell } from "./Rows";

export type GameFieldProps = {
  /** What it edits: its label, its kind and its bounds. */
  field: Omit<Field, "key" | "kind"> & { kind?: Field["kind"] };
  value: Json | undefined;
  /** The value now, or with `inside` what now stands at that place within it. */
  onChange: (now: Json, inside?: string[]) => void;
  readPicture?: PictureReader | undefined;
  /** The name is read out but not drawn, and the box shows only under the hand, as in a table's cell. */
  bare?: boolean;
  /** Its box shows all the same. */
  boxed?: boolean;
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
  boxed,
  aside,
  placeholder,
  autoFocus,
}: GameFieldProps) {
  const id = useId();
  const { kind = "text", label, options = [] } = field;
  const name = bare ? { "aria-label": label } : { id };
  const look = bare && !boxed ? cellLook : undefined;
  const linked = useContext(OpenLink);
  // One that is gone has no page to open.
  const open =
    kind === "pick" &&
    !(bare && !boxed) &&
    field.from &&
    options.some((one) => String(one.value) === textOf(value))
      ? linked(field.from["@path"], textOf(value))
      : null;
  if (kind === "list") {
    const rows = {
      field: { ...field, kind },
      value,
      readPicture,
      onEdit: (at: string[], now: Json | undefined) => {
        // A key taken out of a row is a change to the row, so a list never gets a hole.
        if (now !== undefined) onChange(now, at);
        else onChange(withValue(value, at, undefined) ?? value ?? []);
      },
    };
    if (bare) return <RowsCell {...rows} />;
    return (
      <div style={column("var(--space-2)")}>
        <span style={{ ...row("var(--space-2)"), flexWrap: "nowrap" }}>
          <span style={{ ...small, flex: 1 }}>{label}</span>
          {aside}
        </span>
        <Rows {...rows} />
      </div>
    );
  }
  const number = {
    ...name,
    value: typeof value === "number" ? value : textOf(value),
    onChange,
    min: field.min,
    max: field.max,
    step: field.step,
  };
  const control =
    kind === "yesno" ? (
      <Switch aria-label={label} checked={value === true} onChange={onChange} />
    ) : kind === "number" ? (
      bare ? (
        <NumberInput {...number} {...(look ? { style: look } : {})} />
      ) : (
        <NumberStepper {...number} {...stepWords(label)} />
      )
    ) : kind === "choice" || kind === "pick" ? (
      <Choice
        {...name}
        look={look}
        options={options}
        link={kind === "pick"}
        value={value}
        onChange={onChange}
      />
    ) : kind === "long" ? (
      <TextArea
        {...name}
        value={textOf(value)}
        rows={bare ? 1 : 3}
        {...(look
          ? { style: { ...look, padding: "7px 10px", lineHeight: "22px", resize: "none" } }
          : {})}
        onChange={(event) => onChange(event.target.value)}
      />
    ) : kind === "tags" ? (
      <Tags {...name} look={look} value={value} onChange={onChange} />
    ) : (
      <Input
        {...name}
        value={textOf(value)}
        placeholder={placeholder}
        autoFocus={autoFocus}
        {...(look ? { style: look } : {})}
        // A code that was a number stays one while it still reads as one.
        onChange={({ target }) =>
          onChange(typeof value === "number" ? asNumber(target.value) : target.value)
        }
      />
    );
  const goes = open && (
    <Button
      size="sm"
      variant="ghost"
      aria-label={`${m.editorOpenLink()}: ${shownAs({ ...field, kind, key: "" }, value)}`}
      onClick={open}
    >
      {m.editorOpenLink()}
    </Button>
  );
  if (bare)
    return goes ? (
      <span style={{ ...row("var(--space-1)"), flexWrap: "nowrap" }}>
        {control}
        {goes}
      </span>
    ) : (
      control
    );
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
        {goes}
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

/** What a screen reader calls the − and the + beside a number. */
export const stepWords = (name: string) => ({
  less: m.editorLess({ name }),
  more: m.editorMore({ name }),
});

type Named = { id?: string; "aria-label"?: string; look?: React.CSSProperties | undefined };

/** A cell looks like plain words until the hand or the keyboard is on it. */
const cellLook: React.CSSProperties = {
  minHeight: 36,
  padding: "0 10px",
  borderColor: "transparent",
  background: "transparent",
};

const tagsOf = (words: string) =>
  words
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);

/** Typed with commas; a comma being typed is not yet a tag. */
function Tags({
  look,
  value,
  onChange,
  ...name
}: Named & Pick<GameFieldProps, "value" | "onChange">) {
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
      {...(look ? { style: look } : {})}
      onChange={({ target }) => {
        setTyped(target.value);
        onChange(tagsOf(target.value));
      }}
    />
  );
}

function Choice({
  look,
  options,
  link,
  value,
  onChange,
  ...name
}: Named &
  Pick<GameFieldProps, "value" | "onChange"> & {
    options: NonNullable<Field["options"]>;
    /** Its choices are records of the game, so one can be gone. */
    link?: boolean;
  }) {
  const held = textOf(value);
  const at = options.findIndex((option) =>
    link ? String(option.value) === held : option.value === value,
  );
  const gone = link && at < 0 && held !== "";
  return (
    <select
      {...name}
      value={String(at)}
      onChange={({ target }) => {
        const picked = options[Number(target.value)];
        if (picked) onChange(picked.value);
      }}
      aria-invalid={gone || undefined}
      style={{ width: "100%", ...look, ...(gone ? { borderColor: "var(--danger)" } : {}) }}
    >
      {/* The game holds a value the editor's list does not name: it is shown, never changed by itself. */}
      {at < 0 && (
        <option value="-1">
          {gone ? m.editorPickGone({ name: held }) : held || (link ? m.editorPickNone() : "")}
        </option>
      )}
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
  value: Json;
  /** What the record is called. */
  name: string;
  /** The place inside the record, and what is there now. */
  onEdit: GameEdit;
  readPicture?: PictureReader | undefined;
  /** Lets the person add, rename and remove the properties themselves. */
  properties?: PropertyEdits | undefined;
};

/** Every field of one record: one power, one point, one enemy. What the person added stands apart. */
export function GameRecord({
  fields,
  value,
  name,
  onEdit,
  readPicture,
  properties,
}: GameRecordProps) {
  const drawn = (field: Field) => {
    const at = placeOf(field.key);
    const held = valueAt(value, at);
    const use = mayLack(field) && (
      <UsesProperty field={field} value={held} at={at} onEdit={onEdit} />
    );
    return use && held === undefined ? (
      <div key={field.key} style={{ ...row("var(--space-2)"), flexWrap: "nowrap" }}>
        <span style={{ ...column("0px"), flex: 1 }}>
          <span style={small}>{field.label}</span>
          <span style={{ ...small, color: "var(--fg-3)" }}>{m.editorPropertyOff()}</span>
        </span>
        {use}
      </div>
    ) : (
      <GameField
        key={field.key}
        field={field}
        value={held}
        onChange={(now, inside = []) => onEdit([...at, ...inside], now)}
        readPicture={readPicture}
        aside={use}
      />
    );
  };
  const own = properties ? fields.filter((field) => field.optional) : [];
  return (
    <>
      {fields.filter((field) => !own.includes(field)).map(drawn)}
      {properties && (
        <div style={group}>
          <h3 style={heading}>{m.editorProperties()}</h3>
          {own.length > 0 ? own.map(drawn) : <span style={small}>{m.editorPropertiesNone()}</span>}
          <PropertyButtons fields={fields} properties={properties} of={value} name={name} />
        </div>
      )}
    </>
  );
}

/** A yes or no is its own switch, so it never has a second one. */
export const mayLack = (field: Field): boolean => field.optional === true && field.kind !== "yesno";

/** Whether this record uses a property that some go without: off, the game finds nothing there. */
function UsesProperty({
  field,
  value,
  at,
  onEdit,
}: {
  field: Field;
  value: Json | undefined;
  at: string[];
  onEdit: GameEdit;
}) {
  return (
    <Switch
      aria-label={m.editorPropertyUses({ name: field.label })}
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
          style={{ flex: 1, minWidth: 80 }}
        />
        <div style={{ width: 150 }}>
          <NumberStepper
            aria-label={label}
            {...stepWords(label)}
            min={min}
            max={max}
            step={by}
            value={value}
            onChange={onChange}
          />
        </div>
      </div>
    </div>
  );
}
