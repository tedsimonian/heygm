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

/** A page to sort: a name with no page, a word that is no name, and words a gate can hold. */
export const SORTED = {
  words:
    "The city burned on Bread Day. A woman called Sister Maren saw who did it. The bar is on the inside.",
  keep: ["Sister Maren saw who burned the city.", "The city burned on Bread Day."],
  find: "The bar is on the inside.",
} as const;

/** What the writing model finds in a page's words (docs/story.md, "Must stay true"). */
export const storySorting =
  (gateId: () => string): Scenario =>
  () =>
  ({ body }) =>
    body.includes("You read what a person wrote about the game")
      ? {
          text: JSON.stringify({
            keep: SORTED.keep,
            finds: [{ page: gateId(), text: SORTED.find, secret: "" }],
          }),
        }
      : undefined;

/** The blind test's two writers, each with words of its own (docs/story.md, "The writing model"). */
export const TASTERS = [
  {
    id: "quill-one",
    text: "The door was locked. So was his smile. “I just got here,” he said, and wiped the rain that was not on his coat.",
  },
  {
    id: "quill-two",
    text: "“You have the key?” she asked. He shook his head. It rang in his pocket when he did.",
  },
] as const;

export const tasterModels = (port: number): string =>
  JSON.stringify({
    providers: {
      "fm-mock": {
        name: "Mock provider",
        baseUrl: `http://127.0.0.1:${port}/v1`,
        api: "openai-completions",
        apiKey: "mock-key",
        models: TASTERS.map(({ id }) => ({ id, input: ["text"] })),
      },
    },
  });

export const storyTasting: Scenario =
  () =>
  ({ body }) => {
    if (!body.includes("You write one short moment for a game")) return undefined;
    const writer = TASTERS.find(({ id }) => body.includes(`"model":"${id}"`));
    return writer && { text: JSON.stringify({ text: writer.text }) };
  };
