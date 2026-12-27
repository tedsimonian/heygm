import type { Migration } from "../migration";

/**
 * The tool calls Settings → Usage counts (docs/usage.md, "Tools and
 * skills"): one row per local day, task, tool and opened skill ('' when the
 * calls opened none), with its calls, its failed calls and their estimated
 * size, never an argument or an answer. Empty on every existing install.
 * `recordToolSpend` is the only writer; no published view reads it.
 * Dropping the table reverses it.
 */
// i18n-exempt: SQL, never shown
export const migration: Migration = `
  CREATE TABLE IF NOT EXISTS tool_days (
    day TEXT NOT NULL,
    task_id TEXT NOT NULL,
    tool TEXT NOT NULL,
    skill TEXT NOT NULL,
    calls INTEGER NOT NULL,
    failed INTEGER NOT NULL,
    tokens INTEGER NOT NULL,
    PRIMARY KEY (day, task_id, tool, skill)
  ) WITHOUT ROWID;
`;
