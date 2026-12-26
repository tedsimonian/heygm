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
  ".heygm/game-map.json": `${JSON.stringify(
    {
      version: 1,
      start: "node game.js",
      checks: [
        { id: "opens", kind: "build", what: "The game opens", run: "node --check game.js" },
        { id: "lamp", kind: "play", what: MOTH_LAMP_CHECK, run: "node play.js" },
      ],
      actions: [{ id: "flap", does: "Press Space to flap", checks: ["lamp"] }],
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
    const { results, pending } = mergeShellTurn(body, GAME_CHECK_MARKER);
    if (pending) return { text: "" };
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
