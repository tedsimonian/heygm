import {
  entriesOf,
  type Json,
  type JsonObject,
  placeOf,
  sameValue,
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
import { GameRecord } from "./GameField";
import { GameTable } from "./GameTable";
import type { PropertyEdits } from "./Properties";
import {
  column,
  type GameEdit,
  type GoTo,
  type PictureReader,
  pictureKey,
  row,
  group as set,
} from "./parts";
import { type GameInPlace, Showcase } from "./Showcase";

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
  /** The records as the game holds them, so what is not saved yet shows. */
  saved?: Json | undefined;
  /** The running game, which then stands in the big picture's place. */
  game?: GameInPlace | undefined;
  /** What stands under the open one's fields, such as a test of it. */
  after?: React.ReactNode;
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

/** Many of one kind: powers, items, enemies. One is open as a big picture with its fields beside it; a table compares them all. */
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
  saved,
  game,
  after,
}: CollectionProps) {
  const [find, setFind] = useState("");
  const [kind, setKind] = useState("");
  const [look, setLook] = useState<"game" | "picture" | "table">(
    game && !game.off ? "game" : "picture",
  );
  const [openId, setOpenId] = useState<string | null>(null);
  useEffect(() => {
    if (!goTo) return;
    setFind("");
    setKind("");
    setLook((now) => (now === "table" ? "picture" : now));
    setOpenId(goTo.id);
  }, [goTo]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: told once for each one opened
  useEffect(() => onOpen?.(openId), [openId]);
  const beside = useRef<HTMLElement>(null);
  // A new one has its name to type first.
  const fresh = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each one opened
  useEffect(() => {
    if (!fresh.current) return;
    fresh.current = false;
    // In a narrow window the fields stand under the picture, so a new one brings them up.
    beside.current?.querySelector("input")?.select();
    beside.current?.querySelector("input")?.scrollIntoView({ block: "nearest" });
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
  // One is always open: the first, until the person picks.
  const open = entries.find(({ id }) => id === openId) ?? entries[0];
  const before = new Map(entriesOf(saved).map(({ id, value: record }) => [id, record]));
  const add = (record: JsonObject) => {
    const next = withEntry(value, record);
    onEdit([], next.data);
    setFind("");
    setKind("");
    fresh.current = true;
    setOpenId(next.id);
  };
  // One short fact under each name; the table compares the rest.
  const fact = fields.find(({ key, kind: of }) => key !== name && of === "number");
  const pictured = pictureKey(
    entries.map((entry) => entry.value),
    picture,
  );
  const items = entries.map(({ id, value: record }) => {
    const held = fact ? shownAs(fact, valueAt(record, placeOf(fact.key))) : "";
    return {
      id,
      label: wordsOf(record, name) || id,
      picture: pictured ? wordsOf(record, pictured) : "",
      fact: fact && held ? `${fact.label} ${held}${fact.unit ? ` ${fact.unit}` : ""}` : "",
      changed: saved !== undefined && !sameValue(record, before.get(id)),
    };
  });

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
            ...(game ? [{ value: "game" as const, label: m.editorViewGame() }] : []),
            { value: "picture", label: m.editorViewPicture() },
            { value: "table", label: m.editorViewTable() },
          ]}
          onChange={(next) => {
            setLook(next);
            if (next !== "table") game?.onShow(next === "game");
          }}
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
      <div style={{ display: look === "table" ? "none" : "block" }}>
        <Showcase
          items={items}
          only={new Set(shown.map(({ id }) => id))}
          openId={open?.id}
          onPick={setOpenId}
          readPicture={readPicture}
          place={look === "game" ? game?.view : undefined}
          empty={entries.length === 0 ? m.editorNothingYet() : m.editorNothingFound()}
        >
          {open && (
            <section
              ref={beside}
              aria-label={wordsOf(open.value, name) || open.id}
              style={column("var(--space-4)")}
            >
              <GameRecord
                key={open.id}
                fields={fields}
                value={open.value}
                saved={before.get(open.id)}
                name={wordsOf(open.value, name) || open.id}
                onEdit={(at, now) => onEdit([open.key, ...at], now)}
                readPicture={readPicture}
                properties={properties}
              >
                {after}
              </GameRecord>
              <div style={{ ...set, ...row("var(--space-2)"), flexDirection: "row" }}>
                <Button size="sm" variant="secondary" onClick={() => add(open.value)}>
                  {m.editorCopy()}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    // The one beside it opens, never the first of a long row.
                    const at = entries.indexOf(open);
                    setOpenId((entries[at + 1] ?? entries[at - 1])?.id ?? null);
                    onEdit([], withoutEntry(value, open.key));
                  }}
                >
                  {m.editorRemove()}
                </Button>
              </div>
            </section>
          )}
        </Showcase>
      </div>
    </div>
  );
}
