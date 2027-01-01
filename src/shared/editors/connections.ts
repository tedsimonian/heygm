import {
  type EditorEdit,
  entriesOf,
  type Json,
  placeOf,
  valueAt,
  withEditsOver,
  withValue,
} from "./data";
import {
  EDITOR_FILE,
  EDITORS_FOLDER,
  type Editor,
  type EditorView,
  placeShown,
  readEditor,
  recordsOf,
  sourceOf,
} from "./editor";
import { linksOf, lostLinks, nameAt } from "./links";
import { childrenOf, type EditorComponent, type Field, insideOf } from "./parts";
import { choicesOf, withPicks } from "./rows";

/**
 * How a game connects (docs/game-editors.md, "How it connects"): which of its
 * things lead to which. Nobody writes this down. It is read from the lists the
 * game's editors show and the links their fields hold, so it is as different
 * from game to game as they are, and never out of date.
 */

/** One thing of the game: a record, the one thing of a `Record`, or a word of a plain list. */
export type Thing = {
  key: string;
  /** Its list, by the game's own file (`sourceOf`), and its name there. */
  source: string;
  id: string;
  name: string;
  /** The path of its picture in the game. */
  picture?: string | undefined;
};
export type ThingGroup = {
  source: string;
  title: string;
  /** The first editor that shows these; a list that fields only pick from has none. */
  editor?: string | undefined;
  things: Thing[];
};
/** One thing that uses another, and the words of the field that says so. */
export type Connection = { from: string; to: string; label: string };
export type LookAt =
  /** It uses something that is no longer in the game: `gone` is an id of the list `list`. */
  | { kind: "lost"; thing: Thing; editor: string; list: string; gone: string }
  /** Nothing leads to it, and this is what that means for a player. */
  | { kind: "unreached"; thing: Thing; editor: string; why: string };
export type Connections = {
  /** Lists side by side: what uses stands before what is used. */
  columns: ThingGroup[][];
  connections: Connection[];
  look: LookAt[];
};

type Opened = Pick<EditorView, "id" | "file" | "data">;
type Found = ThingGroup & {
  /** What a link names each thing by, which is not its id in a list without ids. */
  named: Map<string, Thing>;
  unreached?: string | undefined;
};

/** The game's editors as the person sees them, with what they have not saved yet. */
export function withDrafts(
  views: readonly Opened[],
  draftOf: (id: string) => readonly EditorEdit[],
): Opened[] {
  const fileOf = (id: string) => `${EDITORS_FOLDER}/${id}.json`;
  const pathsOf = ({ id, file }: Opened): Record<string, string> => {
    const read = readEditor(file);
    return { ...("editor" in read ? read.editor.data : {}), [EDITOR_FILE]: fileOf(id) };
  };
  let files: { [path: string]: Json } = {};
  for (const view of views)
    for (const [name, path] of Object.entries(pathsOf(view))) {
      const held = name === EDITOR_FILE ? view.file : view.data[name];
      if (held !== undefined) files[path] = held;
    }
  for (const view of views) {
    const paths = pathsOf(view);
    const edits = draftOf(view.id).flatMap((edit) => {
      const path = paths[edit.at[0] ?? ""];
      return path ? [{ ...edit, at: [path, ...edit.at.slice(1)] }] : [];
    });
    if (edits.length === 0) continue;
    // Each edit says what the person saw, so a file that moved on since is still found.
    const was = edits.reduce<Json>(
      (held, { at, was: seen }) => withValue(held, at, seen) ?? held,
      files,
    );
    files = withEditsOver(was as { [path: string]: Json }, files, edits);
  }
  return views.map((view) => ({
    id: view.id,
    file: files[fileOf(view.id)] ?? view.file,
    data: Object.fromEntries(
      Object.entries(pathsOf(view)).flatMap(([name, path]) =>
        name !== EDITOR_FILE && files[path] !== undefined ? [[name, files[path]]] : [],
      ),
    ),
  }));
}

/** What a list is called: the editor or the tab that shows only it, or its own key in the file. */
function titleOf(editor: Editor, shown: EditorComponent, path: string): string {
  const inside = (id: string): EditorComponent[] => {
    const part = editor.components.find((one) => one.id === id);
    return part ? [part, ...childrenOf(part).flatMap(inside)] : [];
  };
  const onlyThis = (parts: readonly EditorComponent[]) =>
    new Set(parts.map(placeShown).filter((one) => one !== undefined)).size === 1;
  if (onlyThis(editor.components)) return editor.title;
  for (const part of editor.components)
    for (const { title, child } of part.component === "Tabs" ? part.tabs : []) {
      const behind = inside(child);
      if (behind.includes(shown) && onlyThis(behind)) return title;
    }
  return nameOfPlace(path);
}
const nameOfPlace = (path: string): string => {
  const words = (placeOf(path).at(-1) ?? "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1).toLowerCase();
};

/** Every pick a field holds, with the words of the field the person sees first. */
const picksIn = (field: Field): Field[] => [
  ...(field.kind === "pick" && field.from ? [field] : []),
  ...insideOf(field).flatMap(picksIn),
];

/** The lists of the game: first those an editor shows, then those one only picks from. */
function groupsOf(editors: readonly (Opened & { editor: Editor })[]): Map<string, Found> {
  const groups = new Map<string, Found>();
  const add = (group: Found) => {
    const known = groups.get(group.source);
    if (known) known.unreached ??= group.unreached;
    else groups.set(group.source, group);
  };
  for (const { id: from, editor, data } of editors)
    for (const part of editor.components) {
      const path = placeShown(part);
      if (path === undefined) continue;
      const source = sourceOf(editor, path);
      const title = titleOf(editor, part, path);
      const named = new Map<string, Thing>();
      const things: Thing[] = [];
      if (part.component === "Record") {
        if (recordsOf(part, data).length > 0)
          things.push({ key: nameAt(source, ""), source, id: "", name: title });
      } else {
        const list = valueAt(data, placeOf(path));
        const name = "name" in part ? part.name : undefined;
        const picture = "picture" in part ? part.picture : undefined;
        const called = choicesOf(list, name);
        entriesOf(list).forEach(({ id, value }, n) => {
          const { value: link = id, label = id } = called[n] ?? {};
          const drawn = picture === undefined ? undefined : valueAt(value, placeOf(picture));
          const thing = {
            key: nameAt(source, id),
            source,
            id,
            name: label,
            ...(typeof drawn === "string" && drawn ? { picture: drawn } : {}),
          };
          things.push(thing);
          named.set(String(link), thing);
        });
      }
      add({
        source,
        title,
        editor: from,
        things,
        named,
        unreached: "unreached" in part ? part.unreached : undefined,
      });
    }
  for (const { editor, data } of editors)
    for (const part of editor.components)
      for (const field of "fields" in part ? part.fields.flatMap(picksIn) : []) {
        const path = field.from?.["@path"] ?? "";
        const source = sourceOf(editor, path);
        if (groups.has(source)) continue;
        const named = new Map(
          choicesOf(valueAt(data, placeOf(path)), field.name).map(({ value, label }) => [
            String(value),
            { key: nameAt(source, String(value)), source, id: String(value), name: label },
          ]),
        );
        add({ source, title: field.label, things: [...named.values()], named });
      }
  return groups;
}

/** Puts each list one column after the last list that uses it; a circle is cut where it closes. */
function columnsOf(groups: readonly Found[], connections: readonly Connection[]): ThingGroup[][] {
  const home = new Map(
    groups.flatMap(({ source, things }) => things.map(({ key }) => [key, source])),
  );
  const usedBy = new Map<string, Set<string>>(groups.map(({ source }) => [source, new Set()]));
  for (const { from, to } of connections) {
    const [user, used] = [home.get(from), home.get(to)];
    if (user !== undefined && used !== undefined && user !== used) usedBy.get(used)?.add(user);
  }
  const at = new Map<string, number>();
  const place = (source: string, above: readonly string[]): number => {
    const known = at.get(source);
    if (known !== undefined) return known;
    const users = [...(usedBy.get(source) ?? [])].filter(
      (user) => user !== source && !above.includes(user),
    );
    const own = Math.max(-1, ...users.map((user) => place(user, [...above, source]))) + 1;
    at.set(source, own);
    return own;
  };
  const columns: ThingGroup[][] = [];
  for (const { named: _named, unreached: _unreached, ...group } of groups) {
    const n = place(group.source, []);
    while (columns.length <= n) columns.push([]);
    columns[n]?.push(group);
  }
  return columns.filter((column) => column.length > 0);
}

export function connectionsOf(views: readonly Opened[]): Connections {
  const editors = views.flatMap((view) => {
    const read = readEditor(view.file);
    return "editor" in read ? [{ ...view, editor: read.editor }] : [];
  });
  const groups = groupsOf(editors);
  const connections = new Map<string, Connection>();
  const look = new Map<string, LookAt>();
  for (const { id: from, editor, data } of editors) {
    for (const part of editor.components) {
      const path = placeShown(part);
      if (path === undefined || !("fields" in part)) continue;
      const group = groups.get(sourceOf(editor, path));
      const fields = withPicks(part.fields, data);
      recordsOf(part, data).forEach(({ value }, n) => {
        const thing = group?.things[n];
        if (!thing) return;
        for (const field of fields)
          for (const link of linksOf(field, value)) {
            const used = groups
              .get(sourceOf(editor, link.field.from?.["@path"] ?? ""))
              ?.named.get(String(link.to));
            if (!used || used.key === thing.key) continue;
            const key = `${thing.key}${used.key}`;
            if (!connections.has(key))
              connections.set(key, { from: thing.key, to: used.key, label: field.label });
          }
      });
    }
    for (const lost of lostLinks(editor, data)) {
      const part = editor.components.find((one) => one.id === lost.id);
      const path = lost.path ?? (part && placeShown(part));
      const thing =
        path &&
        groups
          .get(sourceOf(editor, path))
          ?.things.find(({ id }) => id === (lost.path ? lost.id : ""));
      if (thing)
        look.set(`${thing.key}${nameAt(lost.source, lost.to)}`, {
          kind: "lost",
          thing,
          editor: from,
          list: lost.source,
          gone: lost.to,
        });
    }
  }
  const all = [...connections.values()];
  const reached = new Set(all.map(({ to }) => to));
  for (const { unreached: why, editor, things } of groups.values())
    if (why && editor)
      for (const thing of things)
        if (!reached.has(thing.key)) look.set(thing.key, { kind: "unreached", thing, editor, why });
  const joined = new Set(all.flatMap(({ from, to }) => [from, to]));
  // A list nothing leads to or from has its own editor, and nothing to say here.
  const shown = [...groups.values()].filter(({ things }) =>
    things.some(({ key }) => joined.has(key)),
  );
  return { columns: columnsOf(shown, all), connections: all, look: [...look.values()] };
}

/** Everything one thing uses or is used by. */
export const touchedBy = (connections: readonly Connection[], key: string): Map<string, string> =>
  new Map(
    connections.flatMap(({ from, to, label }) =>
      from === key ? [[to, label] as const] : to === key ? [[from, label] as const] : [],
    ),
  );
