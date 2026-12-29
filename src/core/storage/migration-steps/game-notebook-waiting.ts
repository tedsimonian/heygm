import type { Migration } from "../migration";

/**
 * What a job wrote for its game's notebook while its own work is not in the
 * game yet (docs/game-notebook.md, "Until the work is in the game").
 * `GameNotebookWaiting` is the only writer; no published view reads it.
 * Dropping the table reverses it.
 */
export const migration: Migration = (db) => {
  // i18n-exempt: SQL, never shown to a person
  db.exec(`
    CREATE TABLE IF NOT EXISTS game_notebook_waiting (
      task_id TEXT NOT NULL,
      area TEXT NOT NULL,
      project_id TEXT NOT NULL,
      changes_json TEXT NOT NULL,
      PRIMARY KEY (task_id, area)
    );
  `);
};
