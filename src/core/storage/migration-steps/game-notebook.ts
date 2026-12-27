import type { Migration } from "../migration";

/**
 * Which task read which page of its game's notebook, at which revision
 * (docs/game-notebook.md, "Who hears of a change"). The pages themselves are
 * files in the game. `GameNotebookReads` is the only writer; no published view
 * reads it. Dropping the table reverses it.
 */
export const migration: Migration = (db) => {
  // i18n-exempt: SQL, never shown to a person
  db.exec(`
    CREATE TABLE IF NOT EXISTS game_notebook_reads (
      project_id TEXT NOT NULL,
      area TEXT NOT NULL,
      task_id TEXT NOT NULL,
      revision INTEGER NOT NULL,
      read_at INTEGER NOT NULL,
      PRIMARY KEY (project_id, area, task_id)
    );
  `);
};
