import { randomUUID } from "node:crypto";
import {
  type StoryBook,
  type StoryChange,
  type StoryContent,
  type StoryOnPurpose,
  type StoryOutline,
  type StoryPage,
  type StoryPlaced,
  type StorySuggestion,
  type StoryUse,
  sameContent,
  storyChangeSchema,
  storyContentSchema,
  storyOutlineSchema,
} from "@shared/story/types";
import type { AppDatabase } from "../storage/db";

/**
 * The one writer of a project's story (docs/story.md). A draft is changed by
 * the person's save or by a suggestion they accepted; `approve` alone makes a
 * version, and only the window's own channel reaches it.
 */

type PageRow = {
  id: string;
  project_id: string;
  draft_json: string;
  revision: number;
  updated_at: number;
  approved_version: number | null;
  content_json: string | null;
  approved_at: number | null;
};

type SuggestionRow = {
  id: string;
  project_id: string;
  page_id: string | null;
  change_json: string;
  note: string;
  written_by: StorySuggestion["by"];
  model: string | null;
  task_id: string | null;
  created_at: number;
};

export type HeldPage = StoryPage & { projectId: string };
export type HeldSuggestion = StorySuggestion & { projectId: string };

/** A write made from an older copy of the page or the outline than the one kept. */
export class StoryMoved extends Error {}

export const EMPTY_OUTLINE: StoryOutline = { title: "", chapters: [], variables: [] };

function pageOf(row: PageRow): HeldPage {
  return {
    id: row.id,
    projectId: row.project_id,
    draft: storyContentSchema.parse(JSON.parse(row.draft_json)),
    revision: row.revision,
    updatedAt: row.updated_at,
    ...(row.approved_version !== null && row.content_json !== null
      ? {
          approved: {
            version: row.approved_version,
            at: row.approved_at ?? row.updated_at,
            content: storyContentSchema.parse(JSON.parse(row.content_json)),
          },
        }
      : {}),
  };
}

function suggestionOf(row: SuggestionRow): HeldSuggestion {
  return {
    id: row.id,
    projectId: row.project_id,
    ...(row.page_id ? { pageId: row.page_id } : {}),
    change: storyChangeSchema.parse(JSON.parse(row.change_json)),
    note: row.note,
    by: row.written_by,
    ...(row.model ? { model: row.model } : {}),
    ...(row.task_id ? { taskId: row.task_id } : {}),
    createdAt: row.created_at,
  };
}

// i18n-exempt: SQL, never shown to a person
const PAGES = `SELECT p.*, v.content_json, v.approved_at FROM story_pages p
  LEFT JOIN story_versions v ON v.page_id = p.id AND v.version = p.approved_version`;

export class StoryStore {
  constructor(private readonly db: AppDatabase) {}

  /** Every write of one act together, or none. */
  together<T>(write: () => T): T {
    return this.db.transaction(write)();
  }

  outline(projectId: string): { outline: StoryOutline; revision: number } {
    const row = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("SELECT outline_json, revision FROM story_books WHERE project_id = ?")
      .get(projectId) as { outline_json: string; revision: number } | undefined;
    if (!row) return { outline: EMPTY_OUTLINE, revision: 0 };
    return {
      outline: storyOutlineSchema.parse(JSON.parse(row.outline_json)),
      revision: row.revision,
    };
  }

  saveOutline(projectId: string, outline: StoryOutline, revision: number, now: number): void {
    if (this.outline(projectId).revision !== revision) throw new StoryMoved();
    this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `INSERT INTO story_books (project_id, outline_json, revision, updated_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (project_id) DO UPDATE SET
           outline_json = excluded.outline_json, revision = excluded.revision, updated_at = excluded.updated_at`,
      )
      .run(projectId, JSON.stringify(outline), revision + 1, now);
  }

  page(id: string): HeldPage | undefined {
    const row = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare(`${PAGES} WHERE p.id = ? AND p.removed_at IS NULL`)
      .get(id) as PageRow | undefined;
    return row && pageOf(row);
  }

  pages(projectId: string): HeldPage[] {
    const rows = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `${PAGES} WHERE p.project_id = ? AND p.removed_at IS NULL ORDER BY p.created_at, p.id`,
      )
      .all(projectId) as PageRow[];
    return rows.map(pageOf);
  }

  addPage(projectId: string, draft: StoryContent, now: number): string {
    const id = `story-${randomUUID()}`;
    this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `INSERT INTO story_pages (id, project_id, draft_json, revision, created_at, updated_at)
         VALUES (?, ?, ?, 1, ?, ?)`,
      )
      .run(id, projectId, JSON.stringify(draft), now, now);
    return id;
  }

  saveDraft(id: string, draft: StoryContent, revision: number, now: number): void {
    const saved = this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `UPDATE story_pages SET draft_json = ?, revision = revision + 1, updated_at = ?
         WHERE id = ? AND revision = ? AND removed_at IS NULL`,
      )
      .run(JSON.stringify(draft), now, id, revision);
    if (saved.changes === 0) throw new StoryMoved();
  }

  /** The draft as `revision` holds it becomes the version helpers read. */
  approve(id: string, revision: number, now: number): void {
    const page = this.page(id);
    if (!page || page.revision !== revision) throw new StoryMoved();
    if (page.approved && sameContent(page.draft, page.approved.content)) return;
    const version = (page.approved?.version ?? 0) + 1;
    this.together(() => {
      this.db
        .prepare(
          // i18n-exempt: SQL, never shown to a person
          "INSERT INTO story_versions (page_id, version, content_json, approved_at) VALUES (?, ?, ?, ?)",
        )
        .run(id, version, JSON.stringify(page.draft), now);
      this.db
        // i18n-exempt: SQL, never shown to a person
        .prepare("UPDATE story_pages SET approved_version = ? WHERE id = ?")
        .run(version, id);
    });
  }

  /** Taken out of the story, or put back; its words and versions stay on disk either way. */
  setRemoved(id: string, removed: boolean, now: number): void {
    this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("UPDATE story_pages SET removed_at = ? WHERE id = ?")
      .run(removed ? now : null, id);
  }

  suggest(
    projectId: string,
    input: { pageId?: string | undefined; change: StoryChange; note: string } & (
      | { by: "writer"; model: string }
      | { by: "helper"; taskId?: string | undefined }
    ),
    now: number,
  ): string {
    const id = `suggestion-${randomUUID()}`;
    this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `INSERT INTO story_suggestions
           (id, project_id, page_id, change_json, note, written_by, model, task_id, state, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
      )
      .run(
        id,
        projectId,
        input.pageId ?? null,
        JSON.stringify(input.change),
        input.note,
        input.by,
        input.by === "writer" ? input.model : null,
        input.by === "helper" ? (input.taskId ?? null) : null,
        now,
      );
    return id;
  }

  suggestion(id: string): HeldSuggestion | undefined {
    const row = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("SELECT * FROM story_suggestions WHERE id = ? AND state = 'open'")
      .get(id) as SuggestionRow | undefined;
    return row && suggestionOf(row);
  }

  /** The suggestions still waiting; one for a page taken out waits with it. */
  suggestions(projectId: string): HeldSuggestion[] {
    const rows = this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `SELECT s.* FROM story_suggestions s LEFT JOIN story_pages p ON p.id = s.page_id
         WHERE s.project_id = ? AND s.state = 'open' AND p.removed_at IS NULL
         ORDER BY s.created_at, s.id`,
      )
      .all(projectId) as SuggestionRow[];
    return rows.map(suggestionOf);
  }

  answerSuggestion(id: string, state: "used" | "declined", now: number): void {
    this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("UPDATE story_suggestions SET state = ?, answered_at = ? WHERE id = ?")
      .run(state, now, id);
  }

  noteUses(
    projectId: string,
    taskId: string,
    used: readonly { pageId: string; version: number }[],
    now: number,
  ): void {
    const write = this.db.prepare(
      // i18n-exempt: SQL, never shown to a person
      `INSERT INTO story_uses (page_id, task_id, project_id, version, used_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (page_id, task_id) DO UPDATE SET version = excluded.version, used_at = excluded.used_at`,
    );
    this.together(() => {
      for (const { pageId, version } of used) write.run(pageId, taskId, projectId, version, now);
    });
  }

  uses(projectId: string): Omit<StoryUse, "taskTitle">[] {
    const rows = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("SELECT * FROM story_uses WHERE project_id = ? ORDER BY used_at DESC")
      .all(projectId) as { page_id: string; task_id: string; version: number; used_at: number }[];
    return rows.map((row) => ({
      pageId: row.page_id,
      taskId: row.task_id,
      version: row.version,
      at: row.used_at,
    }));
  }

  /** Where a task put a page; said again, it takes the place of what the task said before. */
  notePlaced(projectId: string, placed: Omit<StoryPlaced, "landed">): void {
    this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `INSERT INTO story_placed
           (page_id, task_id, project_id, place, picture, lines_json, version, placed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (page_id, task_id) DO UPDATE SET
           place = excluded.place, picture = excluded.picture, lines_json = excluded.lines_json,
           version = excluded.version, placed_at = excluded.placed_at`,
      )
      .run(
        placed.pageId,
        placed.taskId,
        projectId,
        placed.place,
        placed.picture ?? null,
        JSON.stringify(placed.lines),
        placed.version,
        placed.at,
      );
  }

  placed(projectId: string): Omit<StoryPlaced, "landed">[] {
    const rows = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("SELECT * FROM story_placed WHERE project_id = ? ORDER BY placed_at, page_id")
      .all(projectId) as {
      page_id: string;
      task_id: string;
      place: string;
      picture: string | null;
      lines_json: string;
      version: number;
      placed_at: number;
    }[];
    return rows.map((row) => ({
      pageId: row.page_id,
      taskId: row.task_id,
      place: row.place,
      ...(row.picture ? { picture: row.picture } : {}),
      lines: JSON.parse(row.lines_json) as string[],
      version: row.version,
      at: row.placed_at,
    }));
  }

  noteAsked(projectId: string, pageId: string, now: number): void {
    this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `INSERT INTO story_asked (page_id, project_id, asked_at) VALUES (?, ?, ?)
         ON CONFLICT (page_id) DO UPDATE SET asked_at = excluded.asked_at`,
      )
      .run(pageId, projectId, now);
  }

  asked(projectId: string): StoryBook["asked"] {
    const rows = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("SELECT page_id, asked_at FROM story_asked WHERE project_id = ?")
      .all(projectId) as { page_id: string; asked_at: number }[];
    return rows.map((row) => ({ pageId: row.page_id, at: row.asked_at }));
  }

  sayOnPurpose(projectId: string, { pageId, key }: StoryOnPurpose, now: number): void {
    this.db
      .prepare(
        // i18n-exempt: SQL, never shown to a person
        `INSERT OR IGNORE INTO story_on_purpose (page_id, clash_key, project_id, said_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(pageId, key, projectId, now);
  }

  onPurpose(projectId: string): StoryOnPurpose[] {
    const rows = this.db
      // i18n-exempt: SQL, never shown to a person
      .prepare("SELECT page_id, clash_key FROM story_on_purpose WHERE project_id = ?")
      .all(projectId) as { page_id: string; clash_key: string }[];
    return rows.map((row) => ({ pageId: row.page_id, key: row.clash_key }));
  }

  /** The whole story but its tasks' titles, which the record's own owner knows. */
  book(projectId: string): Omit<StoryBook, "uses" | "placed"> {
    const { outline, revision } = this.outline(projectId);
    const pages = this.pages(projectId);
    const here = new Set(pages.map(({ id }) => id));
    return {
      projectId,
      outline,
      revision,
      pages: pages.map(({ projectId: _project, ...page }) => page),
      // One for a page that was taken out waits with it, and is back when the page is.
      suggestions: this.suggestions(projectId)
        .filter(({ pageId }) => pageId === undefined || here.has(pageId))
        .map(({ projectId: _project, ...rest }) => rest),
      onPurpose: this.onPurpose(projectId),
      asked: this.asked(projectId),
    };
  }
}
