import {
  existsSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, sep } from "node:path";
import Database from "better-sqlite3";
import { defaultClaudeConfigDir } from "../claude/claudeQuota";
import { claudeSessionFolders, encodeClaudeProjectDir } from "../claude/claudeTranscript";
import { KNOWLEDGE_DB_FILE } from "../storage/knowledgeStore";
import { UnsupportedSavedDataError } from "../storage/savedDataCompatibility";
import names from "./olderNames.json" with { type: "json" };

/**
 * Brings saved work from before HeyGM's own words over to them
 * (docs/saved-data-compatibility.md, "Older names"): the folders, files,
 * tables and columns, and the fixed values and keys the app itself wrote
 * (`olderNames.json`, old name to new). What a person or a model wrote is
 * never touched: a game about a captain keeps its captain.
 *
 * Runs before anything reads the folder, and does nothing once no older name
 * is left. Each step can run again, so a start that ends partway finishes at
 * the next one. The database changes in one transaction, and its file takes
 * its new name last.
 */

const NAMES = new Map(Object.entries(names as Record<string, string>));
const DATABASE = "firstmate.db";
/** The folders whose names changed, which are also the first part of saved paths. */
const FOLDERS = ["firstmate", "crewmates"] as const;
/** Folders that hold only what other programs or the person keep. */
const SKIPPED = new Set([
  "accounts",
  "attachments",
  "cache",
  "chromium",
  "fleet",
  "node_modules",
  "panel-files",
  "plugins",
  "plugins-staging",
  "repos",
  "runtimes",
  "tools",
  "worktree-pool",
  "worktree-seeds",
  "worktree-trash",
  "worktrees",
]);
/** Keys and columns that hold what someone wrote or named. */
const WRITTEN =
  /(?:^|_)(?:answer|body|branch|content|description|goal|html|label|markdown|message|name|path|prompt|question|repo|said|slug|summary|text|title|url|why|words)$/i;
const MAYBE_OLDER = /captain|crew|mate|card-fm-|fm-custom-|\[fm-op\]|inf-/i;

const newName = (name: string): string => NAMES.get(name) ?? name;

/** Whether a name can only be the app's own: several words joined the way code joins them. */
const codeLike = (name: string): boolean => /[_.:-]|[a-z][A-Z]/.test(name) && name !== "first-mate";

/**
 * The app's own marks inside longer text: ids of the GM's cards and of custom
 * connections, the line that opens the app's word to the GM, and in a card's
 * HTML the classes and hooks its style and controls go by.
 */
function newMarks(value: string): string {
  const next = value
    .replaceAll("card-fm-", "card-gm-")
    .replace(/\bfm-custom-(?=[a-f0-9]{16}\b)/g, "gm-custom-")
    // i18n-exempt: marks the app itself reads
    .replaceAll("\u2063FIRSTMATE_OP: v1", "\u2063GM_OP: v1")
    .replaceAll("[fm-op]", "[gm-op]");
  return next.includes("inf-") && /<[a-z]/i.test(next)
    ? next.replace(/(?<=["'`\s.#]|\bdata-)inf-(?=[a-z])/g, "gm-")
    : next;
}

export type OlderRoots = readonly string[];

function newPath(value: string, roots: OlderRoots): string | null {
  for (const root of roots)
    for (const folder of FOLDERS) {
      const older = `${root}${sep}${folder}`;
      if (value === older || value.startsWith(`${older}${sep}`))
        return `${root}${sep}${newName(folder)}${value.slice(older.length)}`;
    }
  return null;
}

/** One saved value under its key or column, in today's names. */
export function newValue(key: string, saved: string, roots: OlderRoots): string {
  if (!MAYBE_OLDER.test(saved)) return saved;
  const value = newMarks(saved);
  const path = newPath(value, roots);
  if (path !== null) return path;
  if (/^\s*[[{"]/.test(value)) {
    try {
      const parsed: unknown = JSON.parse(value);
      const next = newJson(parsed, roots, key);
      return next === parsed ? value : JSON.stringify(next);
    } catch {
      return value;
    }
  }
  const known = NAMES.get(value);
  if (known !== undefined) return WRITTEN.test(key) && !codeLike(value) ? value : known;
  // A setting's key and a reference carry what they are about after the name: `crew-labels:<id>`.
  const cut = value.search(/[:.]/);
  const first = value.slice(0, Math.max(cut, 0));
  if (/key$/i.test(key) || ((codeLike(first) || !/\s/.test(value)) && !WRITTEN.test(key)))
    return newName(first) + value.slice(first.length);
  return value;
}

/** A saved JSON value in today's names; the very same value when nothing in it is older. */
export function newJson(value: unknown, roots: OlderRoots, key = ""): unknown {
  if (typeof value === "string") return newValue(key, value, roots);
  if (Array.isArray(value)) {
    const next = value.map((item) => newJson(item, roots, key));
    return next.some((item, index) => item !== value[index]) ? next : value;
  }
  if (value === null || typeof value !== "object") return value;
  let changed = false;
  const entries = Object.entries(value).map(([name, item]) => {
    const to = newMarks(newName(name));
    const renamed = to !== name && !(to in value) ? to : name;
    const next = newJson(item, roots, name);
    if (renamed !== name || next !== item) changed = true;
    return [renamed, next] as const;
  });
  return changed ? Object.fromEntries(entries) : value;
}

const quoted = (name: string) => `"${name.replaceAll('"', '""')}"`;
const newSql = (sql: string) =>
  sql.replace(/[A-Za-z_][\w-]*/g, (word) =>
    NAMES.has(word) ? newName(word) : word.replace(/[A-Za-z_]\w*/g, newName),
  );

type SchemaRow = { type: string; name: string; tbl_name: string; sql: string | null };

/** Renames what a database holds, all of it or none. */
export function renameDatabase(path: string, roots: OlderRoots): void {
  const db = new Database(path, { fileMustExist: true });
  try {
    // i18n-exempt: SQL, never shown to a person
    db.pragma("foreign_keys = OFF");
    // i18n-exempt: SQL, never shown to a person
    db.pragma("ignore_check_constraints = ON");
    db.unsafeMode(true);
    db.function("new_value", { deterministic: true }, (key: unknown, value: unknown) =>
      typeof value === "string" ? newValue(String(key), value, roots) : value,
    );
    db.transaction(() => {
      const schema = db
        // i18n-exempt: SQL, never shown to a person
        .prepare("SELECT type, name, tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL")
        .all() as SchemaRow[];
      const virtual = schema.filter((row) => /^CREATE VIRTUAL/i.test(row.sql ?? ""));
      const tables = schema.filter(
        (row) =>
          row.type === "table" &&
          !virtual.includes(row) &&
          !virtual.some((table) => row.name.startsWith(`${table.name}_`)) &&
          !row.name.startsWith("sqlite_"),
      );
      // Views, triggers and indexes name what changes, so they go first and come back in new names.
      const made = schema.filter((row) => row.type !== "table");
      for (const type of ["view", "trigger", "index"])
        for (const row of made) if (row.type === type) db.exec(`DROP ${type} ${quoted(row.name)}`);
      for (const table of [...tables, ...virtual]) {
        const columns = (db.pragma(`table_info(${quoted(table.name)})`) as { name: string }[]).map(
          (column) => column.name,
        );
        for (const column of columns) {
          const at = quoted(column);
          db.prepare(
            // i18n-exempt: SQL, never shown to a person
            `UPDATE ${quoted(table.name)} SET ${at} = new_value(?, ${at})
             WHERE typeof(${at}) = 'text'
               AND (${at} LIKE '%captain%' OR ${at} LIKE '%crew%' OR ${at} LIKE '%mate%'
                 OR ${at} LIKE '%fm-%' OR ${at} LIKE '%inf-%')
               AND new_value(?, ${at}) <> ${at}`,
          ).run(column, column);
          if (newName(column) !== column && !virtual.includes(table))
            db.exec(
              `ALTER TABLE ${quoted(table.name)} RENAME COLUMN ${at} TO ${quoted(newName(column))}`,
            );
        }
        if (newName(table.name) !== table.name)
          db.exec(`ALTER TABLE ${quoted(table.name)} RENAME TO ${quoted(newName(table.name))}`);
      }
      // A column's default names an older value too, and nothing but the table's own words holds it.
      // i18n-exempt: SQL, never shown to a person
      db.pragma("writable_schema = ON");
      const words = db.prepare(
        // i18n-exempt: SQL, never shown to a person
        "UPDATE sqlite_master SET sql = ? WHERE type = 'table' AND name = ?",
      );
      for (const row of db
        // i18n-exempt: SQL, never shown to a person
        .prepare("SELECT name, sql FROM sqlite_master WHERE type = 'table' AND sql IS NOT NULL")
        .all() as SchemaRow[]) {
        const sql = newSql(row.sql ?? "");
        if (sql !== row.sql) words.run(sql, row.name);
      }
      // i18n-exempt: SQL, never shown to a person
      db.pragma("writable_schema = OFF");
      for (const type of ["index", "trigger", "view"])
        for (const row of made) if (row.type === type) db.exec(newSql(row.sql ?? ""));
    })();
    const check = db.pragma("quick_check", { simple: true });
    if (check !== "ok")
      throw new Error(`The saved work did not pass its check (${String(check)}).`);
    db.pragma("wal_checkpoint(TRUNCATE)");
  } finally {
    db.close();
  }
}

function renameFile(path: string, roots: OlderRoots): void {
  const text = readFileSync(path, "utf8");
  if (!MAYBE_OLDER.test(text)) return;
  const line = (words: string, spaces?: number): string => {
    if (!MAYBE_OLDER.test(words)) return words;
    try {
      const parsed: unknown = JSON.parse(words);
      const next = newJson(parsed, roots);
      return next === parsed ? words : JSON.stringify(next, null, spaces);
    } catch {
      // A line cut off by a crash stays as it is; its reader knows it.
      return words;
    }
  };
  const next = path.endsWith(".jsonl")
    ? text
        .split("\n")
        .map((words) => line(words))
        .join("\n")
    : line(text, text.includes("\n  ") ? 2 : undefined) +
      (text.endsWith("\n") && !text.includes("\n\n") ? "\n" : "");
  const written = next.replace(/\n\n$/, "\n");
  if (written === text) return;
  const half = `${path}.renaming`;
  writeFileSync(half, written, { mode: statSync(path).mode });
  renameSync(half, path);
}

/** `last` takes the files whose older names say there is work left, to rename once all else is done. */
function renameTree(dir: string, roots: OlderRoots, top: boolean, last: (() => void)[]): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIPPED.has(entry.name)) continue;
      // A home set aside or a work folder keeps folders and a database of its own.
      if (holdsOlderNames(path)) renameHome(path, [...roots, path]);
      else renameTree(path, roots, false, last);
    } else if (entry.isFile()) {
      if (/\.jsonl?$/.test(entry.name)) renameFile(path, roots);
      if (entry.name === KNOWLEDGE_DB_FILE) renameDatabase(path, roots);
      const to = join(dir, newName(entry.name));
      if (to === path || (top && entry.name.startsWith(DATABASE)) || existsSync(to)) continue;
      if (DEVICE_FILES.includes(entry.name)) last.push(() => renameSync(path, to));
      else renameSync(path, to);
    }
  }
}

/**
 * The accounts folder is otherwise other programs' own, but a custom
 * connection's id names its folder and its entries there.
 */
function renameConnections(dir: string, own = false): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    const to = join(dir, newMarks(entry.name));
    if (entry.isDirectory()) {
      if (!own && !/^(?:fm|gm)-custom-/.test(entry.name)) continue;
      if (to !== path && !existsSync(to)) renameSync(path, to);
      renameConnections(to, true);
    } else if (entry.isFile() && entry.name.endsWith(".json")) {
      const text = readFileSync(path, "utf8");
      const next = newMarks(text);
      if (next === text) continue;
      const half = `${path}.renaming`;
      writeFileSync(half, next, { mode: statSync(path).mode });
      renameSync(half, path);
    }
  }
}

/** What an app that only shows another computer's work kept, which has no database of its own. */
const DEVICE_FILES = [
  "crew-labels.json",
  "crew-labels-short.json",
  "crew-grouping.json",
  "first-mates.json",
];

const holdsOlderNames = (dir: string): boolean =>
  [DATABASE, ...FOLDERS, ...DEVICE_FILES.map((name) => join("devices", name))].some((name) =>
    existsSync(join(dir, name)),
  );

function renameHome(dir: string, roots: OlderRoots, beforeLast?: () => void): void {
  const database = join(dir, DATABASE);
  const named = join(dir, newName(DATABASE));
  const brings = existsSync(database) && !existsSync(named);
  // First of all: saved work that cannot be read is refused with nothing renamed.
  if (brings)
    try {
      renameDatabase(database, roots);
    } catch {
      throw new UnsupportedSavedDataError("database");
    }
  const last: (() => void)[] = [];
  renameTree(dir, roots, true, last);
  // Another program's sign-in folder is never opened: only a custom connection's own.
  const accounts = join(dir, "accounts");
  if (existsSync(accounts)) renameConnections(accounts);
  beforeLast?.();
  for (const folder of FOLDERS)
    if (existsSync(join(dir, folder)) && !existsSync(join(dir, newName(folder))))
      renameSync(join(dir, folder), join(dir, newName(folder)));
  for (const rename of last) rename();
  if (brings) renameSync(database, named);
}

/**
 * Brings the data folder's older names over, if it holds any. `claudeDir` is
 * the folder Claude Code keeps its conversations in, each under the name of
 * the folder it ran in: the GM's moves with it, so the conversation goes on.
 */
export function bringOlderNames(
  userData: string,
  claudeDir: string = defaultClaudeConfigDir(),
): boolean {
  if (!holdsOlderNames(userData)) return false;
  renameHome(userData, [userData], () => {
    for (const folder of claudeSessionFolders(claudeDir))
      for (const ran of ["firstmate", join("firstmate", "home")]) {
        const place = (inside: string) =>
          join(folder, "projects", encodeClaudeProjectDir(join(userData, inside)));
        const to = place(ran.replace("firstmate", newName("firstmate")));
        if (existsSync(place(ran)) && !existsSync(to)) renameSync(place(ran), to);
      }
  });
  return true;
}
