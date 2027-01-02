/**
 * The first version of a game (docs/game-path.md, "The first version"). The
 * app starts one helper itself, with the person's saved answers and this
 * page, and spends no GM turn on it. The page asks before it builds:
 * raced against a plain model, building from the answers alone won one vote of
 * three, and asking eight questions first won six of six. Pictures to pick
 * from lost all six votes to typed answers until each question also got a box
 * for the person's own words (scripts/bench/race/README.md). Change it only
 * with a new race.
 */

import type { GameGenre } from "@shared/game/answers";
import * as m from "@shared/i18n/messages.generated";
import type { WorkShapeAsk } from "@shared/routingPolicy";
import { TASK_TITLE_MAX } from "@shared/taskTitle";
import type { SpawnIntent } from "../orchestrator/intentBrief";
import type { TaskRecord } from "../storage/taskRecords";
import { genreCard } from "./genreCards";

// i18n-exempt: served to a helper model, not shown to a person
export const FIRST_VERSION_PAGE = `ASK ONCE, THEN BUILD
The person cannot be expected to know what you need, and what you guess wrong here is what they will be let down by.
1. Read their answers. Then, before you build or plan anything, show one card with 8 short questions about this very game and end your turn.
   What to ask: name for yourself the kind of game this is, or the kinds it mixes, and what makes people love or drop that kind. Ask what the person would notice while playing: what the player does with their hands and what then happens, what makes it hard or gentle, what happens when it goes wrong, what they would want to do again or beat, what is kept for tomorrow, how it looks and sounds, where they will play it, and what would annoy them. Where one of these does not fit this kind of game, or their answers already say it, ask instead what decides this kind: how the car holds the road, what a choice changes later in the story, what a lost run leaves behind. At least two questions are about things a person new to this has not thought of and would be sorry to find out late. Nothing about code.
   Show, don't tell: people pick by looking. Each question has 2 or 3 options that would play or look clearly different, each a small picture of that moment in this game, with up to 12 words under it that say what the picture shows. Under them is a box for the person's own words, because a pick alone tells you little: word that box's label to ask for the one detail you would most like to know. The last question is words only: what would annoy them, and what these pictures got wrong or left out.
   The card: write this short list to questions.json in your card body folder, and the app draws up the form around it. Then run \`heygm-card-axi emit --id first-questions --title "Eight questions about your game" --body-file questions.json --asking --actions '[{"id":"build","label":"Build it","default":true},{"id":"suggestions","label":"Use your suggestions"}]'\`, the title and labels in the person's language.
   \`{"things":{"hero":"<circle cx='20' cy='20' r='18' fill='#fc3'/>"},"questions":[{"ask":"The question","options":[{"says":"What it means for them","draw":["#7ab","#352 60","hero 20 50 30"]},{"says":"The other one","draw":["#124","#352 60","hero 100 20 50"]}],"best":<the number of your suggestion>,"more":"More about this, or something else"}],"last":{"ask":"The question","suggestion":"Suggestion: yours"}}\`
   \`things\` are the 4 to 8 things and places this game is made of, each drawn once as SVG in a box of 40 by 40, so every picture shows the same game. A picture is 160 by 90, drawn in order: a color fills it, a color with a number fills from that height down, a thing stands at its x, y and size, and SVG of your own draws what is special to this one picture. Fill each picture edge to edge, use the game's own colors, and let the difference between options be the biggest thing in it. No words inside pictures, and nothing that matters in the top left corner, where the app draws the button. \`best\` is what an unanswered question takes. \`last\` is the question in words only.
2. Build what they say. Every answer shows up in the game as they meant it, and a picture they picked is what they expect to see. Their own words win over a picture. Where they had no wish, choose what fits the rest.
3. Write the game in one go, in as few files as the engine they chose allows. With no engine, that is index.html and at most one more file for its words, and it opens by double-clicking.
4. Write one script that plays it from the first screen to the end. Go through their answers one by one and see each in the running game: a check for each, and four photos. An HTML page plays it with \`heygm-browser-axi play index.html --script <file.js>\`, and a Godot 4 game with \`play project.godot --script <file.gd>\`, one command that takes seconds; its --help says what the script can do. Look at one sheet, at most 900 pixels wide, with four small pictures. Fix with small edits, run once more, and finish. A later small fix or one missing picture gets a play of that part alone, never the whole again. No README, and one picture on the card.
5. Commit game/vision.md with the game: a line for each question, with the picture they picked and what they typed, in their own words, the typed words winning where the two disagree, and "(suggested)" after one they took from you. Nothing else. Later helpers never see this talk and keep to that page.`;

/** Whether a task is the one that makes a game's first version. */
export function isFirstVersion(task: Pick<TaskRecord, "intent">): boolean {
  const [opening = ""] = FIRST_VERSION_PAGE.split("\n", 1);
  return task.intent?.constraints?.some(({ text }) => text?.startsWith(opening)) ?? false;
}

/** A game's name may be longer than a task's title has room for. */
function titleOf(name: string): string {
  const title = m.gameFirstVersionTask({ name });
  const over = title.length - TASK_TITLE_MAX;
  return over > 0 ? m.gameFirstVersionTask({ name: `${name.slice(0, -over - 1).trim()}…` }) : title;
}

/** What the app commissions when the person asks for the first version. */
export function firstVersionTask(game: { name: string; folder: string; genre?: GameGenre }): {
  title: string;
  intent: SpawnIntent;
  shape: WorkShapeAsk;
} {
  return {
    title: titleOf(game.name),
    intent: {
      // i18n-exempt: served to a helper model, not shown to a person
      goal: "The person can play the first version of their game and wants to play it again.",
      // i18n-exempt: served to a helper model, not shown to a person
      userWords: "Build the first version of my game.",
      constraints: [
        // i18n-exempt: served to a helper model, not shown to a person
        {
          kind: "free",
          text: `${FIRST_VERSION_PAGE}\nTheir answers are in ${game.folder}.${genreCard(game.genre)}`,
        },
      ],
    },
    shape: {
      area: "code",
      // i18n-exempt: served to a helper model, not shown to a person
      skipped_plan_because:
        "The person's saved answers and their replies to the questions are the plan.",
    },
  };
}
