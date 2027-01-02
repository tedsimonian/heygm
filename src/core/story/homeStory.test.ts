import { emptyContent } from "@shared/story/types";
import { afterEach, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { type AppDatabase, openDatabase } from "../storage/db";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import { seedProject } from "../workspace/seedProject";
import { startHomeStory } from "./homeStory";

let db: AppDatabase;
afterEach(() => db.close());

it("tells an open Story screen when a task is thrown away, and lets the person ask again", () => {
  const projectId = "repo-story";
  db = openDatabase(scratchDir("heygm-home-story-"));
  seedProject(db, { id: projectId, name: "Lantern Keeper", path: scratchDir("heygm-lantern-") });
  let now = 1_000;
  const tasks = new TaskService({ db, strict: true, now: () => now });
  const emit = vi.fn();
  // No model is asked here, so the parts a writing model needs stay out.
  const story = startHomeStory({
    db,
    tasks,
    emit,
    tell: vi.fn(),
    now: () => now,
    repos: { list: () => [{ id: projectId, name: "Lantern Keeper", kind: "project" }] },
    paths: { gmHomeDir: "" },
    settings: {},
    models: {},
  } as unknown as Parameters<typeof startHomeStory>[0]);
  seedTask(tasks, { id: "older", title: "Older work", repoId: projectId, status: "idle" });
  tasks.close("older", { status: "dropped", reason: "discarded", actor: "person" });

  now = 2_000;
  const draft = { ...emptyContent("scene", "The duel"), body: "Mara draws." };
  const { id, revision } = story.savePage({ projectId, draft }) as { id: string; revision: number };
  story.build({ projectId, pages: [{ id, revision }], ask: [id] });
  expect(story.book(projectId).asked).toHaveLength(1);

  now = 3_000;
  seedTask(tasks, { id: "duel", title: "The duel", repoId: projectId, status: "idle" });
  expect(story.book(projectId).asked).toHaveLength(1);
  emit.mockClear();
  tasks.close("duel", { status: "dropped", reason: "discarded", actor: "person" });
  expect(emit).toHaveBeenCalledWith("gm:story:changed", {});
  expect(story.book(projectId).asked).toEqual([]);
});
