import { type JsonObject, keyFor, placeOf, valueAt } from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useId, useState } from "react";
import { Button } from "../core/Button";
import { Input } from "../core/Input";
import { QuestionSheet } from "../core/QuestionSheet";
import { Switch } from "../core/Switch";
import { GameField } from "./GameField";
import { column, row, small } from "./parts";

/** What the person changes about the properties themselves, for every record at once. */
export type PropertyEdits = {
  /** All the records, whatever is searched for. */
  records: readonly JsonObject[];
  /** A new one, switched on for every record, for one of them, or for none yet. */
  add: (field: Field, on: "all" | "none" | JsonObject) => void;
  change: (key: string, to: { label?: string; optional?: boolean }) => void;
  remove: (key: string) => void;
  /** The keys the part itself draws with: they can be renamed, and never go. */
  needed: readonly string[];
};

type Shown = {
  fields: readonly Field[];
  properties: PropertyEdits;
  /** The record that is open, and its name; without one a new property starts with all or none. */
  of?: JsonObject;
  name?: string;
};

/** The two ways to the properties: a new one, and the names and uses of all. */
export function PropertyButtons(shown: Shown) {
  const [open, setOpen] = useState<"add" | "edit" | null>(null);
  const back = () => setOpen(null);
  return (
    <div style={row("var(--space-2)")}>
      <Button size="sm" variant="secondary" onClick={() => setOpen("add")}>
        {m.editorPropertyAdd()}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen("edit")}>
        {m.editorPropertiesEdit()}
      </Button>
      {open === "add" && <AddProperty {...shown} onBack={back} />}
      {open === "edit" && <EditProperties {...shown} onBack={back} />}
    </div>
  );
}

function AddProperty({ fields, properties, of, name: called, onBack }: Shown & Back) {
  const [label, setLabel] = useState("");
  const [kind, setKind] = useState<Field["kind"]>("number");
  const [unit, setUnit] = useState("");
  const [choices, setChoices] = useState<string[]>([]);
  const [forAll, setForAll] = useState(false);
  const [tried, setTried] = useState(false);
  const radios = useId();
  const name = label.trim().slice(0, 200);
  const twice = fields.some((field) => field.label.toLowerCase() === name.toLowerCase());
  const wrong = twice
    ? m.editorPropertyTwice()
    : !name
      ? m.editorPropertyNameNeeded()
      : kind === "choice" && choices.length < 2
        ? m.editorPropertyOptionsNeeded()
        : "";
  const add = () => {
    const taken = [
      ...fields.map(({ key }) => key),
      ...new Set(properties.records.flatMap((record) => Object.keys(record))),
    ];
    properties.add(
      {
        key: keyFor(name, taken),
        label: name,
        kind,
        optional: true,
        ...(kind === "number" && unit.trim() ? { unit: unit.trim().slice(0, 20) } : {}),
        ...(kind === "choice"
          ? {
              options: [...new Set(choices)]
                .slice(0, 100)
                .map((one) => ({ label: one, value: one })),
            }
          : {}),
      },
      forAll ? "all" : (of ?? "none"),
    );
    onBack();
  };
  return (
    <QuestionSheet title={m.editorPropertyAdd()} onBack={onBack}>
      <form
        style={column("var(--space-4)")}
        onSubmit={(event) => {
          event.preventDefault();
          if (wrong) setTried(true);
          else add();
        }}
      >
        <span style={small}>{m.editorPropertyAddHint()}</span>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(200px, 100%), 1fr))",
            gap: "var(--space-4)",
          }}
        >
          <GameField
            field={{ label: m.editorPropertyName() }}
            value={label}
            onChange={(now) => setLabel(String(now))}
            placeholder={m.editorPropertyNameHint()}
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
        </div>
        <div role="radiogroup" aria-labelledby={radios} style={column("var(--space-2)")}>
          <span id={radios} style={small}>
            {m.editorPropertyFor()}
          </span>
          {[false, true].map((all) => (
            <label
              key={String(all)}
              style={{ ...row("var(--space-2)"), flexWrap: "nowrap", cursor: "pointer" }}
            >
              <input
                type="radio"
                name={radios}
                checked={forAll === all}
                onChange={() => setForAll(all)}
              />
              <span style={{ overflowWrap: "anywhere" }}>
                {all
                  ? m.editorPropertyForAll()
                  : called
                    ? m.editorPropertyForOne({ name: called })
                    : m.editorPropertyForNone()}
              </span>
            </label>
          ))}
        </div>
        {tried && wrong && (
          <span role="alert" style={{ ...small, color: "var(--danger)" }}>
            {wrong}
          </span>
        )}
        <div style={row("var(--space-2)")}>
          <Button type="submit">{m.editorPropertyAdd()}</Button>
          <Button variant="ghost" onClick={onBack}>
            {m.editorBack()}
          </Button>
        </div>
      </form>
    </QuestionSheet>
  );
}

type Back = { onBack: () => void };

/** Every property's name, how many use it, and removing it from all of them. */
function EditProperties({ fields, properties, onBack }: Shown & Back) {
  const { records, needed } = properties;
  return (
    <QuestionSheet title={m.editorPropertiesEdit()} onBack={onBack}>
      <ul style={{ ...column("0px"), margin: 0, padding: 0, listStyle: "none" }}>
        {fields.map((field, n) => {
          const stays = fields.length === 1 || needed.includes(field.key);
          const uses = records.filter((record) => {
            const held = valueAt(record, placeOf(field.key));
            return field.kind === "yesno" ? held === true : held !== undefined;
          }).length;
          return (
            <li
              key={field.key}
              data-property={field.key}
              style={{
                ...row("var(--space-3)"),
                padding: "var(--space-3) 0",
                borderTop: n > 0 ? "2px solid var(--control-line)" : undefined,
              }}
            >
              <div style={{ ...column("var(--space-1)"), flex: "1 1 220px" }}>
                <Rename field={field} properties={properties} />
                <span style={small}>
                  {m.editorPropertyUsedBy({
                    count: formatNumber(uses),
                    all: formatNumber(records.length),
                  })}
                </span>
              </div>
              {stays ? (
                <span style={small}>{m.editorPropertyNeeded()}</span>
              ) : (
                <>
                  {field.kind !== "yesno" && (
                    <Switch
                      label={m.editorPropertyOptional()}
                      checked={field.optional === true}
                      onChange={(optional) => properties.change(field.key, { optional })}
                    />
                  )}
                  <Button
                    size="sm"
                    variant="danger"
                    aria-label={m.editorPropertyRemoveOne({ name: field.label })}
                    onClick={() => properties.remove(field.key)}
                  >
                    {m.editorPropertyRemove()}
                  </Button>
                </>
              )}
            </li>
          );
        })}
      </ul>
      <div style={row("var(--space-2)")}>
        <Button variant="secondary" onClick={onBack}>
          {m.editorDone()}
        </Button>
      </div>
    </QuestionSheet>
  );
}

/** A property's name; while the box is empty it keeps the last one. */
function Rename({ field, properties }: { field: Field; properties: PropertyEdits }) {
  const [typed, setTyped] = useState(field.label);
  const [called] = useState(field.label);
  return (
    <Input
      aria-label={m.editorPropertyNameOf({ name: called })}
      value={typed}
      onChange={({ target }) => {
        setTyped(target.value);
        const label = target.value.trim().slice(0, 200);
        if (label) properties.change(field.key, { label });
      }}
      onBlur={() => setTyped(field.label)}
    />
  );
}
