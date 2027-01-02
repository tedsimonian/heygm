import { sep } from "node:path";
import type Database from "better-sqlite3";
import { PERSONAL_WORKSPACE_NAME } from "../paths";
import type { SqliteStatement } from "../storage/sqliteThread";
import { type Froms, foreignDataFolder, movedJson, pathRulesOf } from "./pathRules";

function columns(db: Database.Database, table: string): Set<string> {
  const rows = db.prepare(`PRAGMA table_info(${JSON.stringify(table)})`).all() as {
    name: string;
  }[];
  return new Set(rows.map((row) => row.name));
}

/**
 * The statements that rewrite one whole-path column: a value that is the
 * older folder or lies inside it, by `fromSep`, the separator of the computer
 * that wrote it. The rest of the path takes this computer's separator.
 */
function rewrites(db: Database.Database, froms: Froms, to: string, fromSep: string) {
  return (table: string, column: string, where = "1"): SqliteStatement[] => {
    if (!columns(db, table).has(column)) return [];
    const sql = `UPDATE ${table} SET ${column} = ? || replace(substr(${column}, length(?) + 1), ?, ?)
       WHERE (${where}) AND (${column} = ? OR substr(${column}, 1, length(?)) = ?)`;
    return froms.map((from) => {
      const prefix = `${from}${fromSep}`;
      return [sql, to, from, fromSep, sep, from, prefix, prefix];
    });
  };
}

function runAll(db: Database.Database, statements: readonly SqliteStatement[]): void {
  for (const [sql, ...params] of statements) db.prepare(sql).run(...params);
}

/**
 * A task's project folder and working copy name this Mac, so a folder move
 * rewrites both for every row. Its conversation file names the computer that
 * holds the conversation: this Mac's when `device_id` is null, and the other
 * computer's otherwise, which stays as it is (finding R8).
 */
function taskFolderRewrites(
  db: Database.Database,
  froms: Froms,
  to: string,
  fromSep: string = sep,
): SqliteStatement[] {
  const rewrite = rewrites(db, froms, to, fromSep);
  // The resume token is on the task's execution row, or
  // on the task row of a database from before it.
  const running = columns(db, "task_execution").has("session_file") ? "task_execution" : "tasks";
  const here = columns(db, running).has("device_id") ? "device_id IS NULL" : "1";
  return [
    ...rewrite("tasks", "repo_dir"),
    ...rewrite("tasks", "worktree_dir"),
    ...rewrite(running, "session_file", here),
  ];
}

/**
 * The whole-path columns of the main database (docs/saved-data-compatibility.md): a project's folder, a task's project and working
 * copy and a Pi helper's session file. A task held on another computer
 * keeps its conversation file, which names that computer's file. Its project
 * folder and working copy name this Mac's, so they are rewritten with every
 * other task's (`taskFolderRewrites`).
 */
export function rewriteRecordPaths(
  db: Database.Database,
  froms: Froms,
  to: string,
  fromSep: string = sep,
): void {
  const rewrite = rewrites(db, froms, to, fromSep);
  runAll(db, [
    ...rewrite("repos", "path"),
    ...taskFolderRewrites(db, froms, to, fromSep),
    // i18n-exempt: SQL
    ...(columns(db, "plugins").has("source") ? rewrite("plugins", "spec", "source = 'path'") : []),
  ]);
  // Settings hold JSON: the GM's own session file is one.
  // i18n-exempt: SQL
  const settings = db.prepare("SELECT key, value FROM settings").all() as {
    key: string;
    value: string;
  }[];
  // i18n-exempt: SQL
  const write = db.prepare("UPDATE settings SET value = ? WHERE key = ?");
  for (const row of settings) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(row.value);
    } catch {
      continue;
    }
    const moved = JSON.stringify(movedJson(parsed, froms, to, fromSep));
    if (moved !== JSON.stringify(parsed)) write.run(moved, row.key);
  }
}

/**
 * A home that moved here from another kind of computer, before the arrive
 * read the old home's paths with that home's rules (#1550), still names the
 * old data folder: its personal workspace, its tasks' working copies and its
 * settings. The next open makes the rewrite the arrive makes now. Projects
 * that landed in a folder named after their whole old path keep it: their
 * records already name that folder. Idempotent: once rewritten, the personal
 * workspace names this computer's form.
 */
export function repairForeignHomePaths(userDataDir: string, db: Database.Database): void {
  if (!columns(db, "repos").has("path")) return;
  // i18n-exempt: SQL
  const personal = db
    .prepare("SELECT path FROM repos WHERE name = ?")
    .get(PERSONAL_WORKSPACE_NAME) as { path: string } | undefined;
  if (!personal) return;
  const from = foreignDataFolder(personal.path);
  if (!from) return;
  const fromSep = pathRulesOf(personal.path).sep;
  db.transaction(() => rewriteRecordPaths(db, [from], userDataDir, fromSep))();
}
