import type { ScriptedCall } from "../../helpers/scriptedCalls";
import type { Scenario, ScenarioAnswer } from "../mockProvider";
import { MOCK_GITHUB_STORY, mockStory } from "./changeStory";
import { mergeShellCall, mergeShellTurn } from "./mergeShell";

/**
 * A game's plan of three parts, built with Keep building on
 * (docs/game-path.md, "Keep building"). The planner puts the plan up, the GM
 * files it when it is approved, and each part's helper commits one file. The
 * judge, a stand-in like them, finds nothing in the first part and the same
 * broken line in both versions of the second.
 */
export const KEEP_MARKER = "plan the way to the lamp";
export const KEEP_PLAN = "The way to the lamp, in three parts";
export const START_BUILDING = "Start building";
export const KEEP_SHOWS = "Falling into the river starts the whole level again.";
export const KEEP_PARTS = [
  {
    id: "jump",
    title: "The first jump",
    goal: "The moth can jump from leaf to leaf.",
    file: "globalThis.jump = 1;",
    change: "feat: the moth can jump",
  },
  {
    id: "river",
    title: "Cross the river",
    goal: "The moth crosses a river on moving leaves.",
    file: "globalThis.river = 1;",
    change: "feat: a river to cross",
  },
  {
    id: "home",
    title: "The way home",
    goal: "The lamp shows the way home.",
    file: "globalThis.home = 1;",
    change: "feat: the way home",
  },
] as const;
type KeepPart = (typeof KEEP_PARTS)[number];

const story = (part: KeepPart) => ({
  ...MOCK_GITHUB_STORY,
  why: [part.goal],
  whatChanged: [part.goal],
  before: ["The moth only flew."],
  after: [part.goal],
  checked: [{ check: "Played it", result: "It works." }],
  verification: ["Opened the game."],
});

export const keepBuilding: Scenario =
  () =>
  ({ body, isFirstmate, wantsStream, latestUserTail, hasToolResults }) => {
    if (body.includes("You are the second reader of a game")) {
      const breaks = body.includes("globalThis.river");
      return {
        text: JSON.stringify({
          lines: [
            { line: 1, verdict: "holds", shows: "Nothing new to press." },
            ...(breaks ? [{ line: 2, verdict: "breaks", shows: KEEP_SHOWS }] : []),
          ],
        }),
      };
    }
    if (!wantsStream) return undefined;
    if (isFirstmate) return hasToolResults ? { text: "On it." } : gmMove(body, latestUserTail);
    const part = KEEP_PARTS.find(({ goal }) => mergeShellTurn(body, goal).user !== "");
    if (part) return partMove(body, part);
    if (!latestUserTail.includes(KEEP_MARKER)) return undefined;
    if (hasToolResults) return { text: "The plan is up." };
    return {
      calls: [
        {
          name: "emit_card",
          args: {
            id: "way-to-the-lamp",
            title: KEEP_PLAN,
            body: "<p>Three small parts, each one a bit more of the night. You can play the game after every one.</p>",
            actions: [
              { id: "build", label: START_BUILDING, default: true },
              { id: "change", label: "Change the plan" },
            ],
            parts: KEEP_PARTS.map(({ id, title, goal }, at) => ({
              id,
              title,
              goal,
              kind: "implement",
              area: "code",
              needs: at === 0 ? [] : [{ on: KEEP_PARTS[at - 1]?.id }],
            })),
          },
        },
        { name: "report", args: { text: "The plan is ready." } },
      ],
    };
  };

function gmMove(body: string, tail: string): ScenarioAnswer | undefined {
  if (tail.includes(START_BUILDING) && !tail.includes("Filed ")) {
    const task = /\btask (t-[\w-]+|[0-9a-f-]{36})/.exec(tail)?.[1] ?? /\bLAMP?-\d+/.exec(tail)?.[0];
    if (task) return { calls: [{ name: "update_task", args: { task, start_plan: {} } }] };
  }
  if (tail.includes(KEEP_MARKER) && !body.includes("The plan is ready."))
    return {
      calls: [
        {
          name: "spawn_crewmate",
          args: {
            title: "Plan the way to the lamp",
            goal: "A plan of small parts the person can play.",
            user_words: KEEP_MARKER,
            repo_id: "repo-lamp",
            area: "design",
            constraints: [{ kind: "read-only" }],
            shape: { kind: "plan" },
          },
        },
      ],
    };
  return undefined;
}

function partMove(body: string, part: KeepPart): ScenarioAnswer {
  const turn = mergeShellTurn(body, part.goal);
  if (turn.pending) return { text: "" };
  // A slow computer still checks or reads when the call answers: the helper waits for its wake.
  const waits = turn.results.filter((answer) => /is still (checking|reading)/.test(answer));
  const results = turn.results.filter((answer) => !waits.includes(answer));
  const wakes = body.match(/(HeyGM's check|The judge's read) of your game/g)?.length ?? 0;
  if (wakes < waits.length) return { text: "Waiting." };
  const change = (text: string) =>
    mergeShellCall(
      body,
      `printf '%s\\n' '${text}' > ${part.id}.js && git add ${part.id}.js && git commit -q -m '${part.change}' && git rev-parse HEAD~1 main HEAD`,
    );
  const card = (reading: string | undefined): ScriptedCall => ({
    name: "show_merge_card",
    args: { id: `merge-${part.id}`, story: mockStory(part.change, reading, story(part)) },
  });
  const done: ScriptedCall = { name: "report", args: { text: "It is ready." } };
  // The first answer to each card says once that the game has no map.
  const steps =
    part.id === "river"
      ? [
          change(part.file),
          card(results[0]),
          card(results[0]),
          change("globalThis.river = 2;"),
          card(results[3]),
          done,
        ]
      : [change(part.file), card(results[0]), card(results[0]), done];
  const next = steps[results.length];
  return next ? { calls: [next] } : { text: "Waiting for the user." };
}
