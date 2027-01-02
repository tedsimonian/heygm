import { join, posix, sep, win32 } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { openDatabase } from "../storage/db";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import { rewriteDatabases } from "./rewrite";

/**
 * An earlier task (finding R8): a folder move rewrites every task's project
 * folder and working copy, and keeps a placed task's conversation file.
 * A home that already moved, and so still names the older folder on that
 * row, is repaired the next time it opens.
 */

type TaskPath = {
  id: string;
  repo_dir: string;
  worktree_dir: string;
  session_file: string | null;
};

function readTasks(dir: string): TaskPath[] {
  const db = openDatabase(dir);
  try {
    return db
      .prepare(
        `SELECT t.id, t.repo_dir, t.worktree_dir, x.session_file
         FROM tasks t LEFT JOIN task_execution x ON x.task_id = t.id ORDER BY t.id`,
      )
      .all() as TaskPath[];
  } finally {
    db.close();
  }
}

function seedMovedHome(dir: string, from: string, to: string): void {
  const db = openDatabase(dir);
  try {
    const tasks = new TaskService({ db });
    // A task held here: the older move already rewrote all three paths.
    seedTask(tasks, {
      id: "here",
      title: "Here",
      repoDir: join(to, "fleet", "site"),
      worktreeDir: join(to, "worktrees", "here"),
      sessionFile: join(to, "helpers", "here", "sessions", "pi.jsonl"),
      status: "idle",
    });
    // A task held on another computer. Its project folder and working copy
    // name this Mac, and were left in the older folder. Its conversation
    // file is stored as a path into that same folder: the value a prefix
    // rewrite would change, which must keep naming the other computer's file.
    seedTask(tasks, {
      id: "placed",
      title: "Placed",
      deviceId: "mini",
      repoDir: join(from, "fleet", "site"),
      worktreeDir: join(from, "worktrees", "placed"),
      sessionFile: join(from, "helpers", "placed", "sessions", "pi.jsonl"),
      status: "idle",
    });
  } finally {
    db.close();
  }
}

afterEach(() => vi.restoreAllMocks());

describe("the folder move's rewrite of a task's folders", () => {
  it("rewrites a placed task's project folder and working copy, and keeps its conversation file", () => {
    const from = scratchDir("heygm-rewrite-from-");
    const staged = scratchDir("heygm-rewrite-staged-");
    const to = join(scratchDir("heygm-rewrite-to-"), "home");
    seedMovedHome(staged, from, from);
    rewriteDatabases(staged, [from], to);

    expect(readTasks(staged)).toEqual([
      {
        id: "here",
        repo_dir: join(to, "fleet", "site"),
        worktree_dir: join(to, "worktrees", "here"),
        session_file: join(to, "helpers", "here", "sessions", "pi.jsonl"),
      },
      {
        id: "placed",
        repo_dir: join(to, "fleet", "site"),
        worktree_dir: join(to, "worktrees", "placed"),
        session_file: join(from, "helpers", "placed", "sessions", "pi.jsonl"),
      },
    ]);
  });

  // #1550: a home moved from Windows to Linux kept its Windows paths, because the arrive matched
  // them with this computer's separator. The old home is the other kind of computer from this one.
  it("rewrites paths another kind of computer wrote, by that computer's separator, into this computer's form", () => {
    const other = sep === "\\" ? posix : win32;
    const from =
      other === win32 ? "C:\\Users\\Ada\\AppData\\Roaming\\HeyGM" : "/home/ada/.config/HeyGM";
    const staged = scratchDir("heygm-rewrite-foreign-");
    const db = openDatabase(staged);
    try {
      seedTask(new TaskService({ db }), {
        id: "here",
        title: "Here",
        repoDir: other.join(from, "fleet", "site"),
        worktreeDir: other.join(from, "worktrees", "here"),
        sessionFile: other.join(from, "helpers", "here", "sessions", "pi.jsonl"),
        status: "idle",
      });
    } finally {
      db.close();
    }
    rewriteDatabases(staged, [from], staged, other.sep);

    expect(readTasks(staged)).toEqual([
      {
        id: "here",
        repo_dir: join(staged, "fleet", "site"),
        worktree_dir: join(staged, "worktrees", "here"),
        session_file: join(staged, "helpers", "here", "sessions", "pi.jsonl"),
      },
    ]);
  });
});
