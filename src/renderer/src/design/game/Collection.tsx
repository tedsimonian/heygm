import {
  entriesOf,
  type Json,
  type JsonObject,
  placeOf,
  textOf,
  valueAt,
  withEntry,
  withoutEntry,
  withValue,
} from "@shared/editors/data";
import type { Field } from "@shared/editors/parts";
import { shownAs } from "@shared/editors/rows";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../core/Button";
import { GroupedPills } from "../core/GroupedPills";
import { Input } from "../core/Input";
import { GamePicture, GameRecord } from "./GameField";
import { GameTable } from "./GameTable";
import type { PropertyEdits } from "./Properties";
import {
  column,
  details,
  frame,
  type GameEdit,
  type GoTo,
  type PictureReader,
  picked,
  row,
  group as set,
  small,
  useRing,
} from "./parts";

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
  goTo?: GoTo | undefined;
  /** Hears which one is open, so its owner can come back to it. */
  onOpen?: ((id: string | null) => void) | undefined;
};

/** A blank record in the shape of the others, so the game can read it. */
export function blankRecord(
  value: Json | undefined,
  name: string,
  fields: readonly Field[] = [],
): JsonObject {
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
  const blank = {
    ...(empty(like) as JsonObject),
    ...("id" in like ? { id: "new" } : {}),
    [name]: m.editorNew(),
  };
  // One picked from a list starts on the first choice: the game may not know an empty one.
  return fields.reduce<JsonObject>((record, { key, options }) => {
    const at = placeOf(key);
    const held = valueAt(record, at);
    if (!options?.[0] || held === undefined || options.some((one) => one.value === held))
      return record;
    return (withValue(record, at, options[0].value) ?? record) as JsonObject;
  }, blank);
}

/** Many of one kind as cards or as a table: powers, items, enemies. A card opens beside them, to edit. */
export function Collection({
  value,
  name,
  fields,
  picture,
  group,
  onEdit,
  readPicture,
  properties,
  goTo,
  onOpen,
}: CollectionProps) {
  const [find, setFind] = useState("");
  const [kind, setKind] = useState("");
  const [look, setLook] = useState<"cards" | "table">("cards");
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    if (!goTo) return;
    setFind("");
    setKind("");
    setLook("cards");
    setOpenId(goTo.id);
  }, [goTo]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: told once for each one opened
  useEffect(() => onOpen?.(openId), [openId]);
  const beside = useRef<HTMLElement>(null);
  // In a narrow window the fields stand under the cards, so the press brings them up.
  // A new one has its name to type first.
  const fresh = useRef(false);
  useEffect(() => {
    if (openId === null) return;
    const top = beside.current?.getBoundingClientRect().top ?? 0;
    // Beside the cards it is in view already, and the page stays where it is.
    if (top < 0 || top > window.innerHeight - 160)
      beside.current?.scrollIntoView({ block: "nearest" });
    if (fresh.current) beside.current?.querySelector("input")?.select();
    fresh.current = false;
  }, [openId]);
  const entries = entriesOf(value);
  const wordsOf = (record: JsonObject, key: string) => textOf(valueAt(record, placeOf(key)));
  const kinds = group ? [...new Set(entries.map((entry) => wordsOf(entry.value, group)))] : [];
  const groupLabels = new Map(
    fields
      .find(({ key }) => key === group)
      ?.options?.map((option) => [String(option.value), option.label]),
  );
  const kindName = fields.find(({ key }) => key === group)?.label ?? "";
  const view = useId();
  const sought = find.trim().toLowerCase();
  const shown = entries.filter(
    ({ value: record }) =>
      (!kind || !group || wordsOf(record, group) === kind) &&
      (!sought ||
        fields.some((field) =>
          shownAs(field, valueAt(record, placeOf(field.key)))
            .toLowerCase()
            .includes(sought),
        ) ||
        wordsOf(record, name).toLowerCase().includes(sought)),
  );
  const open = entries.find(({ id }) => id === openId);
  const add = (record: JsonObject) => {
    const next = withEntry(value, record);
    onEdit([], next.data);
    setFind("");
    setKind("");
    fresh.current = true;
    setOpenId(next.id);
  };
  // Two short facts on a card; the table compares the rest.
  const facts = fields
    .filter(
      ({ key, kind: of }) =>
        key !== name && key !== group && (of === "number" || of === "choice" || of === "pick"),
    )
    .slice(0, 2);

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
        {kinds.length > 1 && (
          <select
            aria-label={kindName || m.editorFilter()}
            value={kind}
            onChange={({ target }) => setKind(target.value)}
            style={{ width: 190 }}
          >
            <option value="">{kindName ? m.editorAllOf({ name: kindName }) : m.editorAll()}</option>
            {kinds.filter(Boolean).map((one) => (
              <option key={one} value={one}>
                {groupLabels.get(one) ?? one}
              </option>
            ))}
          </select>
        )}
        <GroupedPills
          name={m.editorView()}
          htmlName={view}
          value={look}
          options={[
            { value: "cards", label: m.editorViewCards() },
            { value: "table", label: m.editorViewTable() },
          ]}
          onChange={setLook}
        />
        <span style={{ marginInlineStart: "auto" }}>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => add(blankRecord(value, name, fields))}
          >
            {m.editorAdd()}
          </Button>
        </span>
      </div>
      {look === "table" && (
        <GameTable
          value={value}
          name={name}
          fields={fields}
          onEdit={onEdit}
          properties={properties}
          only={new Set(shown.map(({ id }) => id))}
        />
      )}
      <div
        style={{
          display: look === "cards" ? "flex" : "none",
          flexWrap: "wrap",
          alignItems: "flex-start",
          gap: "var(--space-5)",
        }}
      >
        <ul
          style={{
            // The fields beside them keep their width, and the cards take the rest.
            flex: "99 1 340px",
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
                    size={36}
                  />
                  <span style={column("0px")}>
                    <span style={{ fontWeight: 600, overflowWrap: "anywhere" }}>
                      {wordsOf(record, name) || id}
                    </span>
                    {group && wordsOf(record, group) && (
                      <span style={small}>
                        {groupLabels.get(wordsOf(record, group)) ?? wordsOf(record, group)}
                      </span>
                    )}
                  </span>
                </span>
                {facts.map((field) => {
                  const held = shownAs(field, valueAt(record, placeOf(field.key)));
                  if (!held) return null;
                  return (
                    <span
                      key={field.key}
                      style={{ ...small, display: "flex", gap: "var(--space-2)" }}
                    >
                      <span style={{ flex: 1 }}>{field.label}</span>
                      <span style={{ color: "var(--fg-1)", fontWeight: 600, whiteSpace: "nowrap" }}>
                        {held}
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
        <section
          ref={beside}
          aria-label={open ? wordsOf(open.value, name) || open.id : m.editorPickOne()}
          style={{
            ...details,
            // Rows stand in rows, so they ask for more of the width.
            ...(fields.some((field) => field.kind === "list")
              ? { flex: "1 1 400px", maxWidth: 520 }
              : {}),
            // It stays beside the cards while the person looks through them.
            position: "sticky",
            top: 88,
            maxHeight: "calc(100vh - 170px)",
            overflowY: "auto",
          }}
        >
          {open ? (
            <>
              <GameRecord
                key={open.id}
                fields={fields}
                value={open.value}
                name={wordsOf(open.value, name) || open.id}
                onEdit={(at, now) => onEdit([open.key, ...at], now)}
                readPicture={readPicture}
                properties={properties}
              />
              <div style={{ ...set, ...row("var(--space-2)"), flexDirection: "row" }}>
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
              </div>
            </>
          ) : (
            <span style={small}>{m.editorPickOne()}</span>
          )}
        </section>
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
  const { ring, lit, ...focus } = useRing();
  return (
    <button
      type="button"
      aria-pressed={open}
      onClick={onPress}
      {...focus}
      style={{
        ...frame,
        ...column("var(--space-2)"),
        padding: "var(--space-3)",
        color: "var(--fg-1)",
        font: "inherit",
        textAlign: "start",
        cursor: "pointer",
        ...(open ? picked : {}),
        ...(lit ? ring : {}),
      }}
    >
      {children}
    </button>
  );
}
