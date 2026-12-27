/**
 * The first version of a game (docs/game-path.md, "The first version"). The
 * app starts one crewmate itself, with the person's saved answers and this
 * page, and spends no first mate turn on it. The page asks before it builds:
 * raced against a plain model, building from the answers alone won one vote of
 * three, and asking eight questions first won six of six
 * (scripts/bench/race/README.md). Change it only with a new race.
 */

import type { GameGenre } from "@shared/game/answers";
import * as m from "@shared/i18n/messages.generated";
import type { WorkShapeAsk } from "@shared/routingPolicy";
import { TASK_TITLE_MAX } from "@shared/taskTitle";
import type { SpawnIntent } from "../orchestrator/intentBrief";
import { genreCard } from "./genreCards";

// i18n-exempt: served to a crewmate model, not shown to a person
export const FIRST_VERSION_PAGE = `ASK ONCE, THEN BUILD
The person cannot be expected to know what you need, and what you guess wrong here is what they will be let down by.
1. Read their answers. Then, before you build or plan anything, show one card with 8 short questions about this very game and end your turn. Ask what they would notice while playing: what the player does with their hands and what then happens, what makes it hard or gentle, what happens when it goes wrong, what they would want to do again or beat, what is kept for tomorrow, how it looks and sounds, where they will play it, and what would annoy them. Make each one concrete to this idea, answerable in a few words, with your own suggestion beside it. Nothing about code, and nothing their answers already say.
   The card: write its body to a file in your card body folder, then run \`heygm-card-axi emit --id first-questions --title "Eight questions about your game" --body-file <file> --asking --actions '[{"id":"build","label":"Build it","default":true},{"id":"suggestions","label":"Use your suggestions"}]'\`, the title and labels in the person's language. The body is one form, each question as \`<p><label>The question<br>Suggestion: yours<br><textarea name="q1"></textarea></label></p>\`. An empty answer takes your suggestion.
2. Build what they say. Every answer shows up in the game as they meant it. Where they had no wish, choose what fits the rest.
3. Write the game in one go, in as few files as the engine they chose allows. With no engine, that is index.html and at most one more file for its words, and it opens by double-clicking.
4. Write one script that plays it from the first screen to the end. Go through their answers one by one and see each in the running game. Look at one sheet, at most 900 pixels wide, with four small pictures. Fix with small edits, run once more, and finish. No README, and one picture on the card.
5. Commit game/vision.md with the game: a line for each question, with their answer in their own words, and "(suggested)" after one they took from you. Nothing else. Later helpers never see this talk and keep to that page.`;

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
      // i18n-exempt: served to a crewmate model, not shown to a person
      goal: "The person can play the first version of their game and wants to play it again.",
      // i18n-exempt: served to a crewmate model, not shown to a person
      userWords: "Build the first version of my game.",
      constraints: [
        // i18n-exempt: served to a crewmate model, not shown to a person
        {
          kind: "free",
          text: `${FIRST_VERSION_PAGE}\nTheir answers are in ${game.folder}.${genreCard(game.genre)}`,
        },
      ],
    },
    shape: {
      // i18n-exempt: served to a crewmate model, not shown to a person
      skipped_plan_because:
        "The person's saved answers and their replies to the questions are the plan.",
    },
  };
}
