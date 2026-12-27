import {
  entriesOf,
  type Json,
  type JsonObject,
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
import { GroupedPills } from "../core/GroupedPills";
import { Input } from "../core/Input";
import { GamePicture, GameRecord } from "./GameField";
import type { PropertyEdits } from "./Properties";
import { column, frame, type GameEdit, type PictureReader, row, small, useRing } from "./parts";

export type CollectionProps = {
  /** The records: a list, or an object that names each by its key. */
  value: Json | undefined;
  /** The key each record is called by. */
  name: string;
  fields: readonly Field[];
  picture?: string | undefined;
  /** A key to filter by, such as a rarity. */
  group?: string | undefined;
  onEdit: GameEdit;
  readPicture?: PictureReader | undefined;
  properties?: PropertyEdits | undefined;
};

/** A blank record in the shape of the others, so the game can read it. */
export function blankRecord(value: Json | undefined, name: string): JsonObject {
  const like = entriesOf(value)[0]?.value;
  if (!like) return { id: "new", [name]: m.editorNew() };
  const empty = (one: Json): Json =>
    typeof one === "number"
      ? 0
      : typeof one === "string"
        ? ""
        : typeof one === "boolean"
          ? false
          : Array.isArray(one)
            ? []
            : one === null
              ? null
              : Object.fromEntries(
                  Object.entries(one).map(([key, inside]) => [key, empty(inside)]),
                );
  return {
    ...(empty(like) as JsonObject),
    ...("id" in like ? { id: "new" } : {}),
    [name]: m.editorNew(),
  };
}

/** Many of one kind as cards: powers, items, enemies. One opens beside them, to edit. */
export function Collection({
  value,
  name,
  fields,
  picture,
  group,
  onEdit,
  readPicture,
  properties,
}: CollectionProps) {
  const [find, setFind] = useState("");
  const [kind, setKind] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const entries = entriesOf(value);
  const wordsOf = (record: JsonObject, key: string) => textOf(valueAt(record, placeOf(key)));
  const kinds = group ? [...new Set(entries.map((entry) => wordsOf(entry.value, group)))] : [];
  const groupLabels = new Map(
    fields
      .find(({ key }) => key === group)
      ?.options?.map((option) => [String(option.value), option.label]),
  );
  const sought = find.trim().toLowerCase();
  const shown = entries.filter(
    ({ value: record }) =>
      (!kind || !group || wordsOf(record, group) === kind) &&
      (!sought ||
        fields.some(({ key }) => wordsOf(record, key).toLowerCase().includes(sought)) ||
        wordsOf(record, name).toLowerCase().includes(sought)),
  );
  const open = entries.find(({ id }) => id === openId);
  const add = (record: JsonObject) => {
    const next = withEntry(value, record);
    onEdit([], next.data);
    setFind("");
    setKind("");
    setOpenId(next.id);
  };
  // Four short facts on a card: the numbers and choices a person compares.
  const facts = fields
    .filter(
      ({ key, kind: of }) => key !== name && key !== group && (of === "number" || of === "choice"),
    )
    .slice(0, 4);

  return (
    <div style={column("var(--space-4)")}>
      <div style={row("var(--space-3)")}>
        <Input
          type="search"
          aria-label={m.editorFind()}
          placeholder={m.editorFind()}
          value={find}
          onChange={(event) => setFind(event.target.value)}
          style={{ width: 200 }}
        />
        {kinds.length > 1 && kinds.length <= 12 && (
          <GroupedPills
            name={fields.find(({ key }) => key === group)?.label ?? ""}
            htmlName={`collection-${group}`}
            value={kind}
            options={[
              { value: "", label: m.editorAll() },
              ...kinds
                .filter(Boolean)
                .map((one) => ({ value: one, label: groupLabels.get(one) ?? one })),
            ]}
            onChange={setKind}
          />
        )}
        <Button size="sm" variant="secondary" onClick={() => add(blankRecord(value, name))}>
          {m.editorAdd()}
        </Button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-5)" }}>
        <ul
          style={{
            flex: "3 1 280px",
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(168px, 1fr))",
            gap: "var(--space-3)",
            alignContent: "start",
            margin: 0,
            padding: 0,
            listStyle: "none",
          }}
        >
          {shown.map(({ id, value: record }) => (
            <li key={id} style={{ display: "grid" }}>
              <CardButton open={id === openId} onPress={() => setOpenId(id === openId ? null : id)}>
                <span style={{ ...row("var(--space-3)"), flexWrap: "nowrap" }}>
                  <GamePicture
                    path={picture ? wordsOf(record, picture) : ""}
                    label={wordsOf(record, name) || id}
                    read={readPicture}
                    size={40}
                  />
                  <span style={{ fontWeight: 500, overflowWrap: "anywhere" }}>
                    {wordsOf(record, name) || id}
                  </span>
                </span>
                {group && wordsOf(record, group) && (
                  <span style={small}>
                    {groupLabels.get(wordsOf(record, group)) ?? wordsOf(record, group)}
                  </span>
                )}
                {facts.map((field) => {
                  const held = wordsOf(record, field.key);
                  if (!held) return null;
                  const label = field.options?.find(
                    (option) => String(option.value) === held,
                  )?.label;
                  return (
                    <span
                      key={field.key}
                      style={{ ...small, display: "flex", gap: "var(--space-2)" }}
                    >
                      <span style={{ flex: 1 }}>{field.label}</span>
                      <span style={{ color: "var(--fg-1)" }}>
                        {label ?? held}
                        {field.unit ? ` ${field.unit}` : ""}
                      </span>
                    </span>
                  );
                })}
              </CardButton>
            </li>
          ))}
          {shown.length === 0 && (
            <li style={small}>
              {entries.length === 0 ? m.editorNothingYet() : m.editorNothingFound()}
            </li>
          )}
        </ul>
        {open && (
          <section
            aria-label={wordsOf(open.value, name) || open.id}
            style={{
              ...frame,
              ...column("var(--space-4)"),
              flex: "1 1 260px",
              maxWidth: 380,
              padding: "var(--space-5)",
              alignSelf: "start",
              // It stays beside the cards while the person looks through them.
              position: "sticky",
              top: 64,
              maxHeight: "calc(100vh - 140px)",
              overflowY: "auto",
            }}
          >
            <GameRecord
              key={open.id}
              fields={fields}
              value={open.value}
              onEdit={(at, now) => onEdit([open.key, ...at], now)}
              readPicture={readPicture}
              properties={properties}
            />
            <div style={row("var(--space-2)")}>
              <Button size="sm" variant="secondary" onClick={() => add(open.value)}>
                {m.editorCopy()}
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  setOpenId(null);
                  onEdit([], withoutEntry(value, open.key));
                }}
              >
                {m.editorRemove()}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setOpenId(null)}>
                {m.editorClose()}
              </Button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function CardButton({
  open,
  onPress,
  children,
}: {
  open: boolean;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const { ring, ...focus } = useRing();
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onPress}
      {...focus}
      style={{
        ...frame,
        ...column("var(--space-2)"),
        borderColor: open ? "var(--accent)" : "var(--line-1)",
        background: open ? "var(--accent-dim)" : "var(--bg-1)",
        padding: "var(--space-3)",
        color: "var(--fg-1)",
        font: "inherit",
        textAlign: "start",
        cursor: "pointer",
        ...ring,
      }}
    >
      {children}
    </button>
  );
}
