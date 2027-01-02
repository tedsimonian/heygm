import type { Scenario } from "../mockProvider";

/**
 * A model asked for a short name for a game (docs/game-path.md, "The start").
 * A replay, not a claim about what a live model makes up.
 */
export const MADE_NAME = "Night Ferry";
export const nameAsked: string[] = [];

export const gameName: Scenario = () => {
  nameAsked.length = 0;
  return ({ body }) => {
    if (!body.includes("Name a video game from the idea")) return undefined;
    nameAsked.push(body);
    return { text: JSON.stringify({ name: MADE_NAME }) };
  };
};
