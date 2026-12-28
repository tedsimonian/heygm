import type { Scenario } from "../mockProvider";
import { sinceLastUser } from "../providerRequest";

/**
 * A GM that leaves out the area of a game's work, as a real model did on
 * Windows: it files the picture without one, reads the refusal, and files it
 * again with the area the refusal lists.
 */
export const COIN_WORDS = "draw one small gold coin picture";
export const COIN_TITLE = "Draw a small gold coin picture";
/** The project the GM names, and each area it sent, in order. */
export const forgottenAreaCalls: { repoId: string; areas: (string | undefined)[] } = {
  repoId: "",
  areas: [],
};

export const forgottenArea: Scenario = () => {
  forgottenAreaCalls.areas = [];
  return ({ body, isFirstmate, wantsStream }) => {
    if (!isFirstmate || !wantsStream) return undefined;
    const { user, results } = sinceLastUser(body);
    if (!user.includes(COIN_WORDS)) return undefined;
    const area = results.at(-1)?.includes("names no area") ? "art" : undefined;
    if (results.length > 0 && !area) return { text: "I started an art helper on the coin." };
    forgottenAreaCalls.areas.push(area);
    return {
      calls: [
        {
          name: "spawn_crewmate",
          args: {
            title: COIN_TITLE,
            goal: "Draw one small gold coin picture.",
            user_words: COIN_WORDS,
            repo_id: forgottenAreaCalls.repoId,
            ...(area ? { area } : {}),
          },
        },
      ],
    };
  };
};
