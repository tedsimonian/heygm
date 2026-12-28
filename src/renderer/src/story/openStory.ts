import { create } from "zustand";
import { useShellStore } from "../app/store";
import { settingsPlaceState } from "../plugins/point/settingsPlace";

/** The project whose story was open last, kept while the window runs. */
let last: string | null = null;

export const lastStory = (): string | null => last;

export function rememberStory(projectId: string): void {
  last = projectId;
}

/** The page or the blind test the Story screen is asked to open, until it has. */
export const useStoryAsk = create<{
  asked: { projectId: string; pageId: string } | "taste" | null;
}>()(() => ({ asked: null }));

/** Opens the Story screen at one project's story, or at one page of it. */
export function openStory(projectId: string, pageId?: string): void {
  rememberStory(projectId);
  useStoryAsk.setState({ asked: pageId === undefined ? null : { projectId, pageId } });
  useShellStore.getState().setView("story");
}

/** Opens Settings at the writing model. */
export function openWriterSettings(): void {
  useShellStore.setState(settingsPlaceState({ section: "subscriptions", item: "story-writer" }));
}

/** Opens the blind test that picks a writing model (docs/story.md, "The writing model"). */
export function openTaste(): void {
  useStoryAsk.setState({ asked: "taste" });
  useShellStore.getState().setView("story");
}
