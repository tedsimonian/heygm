import { ROUND_DATA_FENCE } from "../../../src/core/game/smallChange";
import type { ScriptedCall } from "../../helpers/scriptedCalls";
import type { Scenario, ScenarioAnswer } from "../mockProvider";
import { MOCK_GITHUB_STORY, mockStory } from "./changeStory";
import { JUDGE_LINE, JUDGE_SHOWS } from "./gameJudge";
import { mergeShellCall, mergeShellTurn } from "./mergeShell";

/**
 * Three rounds of a game with a vision page (docs/game-path.md, "How a round
 * went"). The judge, a stand-in like the helpers, sends the first round's
 * work back once. The person sends the second round's back in their own
 * words. The third round's goes straight in. Between them a helper adds the
 * check the person said yes to.
 */
export const ROUND_WORDS = "Too loud, I cannot hear the moth.";
/** What the helper changed after them. */
export const ROUND_CHANGED = "The wind is softer.";
type RoundJob = {
  marker: string;
  name: string;
  title: string;
  /** The game's file after each version; the last one goes in. */
  versions: string[];
  /** The person's words that ask for the next version. */
  again?: string;
};
export const ROUND_JOBS = [
  {
    marker: "make falling scarier",
    name: "Harder falls",
    title: "feat: a fall hurts more",
    versions: ["globalThis.fall = 1;", "globalThis.fall = 2;"],
  },
  {
    marker: "make the wind louder",
    name: "Turn up the wind",
    title: "feat: the wind is louder",
    versions: ["globalThis.wind = 9;", "globalThis.wind = 2;"],
    again: ROUND_WORDS,
  },
  {
    marker: "make the moon bigger",
    name: "A bigger moon",
    title: "feat: the moon is bigger",
    versions: ["globalThis.moon = 2;"],
  },
] as const satisfies readonly RoundJob[];
export const ROUND_CHECK_TITLE = "test: falling never sends you far back";
const MAP = JSON.stringify({
  version: 1,
  checks: [
    { id: "falls", kind: "rules", what: "A fall is short", run: "exit 0", mustFail: "exit 1" },
  ],
});

const story = (what: string) => ({
  ...MOCK_GITHUB_STORY,
  why: [what],
  whatChanged: [what],
  before: ["It was not so."],
  after: [what],
  checked: [{ check: "Played it", result: "It works." }],
  verification: ["Opened the game."],
});

export const gameRounds: Scenario =
  () =>
  ({ body, isFirstmate, wantsStream }) => {
    if (body.includes("You are the second reader of a game"))
      return {
        text: JSON.stringify({
          lines: body.includes("globalThis.fall = 1;")
            ? [{ line: 2, verdict: "breaks", shows: JUDGE_SHOWS }]
            : [],
        }),
      };
    if (!wantsStream) return undefined;
    if (isFirstmate) return startJob(body);
    if (body.includes(ROUND_DATA_FENCE))
      return helperMove(body, ROUND_DATA_FENCE, {
        title: ROUND_CHECK_TITLE,
        files: [["fall-check.txt", "checked"]],
        map: true,
      });
    const job: RoundJob | undefined = ROUND_JOBS.find(({ marker }) => body.includes(marker));
    if (!job) return undefined;
    const again = job.again !== undefined && mergeShellTurn(body, job.again).user !== "";
    const [first, ...later] = job.versions;
    const texts = job.again ? (again ? later : [first ?? ""]) : job.versions;
    return helperMove(body, again && job.again ? job.again : job.marker, {
      title: job.title,
      files: texts.map((text) => ["lamp.js", text]),
    });
  };

function startJob(body: string): ScenarioAnswer | undefined {
  const job = ROUND_JOBS.findLast(({ marker }) => body.includes(marker));
  if (!job || body.includes(job.name)) return undefined;
  return {
    calls: [
      {
        name: "spawn_crewmate",
        args: {
          title: job.name,
          goal: "The player feels it.",
          user_words: job.marker,
          repo_id: "repo-lamp",
          area: "code",
          leave_merging_to_project: true,
          shape: { rigor_ask: "quick" },
        },
      },
    ],
  };
}

/** Commits each version, offers it, and offers it again where the app only had something to say. */
function helperMove(
  body: string,
  marker: string,
  {
    title,
    files,
    map = false,
  }: { title: string; files: (readonly [file: string, text: string])[]; map?: boolean },
): ScenarioAnswer {
  const turn = mergeShellTurn(body, marker);
  if (turn.pending) return { text: "" };
  // A slow computer still checks or reads when the call answers: the helper waits for its wake.
  const waits = turn.results.filter((answer) => /is still (checking|reading)/.test(answer));
  const results = turn.results.filter((answer) => !waits.includes(answer));
  const wakes = body.match(/(HeyGM's check|The judge's read) of your game/g)?.length ?? 0;
  if (wakes < waits.length) return { text: "Waiting." };
  const commits = results.filter((answer) => /[0-9a-f]{40}/.test(answer));
  const change = ([file, text]: readonly [string, string]) =>
    mergeShellCall(
      body,
      `printf '%s\\n' '${text}' > ${file} && ${map ? `mkdir -p .heygm && printf '%s\\n' '${MAP}' > .heygm/game-map.json && ` : ""}git add -A && git commit -q -m '${title}' && git rev-parse HEAD~1 main HEAD`,
    );
  const last = results.at(-1) ?? "";
  if (last.includes("Showed the merge card"))
    return { calls: [{ name: "report", args: { text: "It is ready." } }] };
  const next = files[commits.length];
  const sentBack = last.includes(`Breaks: "${JUDGE_LINE}"`);
  if (next && (commits.length === 0 || sentBack)) return { calls: [change(next)] };
  if (results.filter((answer) => answer.includes("Showed the merge card")).length > 0)
    return { text: "Waiting for the user." };
  const card: ScriptedCall = {
    name: "show_merge_card",
    args: {
      ...(marker === ROUND_WORDS
        ? { reply: "It is softer now.", answers_message: 1, since_seen: ROUND_CHANGED }
        : {}),
      id: "merge-lamp",
      story: mockStory(title, commits.at(-1), story("The player feels it.")),
    },
  };
  return { calls: [card] };
}
