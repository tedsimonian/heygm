import { GAME_PITCH_MAX, type GameGenre } from "@shared/game/answers";
import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { isView } from "../devices/viewWords";
import { IDEAS } from "./gameWords";
import { pickFile, TextBox } from "./TextBox";

export type Idea = { text: string; genre?: GameGenre };

/** The person's idea in their own words, with small ideas to start from when they have none. */
export function IdeaBox({
  id,
  idea,
  showIdeas = false,
  autoFocus,
  onIdea,
  onAttach,
}: {
  id: string;
  idea: string;
  showIdeas?: boolean;
  autoFocus?: boolean;
  onIdea: (idea: Idea) => void;
  onAttach: (paths: string[]) => void;
}) {
  // A file's path is on this computer, so a window onto another one offers none.
  const remote = useShellStore((s) => isView(s.thisMac));
  const ideas = IDEAS.map((one) => one.words());
  // An idea to start from never takes away the person's own words: it goes below them.
  // The next one picked takes the place of the last.
  const start = (one: (typeof IDEAS)[number]) => {
    const last = ideas.find((words) => idea === words || idea.endsWith(`\n${words}`));
    const own = (last ? idea.slice(0, -last.length) : idea).trimEnd();
    onIdea(own ? { text: `${own}\n${one.words()}` } : { text: one.words(), genre: one.genre });
  };
  const [from, setFrom] = useState(showIdeas ? 0 : null);
  const shown = from === null ? [] : [0, 1, 2].map((n) => IDEAS[(from + n) % IDEAS.length]);
  return (
    <>
      <TextBox
        id={id}
        marker="pitch"
        rows={4}
        max={GAME_PITCH_MAX}
        hint={m.gamePitchHint()}
        value={idea}
        autoFocus={autoFocus ?? false}
        onChange={(text) => onIdea({ text })}
        onAttach={onAttach}
        plus={false}
      />
      {from !== null && (
        <div className="fm-game-options" data-columns="3">
          {shown.map(
            (one) =>
              one && (
                <button
                  key={one.genre + one.words()}
                  type="button"
                  className="fm-game-option"
                  data-game-idea={one.genre}
                  aria-pressed={idea === one.words() || idea.endsWith(`\n${one.words()}`)}
                  onClick={() => start(one)}
                >
                  {one.words()}
                </button>
              ),
          )}
        </div>
      )}
      <div className="fm-game-actions">
        {!remote && (
          <Button
            type="button"
            variant="secondary"
            data-game-attach=""
            onClick={() => pickFile(onAttach)}
          >
            {m.gameAttach()}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          data-game-ideas=""
          onClick={() => setFrom(from === null ? 0 : (from + 3) % IDEAS.length)}
        >
          {from === null ? m.gameWayHelp() : m.gameIdeasMore()}
        </Button>
      </div>
    </>
  );
}
