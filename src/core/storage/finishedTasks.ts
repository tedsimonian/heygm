import type { AppDatabase } from "./db";
import { prepared } from "./statements";

/** The newest tasks that closed as finished in a repository, newest first, by id. */
export function finishedTaskIds(db: AppDatabase, repoId: string, limit: number): string[] {
  const rows = prepared(
    db,
    // i18n-exempt: SQL, never shown to a person
    "SELECT id FROM tasks WHERE repo_id = ? AND status = 'done' AND closed_reason = 'finished' ORDER BY closed_at DESC LIMIT ?",
  ).all(repoId, limit) as { id: string }[];
  return rows.map(({ id }) => id);
}
