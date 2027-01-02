import { STORY_TOOL_NAME } from "./storyTool";

/** Story pages a helper read were approved again while it works (docs/story.md, "What a helper reads"). */
export type StoryChangedFacts = {
  kind: "story-changed";
  /** The titles of the pages, as approved now. */
  pages: string[];
};

export function renderStoryChanged({ pages }: StoryChangedFacts): string {
  // i18n-exempt: a wake served to the helper, never shown to a person
  return `The person approved new words for story pages you read: ${pages.map((page) => `"${page}"`).join(", ")}. What you read is old: read them again with the ${STORY_TOOL_NAME} tool and bring your work in line. If nothing you do is affected, carry on.`;
}
