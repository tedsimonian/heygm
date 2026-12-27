import type { ScriptedCall } from "../../helpers/scriptedCalls";
import type { Scenario } from "../mockProvider";
import { MOCK_GITHUB_STORY, mockStory } from "./changeStory";
import { mergeShellCall, mergeShellTurn } from "./mergeShell";

/**
 * One small game job (docs/game-map.md): a scripted crewmate makes a moth
 * fly higher, first with a change that never reaches the lamp, then with one
 * that does. HeyGM runs the game's own checks on each version: the first
 * never becomes a card. It is a replay of the host's part, not a claim that
 * a live model writes good games.
 */
export const GAME_CHECK_MARKER = "make the moth reach the lamp";
export const GAME_CHECK_TITLE = "feat: the moth reaches the lamp";

/** What the game map calls the check that plays the game. */
export const MOTH_LAMP_CHECK = "Four flaps reach the lamp";

/** What the map calls the check HeyGM's own playtester plays. */
export const MOTH_SCREEN_CHECK = "Space lifts the moth on the screen";

/** A game played with real key input: a space flaps, a dot waits. */
export const MOTH_GAME = {
  "lift.txt": "1\n",
  "game.js": [
    'const lift = Number(require("node:fs").readFileSync("lift.txt", "utf8"));',
    "let height = 0;",
    'process.stdin.on("data", (keys) => {',
    '  for (const key of String(keys)) height = Math.max(0, height + (key === " " ? lift : -1));',
    "});",
    'process.stdin.on("end", () => console.log(height >= 6 ? "lamp reached" : `fell at ${height}`));',
    "",
  ].join("\n"),
  "play.js": [
    'const { spawnSync } = require("node:child_process");',
    'const played = spawnSync(process.execPath, ["game.js"], { input: "    .", encoding: "utf8" });',
    "process.stdout.write(played.stdout);",
    'process.exit(played.stdout.includes("lamp reached") ? 0 : 1);',
    "",
  ].join("\n"),
  // The same moth on a screen, for the playtester (docs/playtest.md).
  "web/index.html": [
    '<canvas id="c" width="640" height="360"></canvas>',
    "<script>",
    'const draw = document.getElementById("c").getContext("2d");',
    "let held = false;",
    "let y = 300;",
    'addEventListener("keydown", (event) => { if (event.code === "Space") held = true; });',
    'addEventListener("keyup", () => { held = false; });',
    "function step() {",
    "  y = held ? Math.max(20, y - 4) : Math.min(300, y + 1);",
    '  draw.fillStyle = "#112233";',
    "  draw.fillRect(0, 0, 640, 360);",
    '  draw.fillStyle = "#00ff00";',
    "  draw.fillRect(300, y, 40, 20);",
    "  requestAnimationFrame(step);",
    "}",
    "requestAnimationFrame(step);",
    "</script>",
    "",
  ].join("\n"),
  "play/flaps.json": `${JSON.stringify(
    {
      name: "Flaps",
      target: "web",
      start: { folder: "web" },
      seed: 1,
      screen: { width: 640, height: 360 },
      steps: [
        { forMs: 300, picture: "start" },
        { key: "Space", forMs: 800, picture: "flapped" },
        { forMs: 3_200 },
      ],
      checks: [
        {
          kind: "moves",
          id: "moth-rises",
          before: "start",
          after: "flapped",
          color: [0, 255, 0],
          direction: "up",
          atLeastPx: 40,
        },
      ],
      limits: { firstPictureMs: 10_000, minFps: 10, frozenMs: 1_500 },
    },
    null,
    2,
  )}\n`,
  ".heygm/game-map.json": `${JSON.stringify(
    {
      version: 1,
      start: "node game.js",
      checks: [
        { id: "opens", kind: "build", what: "The game opens", run: "node --check game.js" },
        { id: "lamp", kind: "play", what: MOTH_LAMP_CHECK, run: "node play.js" },
        { id: "screen", kind: "play", what: MOTH_SCREEN_CHECK, plan: "play/flaps.json" },
      ],
      actions: [{ id: "flap", does: "Press Space to flap", checks: ["lamp", "screen"] }],
    },
    null,
    2,
  )}\n`,
} as const;

const MOTH_STORY = {
  ...MOCK_GITHUB_STORY,
  why: ["The moth was too weak to reach the lamp."],
  whatChanged: ["Each flap lifts the moth twice as high."],
  before: ["Four flaps left the moth below the lamp."],
  after: ["Four flaps reach the lamp."],
  checked: [{ check: "Four flaps", result: "The moth reached the lamp." }],
  verification: ["Played the moth game."],
};

/** What the crewmate was told by each call, for the journey to read. */
export const gameCheckAnswers: string[] = [];

export const gameCheck: Scenario =
  () =>
  ({ body, isFirstmate, wantsStream }) => {
    if (isFirstmate || !wantsStream || !body.includes(GAME_CHECK_MARKER)) return undefined;
    const turn = mergeShellTurn(body, GAME_CHECK_MARKER);
    if (turn.pending) return { text: "" };
    // A slow computer is still playing when the call answers: the crewmate waits for its wake.
    const results = turn.results.filter((answer) => !answer.includes("still checking the game"));
    if (results.length < turn.results.length && !body.includes("HeyGM's check of your game"))
      return { text: "Waiting for the check." };
    gameCheckAnswers.splice(0, gameCheckAnswers.length, ...results);
    const lift = (value: number) =>
      mergeShellCall(
        body,
        `printf '${value}\\n' > lift.txt && git commit -q -am '${GAME_CHECK_TITLE}' && git rev-parse HEAD~1 main HEAD`,
      );
    const card = (reading: string | undefined): ScriptedCall => ({
      name: "show_merge_card",
      args: { id: "merge-moth", story: mockStory(GAME_CHECK_TITLE, reading, MOTH_STORY) },
    });
    const steps: ScriptedCall[] = [
      lift(1.5),
      card(results[0]),
      lift(2),
      card(results[2]),
      { name: "report", args: { text: "The moth reaches the lamp." } },
    ];
    const next = steps[results.length];
    return next ? { calls: [next] } : { text: "Waiting for the captain." };
  };
