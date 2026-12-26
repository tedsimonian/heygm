import type { Migration } from "../migration";

/**
 * A project's story (docs/story.md; docs/saved-data/story.md): its book, its
 * pages with a draft each, every version the person approved, suggestions
 * waiting for them, which task read which version, and the clashes they said
 * are on purpose. `StoryStore` is the only writer; no published view reads
 * them. Dropping the six tables reverses it.
 */
export const migration: Migration = (db) => {
  // i18n-exempt: SQL, never shown to a person
  db.exec(`
    CREATE TABLE IF NOT EXISTS story_books (
      project_id TEXT PRIMARY KEY,
      outline_json TEXT NOT NULL,
      revision INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS story_pages (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      draft_json TEXT NOT NULL,
      revision INTEGER NOT NULL,
      approved_version INTEGER,
      removed_at INTEGER,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS story_pages_project ON story_pages (project_id);
    CREATE TABLE IF NOT EXISTS story_versions (
      page_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      content_json TEXT NOT NULL,
      approved_at INTEGER NOT NULL,
      PRIMARY KEY (page_id, version)
    );
    CREATE TABLE IF NOT EXISTS story_suggestions (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      page_id TEXT,
      change_json TEXT NOT NULL,
      note TEXT NOT NULL,
      written_by TEXT NOT NULL,
      model TEXT,
      task_id TEXT,
      state TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      answered_at INTEGER
    );
    CREATE INDEX IF NOT EXISTS story_suggestions_project ON story_suggestions (project_id, state);
    CREATE TABLE IF NOT EXISTS story_uses (
      page_id TEXT NOT NULL,
      task_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      version INTEGER NOT NULL,
      used_at INTEGER NOT NULL,
      PRIMARY KEY (page_id, task_id)
    );
    CREATE INDEX IF NOT EXISTS story_uses_project ON story_uses (project_id);
    CREATE TABLE IF NOT EXISTS story_on_purpose (
      page_id TEXT NOT NULL,
      clash_key TEXT NOT NULL,
      project_id TEXT NOT NULL,
      said_at INTEGER NOT NULL,
      PRIMARY KEY (page_id, clash_key)
    );
    CREATE INDEX IF NOT EXISTS story_on_purpose_project ON story_on_purpose (project_id);
  `);
};
