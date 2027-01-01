import type { Scenario } from "../mockProvider";

export const CRASH_TITLE = "Crash when the big owl lands";

/**
 * A model asked to sort what players wrote about a game (docs/game-path.md,
 * "Player messages"). A replay, not a claim about how a live model sorts:
 * each message goes to the group its words name, by the number the app gave
 * it, and one that names none is spam.
 */
const GROUPS = [
  {
    words: /level 3|closes/,
    kind: "crash",
    title: CRASH_TITLE,
    about: "It happens on level 3, on Windows only.",
    frame: "Owl.Land",
  },
  {
    words: /boss|owl is too/,
    kind: "wish",
    title: "The owl is too hard to beat",
    about: "Players lose to it many times and stop there.",
  },
  {
    words: /which door/,
    kind: "question",
    title: "Which door leads out of the cave",
    about: "The sign at the cave is easy to miss.",
  },
  { words: /music/, kind: "praise", title: "The music", about: "Many hum it after playing." },
];
export const sortAsked: string[] = [];

export const playerMessages: Scenario = () => {
  sortAsked.length = 0;
  return ({ body }) => {
    if (!body.includes("You sort what players wrote about one video game")) return undefined;
    sortAsked.push(body);
    const written = [
      ...body.matchAll(/\[(\d+)\] (?:A player's message|A crash tool's list)[^\\]*\\n([^[]*)/g),
    ].map(([, number, words = ""]) => ({ number: Number(number), words }));
    const groups = GROUPS.map(({ words, ...group }) => ({
      ...group,
      note: "",
      messages: written.flatMap((message) => (words.test(message.words) ? [message.number] : [])),
    })).filter(({ messages }) => messages.length > 0);
    return { text: JSON.stringify({ groups, spam: [] }) };
  };
};
