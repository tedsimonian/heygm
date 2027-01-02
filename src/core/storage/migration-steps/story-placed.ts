import type { Migration } from "../migration";

/**
 * Where tasks put story pages in the game, and which pages the person asked
 * the GM to put there (docs/story.md, "In your game"). `StoryStore` is the
 * only writer; no published view reads them. Dropping the two tables reverses it.
 */
export const migration: Migration = (db) => {
  // i18n-exempt: SQL, never shown to a person
  db.exec(`
    CREATE TABLE IF NOT EXISTS story_placed (
      page_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      place TEXT NOT NULL,
      picture TEXT,
      lines_json TEXT NOT NULL,
      version INTEGER NOT NULL,
      placed_at INTEGER NOT NULL,
      PRIMARY KEY (page_id, task_id)
    );
    CREATE INDEX IF NOT EXISTS story_placed_project ON story_placed (project_id);
    CREATE TABLE IF NOT EXISTS story_asked (
      page_id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      asked_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS story_asked_project ON story_asked (project_id);
  `);
};
