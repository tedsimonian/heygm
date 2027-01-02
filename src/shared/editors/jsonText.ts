import { isObject, type Json, sameValue } from "./data";

/**
 * Writes an edited value back into a JSON file's own text
 * (docs/game-editors.md, "The game's files"). Everything the edit did not
 * touch keeps its characters, so a change to one number is one changed line,
 * and a helper's work elsewhere in the file merges with it.
 */

type Node = {
  value: Json;
  from: number;
  to: number;
  /** A list's items, or an object's values with where each key starts. */
  inside?: { key?: string; keyFrom: number; node: Node }[];
};

const SPACE = /[\t\n\r ]*/y;
const SCALAR = /"(?:[^"\\]|\\.)*"|[^\s,\]}:]+/y;

/** The text's values with their places. The text has already parsed as JSON. */
function nodesOf(text: string): Node {
  let at = 0;
  const skip = () => {
    SPACE.lastIndex = at;
    SPACE.exec(text);
    at = SPACE.lastIndex;
  };
  const scalar = (): Node => {
    const from = at;
    SCALAR.lastIndex = at;
    SCALAR.exec(text);
    at = SCALAR.lastIndex;
    return { value: JSON.parse(text.slice(from, at)) as Json, from, to: at };
  };
  const read = (): Node => {
    const open = text[at];
    if (open !== "{" && open !== "[") return scalar();
    const from = at++;
    const inside: NonNullable<Node["inside"]> = [];
    skip();
    while (text[at] !== "}" && text[at] !== "]") {
      const keyFrom = at;
      let key: string | undefined;
      if (open === "{") {
        key = scalar().value as string;
        skip();
        at++; // the colon
        skip();
      }
      inside.push({ ...(key === undefined ? {} : { key }), keyFrom, node: read() });
      skip();
      if (text[at] === ",") at++;
      skip();
    }
    at++;
    // A key written twice holds its last value, as JSON.parse reads it.
    const value =
      open === "["
        ? inside.map(({ node }) => node.value)
        : (Object.fromEntries(inside.map(({ key, node }) => [key, node.value])) as Json);
    return { value, from, to: at, inside };
  };
  skip();
  return read();
}

export function rewriteJson(text: string, now: Json): string {
  const body = text.replace(/^\uFEFF/, "");
  const root = nodesOf(body);
  const eol = body.includes("\r\n") ? "\r\n" : "\n";
  const unit = /\n([\t ]+)\S/.exec(body)?.[1] ?? "  ";
  const indentAt = (at: number) =>
    /^[\t ]*/.exec(body.slice(body.lastIndexOf("\n", at - 1) + 1))?.[0] ?? "";
  const slice = (node: Node) => body.slice(node.from, node.to);

  /** `like` is a sibling whose layout a new value takes. */
  const print = (node: Node | undefined, value: Json, indent: string, like?: Node): string => {
    if (node && sameValue(node.value, value)) return slice(node);
    if (!Array.isArray(value) && !isObject(value)) return JSON.stringify(value);
    const old =
      node?.inside && Array.isArray(node.value) === Array.isArray(value) ? node : undefined;
    const model = old?.inside?.length ? old : like?.inside?.length ? like : undefined;
    const oneLine = model
      ? !slice(model).includes("\n")
      : Array.isArray(value) && value.every((one) => typeof one !== "object" || one === null);
    const items = Array.isArray(value)
      ? listItems(old, value, oneLine ? indent : indent + unit)
      : Object.entries(value).map(([key, one]) => {
          const held = old?.inside?.findLast((entry) => entry.key === key);
          const sibling = model?.inside?.find((entry) => entry.key === key)?.node;
          const head = held ? body.slice(held.keyFrom, held.node.from) : `${JSON.stringify(key)}: `;
          return head + print(held?.node, one, oneLine ? indent : indent + unit, sibling);
        });
    // The same entries in the same order: each goes back in its own place, whatever the layout.
    const keys = Object.keys(value);
    if (
      old?.inside?.length === items.length &&
      old.inside.every(({ key }, n) => key === undefined || key === keys[n])
    ) {
      let at = old.from;
      const parts = old.inside.map(({ keyFrom, node: was }, n) => {
        const part = body.slice(at, keyFrom) + items[n];
        at = was.to;
        return part;
      });
      return parts.join("") + body.slice(at, old.to);
    }
    const [open, close] = Array.isArray(value) ? "[]" : "{}";
    if (items.length === 0) return `${open}${close}`;
    if (oneLine) {
      const pad = model ? /^.[\t ]+\S/.test(slice(model)) : false;
      return pad ? `${open} ${items.join(", ")} ${close}` : `${open}${items.join(", ")}${close}`;
    }
    const line = eol + indent + unit;
    return `${open}${line}${items.join(`,${line}`)}${eol}${indent}${close}`;
  };

  /** Each item keeps the text of the one it was: the same value, or the one at its place. */
  const listItems = (old: Node | undefined, value: Json[], indent: string): string[] => {
    const before = old?.inside?.map(({ node }) => node) ?? [];
    const used = new Set<Node>();
    const same = value.map((one, n) => {
      const here = before[n];
      const found =
        here && !used.has(here) && sameValue(here.value, one)
          ? here
          : before.find((node) => !used.has(node) && sameValue(node.value, one));
      if (found) used.add(found);
      return found;
    });
    return value.map((one, n) => {
      const here = before[n];
      const was = same[n] ?? (here && !used.has(here) ? here : undefined);
      return print(was, one, indent, before[0]);
    });
  };

  return (
    text.slice(0, text.length - body.length) +
    body.slice(0, root.from) +
    print(root, now, indentAt(root.from)) +
    body.slice(root.to)
  );
}

/** `globalThis.powers = `, with comments above it or without. */
const SCRIPT_HEAD =
  /^(?:\s|\/\/[^\n]*\n|\/\*[^*]*\*+(?:[^*/][^*]*\*+)*\/)*(?:globalThis|window)\.([A-Za-z_$][\w$]*)\s*=(?!=)/;

/**
 * A data file in its pieces. A page opened from the disk may load a script and
 * no JSON, so a game that opens by a double-click keeps its data as one: a
 * single global set to plain JSON. Null when a script is anything more.
 */
function piecesOf(path: string, text: string) {
  if (/\.json$/i.test(path)) return { head: "", json: text, tail: "" };
  const found = SCRIPT_HEAD.exec(text.replace(/^\uFEFF/, " "));
  if (!found) return null;
  const head = text.slice(0, found[0].length);
  const json = text.slice(head.length).replace(/\s*;?\s*$/, "");
  return { head, json, tail: text.slice(head.length + json.length), global: found[1] };
}

/** What a data file holds, or undefined when it is not data an editor can show. */
export function dataIn(path: string, text: string): Json | undefined {
  try {
    const json = piecesOf(path, text)?.json.replace(/^\uFEFF/, "");
    return json === undefined ? undefined : (JSON.parse(json) as Json);
  } catch {
    return undefined;
  }
}

/** The file's text with new data in it. The text has already been read by `dataIn`. */
export function withDataIn(path: string, text: string, now: Json): string {
  const pieces = piecesOf(path, text);
  return pieces ? pieces.head + rewriteJson(pieces.json, now) + pieces.tail : text;
}

/** The global a data script sets, which the game's code reads. */
export const globalOf = (path: string, text: string): string | undefined =>
  piecesOf(path, text)?.global;
