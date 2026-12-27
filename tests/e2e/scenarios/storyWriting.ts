import type { Scenario } from "../mockProvider";

/**
 * The writing model's two questions (docs/story.md), told apart by how each
 * opens. A replay, not a claim about what a live model writes: the write
 * answers a new text for the page, and the check answers one clash whose two
 * quotes the journey's own pages hold.
 */
export const WRITTEN_BODY =
  "Mara keeps the last lantern on the coast. She talks to it when nobody is near, and stops when they are.";
export const WRITTEN_NOTE = "I made up that she talks to the lantern.";
export const CLASH = {
  message: "This page says Mara raised both hands, and her own page says she lost one.",
  here: "Mara raised both hands",
  there: "Mara lost her left hand",
};

export const storyWriting =
  (maraId: () => string): Scenario =>
  () =>
  ({ body }) => {
    if (body.includes("You help a person write the story"))
      return { text: JSON.stringify({ body: WRITTEN_BODY, note: WRITTEN_NOTE }) };
    if (body.includes("You check one page of a game"))
      return { text: JSON.stringify({ clashes: [{ ...CLASH, page: maraId() }] }) };
    return undefined;
  };
