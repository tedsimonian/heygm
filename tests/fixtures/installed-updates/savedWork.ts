import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { openDatabase } from "../../../src/core/storage/db";
import { seedTask } from "../../../src/core/tasks/seedTask";
import { TaskService } from "../../../src/core/tasks/taskService";
import { readSavedData } from "../../e2e/savedData";

const id = "installer-saved-work";
const title = "Finish the installation guide";
const draft = "Keep the introduction and the annotated installation notes.\n";

/** HGM-640: a real saved task and a person's draft survive replacement. */
export function seedSavedWork(root: string) {
  const db = openDatabase(root);
  try {
    seedTask(new TaskService({ db, strict: true }), {
      id,
      title,
      status: "queued",
      startPolicy: "on-request",
    });
  } finally {
    db.close();
  }
  mkdirSync(join(root, "personal-workspace"), { recursive: true });
  writeFileSync(join(root, "personal-workspace", "installation-guide.md"), draft);
}
export function savedWorkPresent(root: string): boolean {
  const row = readSavedData(root, (db) =>
    db.prepare("SELECT title FROM tasks WHERE id = ?").get(id),
  ) as { title: string } | undefined;
  return (
    row?.title === title &&
    readFileSync(join(root, "personal-workspace", "installation-guide.md"), "utf8") === draft
  );
}
