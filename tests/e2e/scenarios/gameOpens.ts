import type { ScriptedCall } from "../../helpers/scriptedCalls";
import type { Scenario, ScenarioAnswer } from "../mockProvider";
import { MOCK_GITHUB_STORY, mockStory } from "./changeStory";
import { mergeShellCall, mergeShellTurn } from "./mergeShell";

/**
 * Jobs on games with no map (docs/game-map.md, "A game with no map"). One is
 * a web game: its first version logs an error, its second runs. The other is
 * made with an engine, so HeyGM cannot open it. Both helpers are told once to
 * add a map, and offer the same version again.
 */
export const GAME_OPENS_MARKER = "light the moth's lamp";
export const GAME_OPENS_TITLE = "feat: the lamp shines";
export const ENGINE_GAME_MARKER = "light the beacon";
export const ENGINE_GAME_TITLE = "feat: the beacon shines";

const page = (lamp: string) =>
  [
    '<!doctype html><meta charset="utf-8"><title>Moth</title>',
    "<style>body{margin:0;background:#112233}canvas{display:block}</style>",
    '<canvas id="c" width="640" height="360"></canvas>',
    '<script src="lamp.js"></script>',
    "<script>",
    'const draw = document.getElementById("c").getContext("2d");',
    "function step(at) {",
    '  draw.fillStyle = "#112233"; draw.fillRect(0, 0, 640, 360);',
    '  draw.fillStyle = "#ffc83d"; draw.fillRect(300, 40, 40, 40);',
    '  draw.fillStyle = "#fff6e6"; draw.fillRect(300 + 120 * Math.sin(at / 400), 200, 24, 16);',
    "  requestAnimationFrame(step);",
    "}",
    "requestAnimationFrame(step);",
    `</script>${lamp}`,
    "",
  ].join("\n");

export const WEB_GAME = {
  "index.html": page(""),
  "lamp.js": "globalThis.lamp = false;\n",
} as const;
export const ENGINE_GAME = {
  "project.godot": '[application]\nconfig/name="Lamp"\n',
  "lamp.gd": "var lit = false\n",
} as const;

const STORY = {
  ...MOCK_GITHUB_STORY,
  why: ["The moth could not find the lamp in the dark."],
  whatChanged: ["The lamp shines from the start."],
  before: ["The lamp stayed dark."],
  after: ["The lamp shines."],
  checked: [{ check: "The lamp", result: "It shines." }],
  verification: ["Opened the game."],
};

/** What each helper was told by its calls, for the journey to read. */
export const gameOpensAnswers: Record<"web" | "engine", string[]> = { web: [], engine: [] };

const change = (body: string, file: string, text: string, title: string) =>
  mergeShellCall(
    body,
    `printf '%s\\n' '${text}' > ${file} && git commit -q -am '${title}' && git rev-parse HEAD~1 main HEAD`,
  );
const card = (title: string, reading: string | undefined): ScriptedCall => ({
  name: "show_merge_card",
  args: { id: "merge-lamp", story: mockStory(title, reading, STORY) },
});

/** The GM starts one helper for each ask; a task of a game names its area. */
function startJob(body: string): ScenarioAnswer | undefined {
  for (const [marker, title, repo_id] of [
    [GAME_OPENS_MARKER, "Shine the first light", "repo-lamp"],
    [ENGINE_GAME_MARKER, "Shine the second light", "repo-engine"],
  ] as const)
    if (body.includes(marker) && !body.includes(title))
      return {
        calls: [
          {
            name: "spawn_crewmate",
            args: {
              title,
              goal: "The lamp shines.",
              user_words: marker,
              repo_id,
              area: "code",
              leave_merging_to_project: true,
              shape: { rigor_ask: "quick" },
            },
          },
        ],
      };
  return undefined;
}

export const gameOpens: Scenario =
  () =>
  ({ body, isFirstmate, wantsStream }) => {
    if (!wantsStream) return undefined;
    if (isFirstmate) return startJob(body);
    const kind = body.includes(GAME_OPENS_MARKER)
      ? "web"
      : body.includes(ENGINE_GAME_MARKER)
        ? "engine"
        : undefined;
    if (!kind) return undefined;
    const turn = mergeShellTurn(body, kind === "web" ? GAME_OPENS_MARKER : ENGINE_GAME_MARKER);
    if (turn.pending) return { text: "" };
    // A slow computer is still watching when the call answers: the helper waits for its wake.
    const results = turn.results.filter((answer) => !answer.includes("still checking the game"));
    if (results.length < turn.results.length && !body.includes("HeyGM's check of your game"))
      return { text: "Waiting for the check." };
    gameOpensAnswers[kind] = results;
    const done: ScriptedCall = { name: "report", args: { text: "The lamp shines." } };
    const steps: ScriptedCall[] =
      kind === "web"
        ? [
            change(body, "lamp.js", "lampPost.shine();", GAME_OPENS_TITLE),
            card(GAME_OPENS_TITLE, results[0]),
            change(body, "lamp.js", "globalThis.lamp = true;", GAME_OPENS_TITLE),
            card(GAME_OPENS_TITLE, results[2]),
            done,
          ]
        : [
            change(body, "lamp.gd", "var lit = true", ENGINE_GAME_TITLE),
            card(ENGINE_GAME_TITLE, results[0]),
            card(ENGINE_GAME_TITLE, results[0]),
            done,
          ];
    const next = steps[results.length];
    return next ? { calls: [next] } : { text: "Waiting for the user." };
  };
