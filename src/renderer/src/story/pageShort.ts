import * as m from "@shared/i18n/messages.generated";
import type { StoryPageKind } from "@shared/story/types";

/** The short answers a kind of page has beside its words (docs/story.md, "Questions"). */
export const SHORT: Partial<
  Record<StoryPageKind, readonly { key: "want" | "block" | "rule"; label: () => string }[]>
> = {
  character: [
    { key: "want", label: m.storySheetWants },
    { key: "block", label: m.storySheetBlock },
  ],
  place: [{ key: "rule", label: m.storySheetRule }],
};
