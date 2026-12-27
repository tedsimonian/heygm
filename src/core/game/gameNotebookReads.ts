import type { AppDatabase } from "../storage/db";

/** The one writer of `game_notebook_reads`: which task last read which page of a game's notebook. */
export class GameNotebookReads {
  constructor(private readonly db: AppDatabase) {}

  note(projectId: string, area: string, taskId: string, revision: number, now: number): void {
    this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `INSERT INTO game_notebook_reads (project_id, area, task_id, revision, read_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (project_id, area, task_id) DO UPDATE SET revision = excluded.revision, read_at = excluded.read_at`,
      )
      .run(projectId, area, taskId, revision, now);
  }

  readers(projectId: string, area: string): string[] {
    const rows = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("SELECT task_id FROM game_notebook_reads WHERE project_id = ? AND area = ?")
      .all(projectId, area) as { task_id: string }[];
    return rows.map((row) => row.task_id);
  }
}
