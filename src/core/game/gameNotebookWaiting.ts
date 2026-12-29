import {
  GAME_NOTEBOOK_LIMITS,
  type GameFact,
  type GameNotebookPage,
  gameFactSchema,
} from "@shared/game/notebook";
import { z } from "zod";
import type { AppDatabase } from "../storage/db";

/**
 * One fact a job wrote or removed. `over` is when the page's own fact of that
 * id was written, as the job saw it, or null where the page had none: what the
 * person changed since then stays theirs.
 */
const waitingChangeSchema = z.object({
  id: z.string(),
  fact: gameFactSchema.nullable(),
  over: z.string().nullable(),
});
const waitingPageSchema = z.object({
  changes: z.array(waitingChangeSchema),
  /** The files the job says the area covers, and the page's own list it saw. */
  files: z.object({ now: z.array(z.string()), was: z.array(z.string()) }).optional(),
});
export type WaitingPage = z.infer<typeof waitingPageSchema>;

/** The one writer of `game_notebook_waiting`: what jobs wrote whose work is not in the game yet. */
export class GameNotebookWaiting {
  constructor(private readonly db: AppDatabase) {}

  save(projectId: string, taskId: string, area: string, page: WaitingPage): void {
    this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `INSERT INTO game_notebook_waiting (task_id, area, project_id, changes_json) VALUES (?, ?, ?, ?)
         ON CONFLICT (task_id, area) DO UPDATE SET changes_json = excluded.changes_json`,
      )
      .run(taskId, area, projectId, JSON.stringify(page));
  }

  /** Every area a job wrote on. */
  of(taskId: string): { projectId: string; area: string; page: WaitingPage }[] {
    const rows = this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        "SELECT project_id, area, changes_json FROM game_notebook_waiting WHERE task_id = ? ORDER BY area",
      )
      .all(taskId) as { project_id: string; area: string; changes_json: string }[];
    return rows.map((row) => ({
      projectId: row.project_id,
      area: row.area,
      page: waitingPageSchema.parse(JSON.parse(row.changes_json)),
    }));
  }

  tasks(): string[] {
    const rows = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("SELECT DISTINCT task_id FROM game_notebook_waiting")
      .all() as { task_id: string }[];
    return rows.map((row) => row.task_id);
  }

  end(taskId: string, area: string): void {
    this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("DELETE FROM game_notebook_waiting WHERE task_id = ? AND area = ?")
      .run(taskId, area);
  }
}

/** The page as the job that wrote `waiting` left it. */
export function withWaiting(
  page: GameNotebookPage | null,
  waiting: WaitingPage | undefined,
): { files: string[]; facts: GameFact[] } {
  const facts = new Map((page?.facts ?? []).map((fact) => [fact.id, fact]));
  for (const { id, fact } of waiting?.changes ?? [])
    if (fact) facts.set(id, fact);
    else facts.delete(id);
  return { files: waiting?.files?.now ?? page?.files ?? [], facts: [...facts.values()] };
}

/** What a job changed on the page, kept until its work is in the game. */
export function waitingFrom(
  page: GameNotebookPage | null,
  next: { files: string[]; facts: GameFact[] },
  before: WaitingPage | undefined,
): WaitingPage {
  const were = new Map((page?.facts ?? []).map((fact) => [fact.id, fact]));
  // A word written again was written from the page as it is now.
  const kept = new Map((before?.changes ?? []).map((change) => [change.id, change]));
  const now = new Map(next.facts.map((fact) => [fact.id, fact]));
  const over = (id: string, fact: GameFact | null) => {
    const earlier = kept.get(id);
    return earlier?.fact === fact ? earlier.over : (were.get(id)?.at ?? null);
  };
  const changes = [
    ...next.facts
      .filter((fact) => were.get(fact.id) !== fact)
      .map((fact) => ({ id: fact.id, fact, over: over(fact.id, fact) })),
    ...[...were.keys()]
      .filter((id) => !now.has(id))
      .map((id) => ({ id, fact: null, over: over(id, null) })),
  ];
  const was = before?.files?.was ?? page?.files ?? [];
  return { changes, ...(same(next.files, was) ? {} : { files: { now: next.files, was } }) };
}

/**
 * The page once the job's work is in the game. Another page may have come in
 * between: a fact the person changed or anyone removed since the job saw it
 * stays so, and of two jobs' words the one that came in last stands.
 */
export function landWaiting(
  page: GameNotebookPage | null,
  { changes, files }: WaitingPage,
): { files: string[]; facts: GameFact[]; changed: { id: string; old?: GameFact }[] } {
  const facts = new Map((page?.facts ?? []).map((fact) => [fact.id, fact]));
  const changed: { id: string; old?: GameFact }[] = [];
  for (const { id, fact, over } of changes) {
    const old = facts.get(id);
    if (old?.from === "person" && old.at !== over) continue;
    if (!old && (over !== null || !fact)) continue;
    if (fact) {
      if (old && old.says === fact.says && old.why === fact.why && old.from === fact.from) continue;
      if (!old && facts.size >= GAME_NOTEBOOK_LIMITS.facts) continue;
      facts.set(id, fact);
    } else facts.delete(id);
    changed.push({ id, ...(old ? { old } : {}) });
  }
  const own = page?.files ?? [];
  const covered = !files
    ? own
    : same(own, files.was)
      ? files.now
      : [...new Set([...own, ...files.now])].slice(0, GAME_NOTEBOOK_LIMITS.files);
  return { files: covered, facts: [...facts.values()], changed };
}

const same = (a: readonly string[], b: readonly string[]) =>
  JSON.stringify(a) === JSON.stringify(b);
