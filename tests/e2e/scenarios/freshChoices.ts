import type { Scenario } from "../mockProvider";

/**
 * A model asked for new answers to one question about a game
 * (docs/game-path.md, "Your own answer"). A replay, not a claim about what a
 * live model thinks of: the first ask gives choices with drawings, the second
 * gives something that is no answer, and the third gives others.
 */
export const FRESH = [
  { title: "Ink and gold", about: "Black ink lines, and one gold lamp that shows the way." },
  { title: "Stained glass", about: "Every room is a church window that lights up as you pass." },
];
export const LATER = { title: "Wet watercolor", about: "The colors run when it rains." };
export const freshAsked: string[] = [];

const drawing = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect width="160" height="100" fill="${color}"/><circle cx="110" cy="40" r="14" fill="#ffc83d"/></svg>`;

export const freshChoices: Scenario = () => {
  freshAsked.length = 0;
  return ({ body }) => {
    if (!body.includes("They did not like the answers they were shown")) return undefined;
    freshAsked.push(body);
    if (freshAsked.length === 2) return { text: "I cannot think of any." };
    const choices =
      freshAsked.length === 1
        ? FRESH.map((one, at) => ({ ...one, picture: drawing(at ? "#6b2a5b" : "#1c1a20") }))
        : [LATER];
    return { text: JSON.stringify({ choices }) };
  };
};
