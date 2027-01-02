import { addColumn } from "./addColumn";
import type { AppDatabase } from "./db";

/** Original captions stay with their messages, never copied into card evidence. */
export function addOriginalPersonText(db: AppDatabase): void {
  addColumn(db, "card_messages", "person_text", "TEXT");
  addColumn(db, "person_asks", "person_text", "TEXT");
  addColumn(db, "task_events", "person_text", "TEXT");
  db.exec(`CREATE INDEX IF NOT EXISTS task_events_person_source
    ON task_events (task_id, id DESC) WHERE kind = 'steered' AND actor = 'person'`);
  // A source is a message identity, not an invented task or a second ledger.
  db.exec(`CREATE UNIQUE INDEX IF NOT EXISTS decisions_correction_source
    ON decisions (wake) WHERE kind = 'correction'`);
}
