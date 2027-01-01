import * as m from "@shared/i18n/messages.generated";
import { type StoryPage, storyPageState } from "@shared/story/types";

/** The color of a page's lamp; a note is nobody's to approve, so its lamp stays off. */
export function pageLamp(page: StoryPage, asked: boolean): "done" | "need" | undefined {
  if (page.draft.kind === "note") return undefined;
  return !asked && storyPageState(page) === "approved" ? "done" : "need";
}

/** A page's lamp with its words: approved, or waiting for the person. */
export function PageState({ page, asked }: { page: StoryPage; asked: boolean }) {
  const lamp = pageLamp(page, asked);
  if (!lamp) return null;
  const approved = lamp === "done";
  return (
    <span data-story-state={approved ? "approved" : "waits"}>
      <i className="fm-lamp" data-tone={lamp} />
      {asked
        ? storyPageState(page) === "approved"
          ? m.storyStateApprovedAsked()
          : m.storySuggestion()
        : approved
          ? m.storyStateApproved()
          : m.storyWaitsForYou()}
    </span>
  );
}
