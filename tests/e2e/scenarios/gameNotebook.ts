import type { ScriptedCall } from "../../helpers/scriptedCalls";
import type { Scenario, ScenarioAnswer } from "../mockProvider";
import { sinceLastUser } from "../providerRequest";
import { MOCK_GITHUB_STORY, mockStory } from "./changeStory";
import { mergeShellCall, mergeShellTurn } from "./mergeShell";

/**
 * One small game job that settles something about the game
 * (docs/game-notebook.md, "Until the work is in the game"): a scripted
 * crewmate makes the sword stronger, writes that down in the game's notebook
 * and shows its merge card. It is a replay of the host's part, not a claim
 * about what a live model writes down.
 */
export const GAME_NOTEBOOK_MARKER = "make the sword stronger";
export const GAME_NOTEBOOK_PROJECT = "repo-moth";
export const GAME_NOTEBOOK_TITLE = "feat: the sword does 14 damage";
export const GAME_NOTEBOOK_WORDS = "The sword does 14 damage.";

/** What the crewmate was told by each call, for the journey to read. */
export const gameNotebookAnswers: string[] = [];

const SWORD_STORY = {
  ...MOCK_GITHUB_STORY,
  why: ["Fights felt slow."],
  whatChanged: ["The sword does 14 damage."],
  before: ["The sword did 10 damage."],
  after: ["The sword does 14 damage."],
  checked: [{ check: "One hit", result: "It took 14 HP." }],
  verification: ["Read the sword's numbers."],
};

/** The GM's one turn: a job of a game always names its area. */
function started(body: string): ScenarioAnswer | undefined {
  const { user, results } = sinceLastUser(body);
  if (!user.includes(GAME_NOTEBOOK_MARKER)) return undefined;
  if (results.length > 0) return { text: "I started a helper on the sword." };
  return {
    calls: [
      {
        name: "spawn_crewmate",
        args: {
          title: "Make the sword stronger",
          goal: "The sword does 14 damage.",
          user_words: GAME_NOTEBOOK_MARKER,
          repo_id: GAME_NOTEBOOK_PROJECT,
          area: "design",
          leave_merging_to_project: true,
          shape: { rigor_ask: "quick" },
        },
      },
    ],
  };
}

export const gameNotebook: Scenario =
  () =>
  ({ body, isFirstmate, wantsStream }) => {
    if (!wantsStream || !body.includes(GAME_NOTEBOOK_MARKER)) return undefined;
    if (isFirstmate) return started(body);
    const { results, pending } = mergeShellTurn(body, GAME_NOTEBOOK_MARKER);
    if (pending) return { text: "" };
    gameNotebookAnswers.splice(0, gameNotebookAnswers.length, ...results);
    const card: ScriptedCall = {
      name: "show_merge_card",
      args: { id: "merge-sword", story: mockStory(GAME_NOTEBOOK_TITLE, results[0], SWORD_STORY) },
    };
    const steps: ScriptedCall[] = [
      mergeShellCall(
        body,
        `printf '14\\n' > sword.txt && git add sword.txt && git commit -q -m '${GAME_NOTEBOOK_TITLE}' && git rev-parse HEAD~1 main HEAD`,
      ),
      {
        name: "game_notebook",
        args: {
          action: "write",
          area: "combat",
          revision: 0,
          facts: [
            {
              id: "sword-damage",
              says: GAME_NOTEBOOK_WORDS,
              why: "Fights felt slow.",
              from: "helper",
            },
          ],
          files: ["sword.txt"],
        },
      },
      card,
      // The game has no map: the helper hears so once, and goes on (docs/game-map.md).
      card,
      { name: "report", args: { text: "The sword does 14 damage." } },
    ];
    const next = steps[results.length];
    return next ? { calls: [next] } : { text: "Waiting for the captain." };
  };
