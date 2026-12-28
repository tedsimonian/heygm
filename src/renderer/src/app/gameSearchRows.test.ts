import { emptyContent, type StoryBook, type StoryPageKind } from "@shared/story/types";
import type { TaskView } from "@shared/tasks";
import { describe, expect, it } from "vitest";
import { storySearchRows, workSearchRows } from "./gameSearchRows";

const page = (kind: StoryPageKind, title: string) => ({
  id: title,
  draft: emptyContent(kind, title),
  revision: 1,
  updatedAt: 0,
});
const book = {
  projectId: "moth-post",
  pages: [
    page("character", "Mirra"),
    ...["The wet letter", "The last ferry", "The lamp", "The storm"].map((t) => page("scene", t)),
  ],
} as unknown as StoryBook;
const task = (id: string, status: string, lastEventAt: number) =>
  ({ id, title: `Draw ${id}`, status, tags: [], kind: "work", lastEventAt }) as unknown as TaskView;

describe("Find's rows about the game", () => {
  it("offers a few pages before any words, and finds the rest by name or by kind", () => {
    expect(storySearchRows([book], "")).toHaveLength(3);
    expect(storySearchRows([book], "ferry").map(({ storyPage }) => storyPage)).toEqual([
      { projectId: "moth-post", pageId: "The last ferry" },
    ]);
    expect(storySearchRows([book], "scene")).toHaveLength(4);
    expect(storySearchRows([book], "dragon")).toEqual([]);
  });

  it("puts the name typed whole before a longer one", () => {
    const pages = [
      page("scene", "Mirra waits"),
      page("scene", "Old Mirra"),
      page("character", "Mirra"),
    ];
    expect(
      storySearchRows([{ ...book, pages } as unknown as StoryBook], "mirra").map((r) => r.label),
    ).toEqual(["Mirra", "Mirra waits", "Old Mirra"]);
  });

  it("offers open work first, and finished work only by its name", () => {
    const tasks = [task("lamp", "done", 3), task("ferry", "open", 2), task("rain", "dropped", 1)];
    expect(workSearchRows(tasks, "").map(({ taskId }) => taskId)).toEqual(["ferry"]);
    expect(workSearchRows(tasks, "lamp").map(({ taskId }) => taskId)).toEqual(["lamp"]);
    expect(workSearchRows(tasks, "rain")).toEqual([]);
  });
});
