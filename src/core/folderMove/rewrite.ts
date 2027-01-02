import { existsSync } from "node:fs";
import { join, sep } from "node:path";
import Database from "better-sqlite3";
import { KNOWLEDGE_DB_FILE } from "../storage/knowledgeStore";
import type { Froms } from "./pathRules";
import { rewriteRecordPaths } from "./taskFolders";

/**
 * The app's own absolute paths in a home that moved here from another computer
 * (docs/work-mode.md): they name that computer's folder and now name this one. A path
 * is rewritten only where the whole value is one - a column or a JSON string - so
 * prose keeps the paths it was written with, as history.
 */

/** The app's databases, relative to the folder: the move checks each one and rewrites the first. */
export const DATABASES = ["gm.db", join("knowledge", KNOWLEDGE_DB_FILE)] as const;

function tables(db: Database.Database): string[] {
  return (
    db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[]
  ).map((row) => row.name);
}

function rowCounts(db: Database.Database): Record<string, number> {
  return Object.fromEntries(
    tables(db).map((table) => [
      table,
      (db.prepare(`SELECT count(*) AS n FROM ${JSON.stringify(table)}`).get() as { n: number }).n,
    ]),
  );
}

/** A database whose copy is not whole, said as a reason a move stops. */
export class DatabaseCheckError extends Error {
  constructor(
    readonly path: string,
    readonly what: string,
  ) {
    super(`The copy of ${path} did not pass its check (${what}).`);
    this.name = "DatabaseCheckError";
  }
}

/**
 * Opens each database of the staged copy - which replays its committed
 * write-ahead log, so work the older app had not folded in yet comes over -
 * rewrites the main one's paths, folds the log in, and checks the result:
 * the same rows in every table, and SQLite's own check passes. `fromSep` is
 * the separator of the computer that wrote the paths: another kind of
 * computer's on a home move from it (`pathRulesOf`).
 */
export function rewriteDatabases(
  staged: string,
  from: Froms,
  to: string,
  fromSep: string = sep,
): string[] {
  const rewritten: string[] = [];
  for (const name of DATABASES) {
    const path = join(staged, name);
    if (!existsSync(path)) continue;
    const db = new Database(path, { fileMustExist: true });
    try {
      const before = rowCounts(db);
      if (name === "gm.db") {
        db.transaction(() => rewriteRecordPaths(db, from, to, fromSep))();
        rewritten.push(name);
      }
      db.pragma("wal_checkpoint(TRUNCATE)");
      const after = rowCounts(db);
      if (JSON.stringify(after) !== JSON.stringify(before))
        throw new DatabaseCheckError(name, "a different number of rows");
      const check = db.pragma("quick_check", { simple: true });
      if (check !== "ok") throw new DatabaseCheckError(name, String(check));
    } finally {
      db.close();
    }
  }
  return rewritten;
}
