import type { ScriptedCall } from "../../helpers/scriptedCalls";
import type { Scenario, ScenarioAnswer } from "../mockProvider";
import { MOCK_GITHUB_STORY, mockStory } from "./changeStory";
import { WEB_GAME } from "./gameOpens";
import { mergeShellCall, mergeShellTurn } from "./mergeShell";

/**
 * A job on a game with a vision page (docs/game-judge.md). The judge, a
 * stand-in model like the helper, finds the same line broken in both versions
 * the helper offers: the first goes back, the second reaches the person with
 * the warning. A second job runs with the judge turned off.
 */
export const JUDGE_MARKER = "make falling scarier";
export const JUDGE_TITLE = "feat: a fall hurts more";
export const UNJUDGED_MARKER = "make the wind louder";
export const UNJUDGED_TITLE = "feat: the wind is louder";
export const JUDGE_LINE = "Falling never sends you far back.";
export const JUDGE_SHOWS = "A fall now starts the whole level again.";

export const JUDGED_GAME = {
  ...WEB_GAME,
  "game/vision.md": `# What this game must be\n\n- One button is enough.\n- ${JUDGE_LINE}\n- The night is quiet.\n`,
} as const;

const STORY = {
  ...MOCK_GITHUB_STORY,
  why: ["A fall felt like nothing."],
  whatChanged: ["A fall hurts more."],
  before: ["You got up where you fell."],
  after: ["You start the level again."],
  checked: [{ check: "One fall", result: "It hurts." }],
  verification: ["Fell once."],
};

/** What the helper was told by its calls, and how often the judge was asked. */
export const judged = { answers: [] as string[], asked: 0 };

function startJob(body: string): ScenarioAnswer | undefined {
  for (const [marker, title] of [
    [UNJUDGED_MARKER, "Turn up the wind"],
    [JUDGE_MARKER, "Harder falls"],
  ] as const)
    if (body.includes(marker) && !body.includes(title))
      return {
        calls: [
          {
            name: "spawn_crewmate",
            args: {
              title,
              goal: "The player feels it.",
              user_words: marker,
              repo_id: "repo-lamp",
              area: "code",
              leave_merging_to_project: true,
              shape: { rigor_ask: "quick" },
            },
          },
        ],
      };
  return undefined;
}

export const gameJudge: Scenario = () => {
  judged.answers = [];
  judged.asked = 0;
  return ({ body, isFirstmate, wantsStream }) => {
    if (body.includes("You are the second reader of a game")) {
      judged.asked += 1;
      return {
        text: JSON.stringify({
          lines: [
            { line: 1, verdict: "holds", shows: "Nothing new to press." },
            { line: 2, verdict: "breaks", shows: JUDGE_SHOWS },
          ],
        }),
      };
    }
    if (!wantsStream) return undefined;
    if (isFirstmate) return startJob(body);
    const quiet = body.includes(UNJUDGED_MARKER);
    if (!quiet && !body.includes(JUDGE_MARKER)) return undefined;
    const title = quiet ? UNJUDGED_TITLE : JUDGE_TITLE;
    const turn = mergeShellTurn(body, quiet ? UNJUDGED_MARKER : JUDGE_MARKER);
    if (turn.pending) return { text: "" };
    // A slow computer still checks or reads when the call answers: the helper waits for its wake.
    const waits = turn.results.filter((answer) => /is still (checking|reading)/.test(answer));
    const results = turn.results.filter((answer) => !waits.includes(answer));
    const wakes = body.match(/(HeyGM's check|The judge's read) of your game/g)?.length ?? 0;
    if (wakes < waits.length) return { text: "Waiting." };
    if (!quiet) judged.answers = results;
    const change = (text: string) =>
      mergeShellCall(
        body,
        `printf '%s\\n' '${text}' > lamp.js && git commit -q -am '${title}' && git rev-parse HEAD~1 main HEAD`,
      );
    const card = (reading: string | undefined): ScriptedCall => ({
      name: "show_merge_card",
      args: { id: "merge-fall", story: mockStory(title, reading, STORY) },
    });
    const done: ScriptedCall = { name: "report", args: { text: "It is in." } };
    // The first answer to each card says once that the game has no map.
    const steps = quiet
      ? [change("globalThis.wind = 2;"), card(results[0]), card(results[0]), done]
      : [
          change("globalThis.fall = 1;"),
          card(results[0]),
          card(results[0]),
          change("globalThis.fall = 2;"),
          card(results[3]),
          done,
        ];
    const next = steps[results.length];
    return next ? { calls: [next] } : { text: "Waiting for the user." };
  };
};
