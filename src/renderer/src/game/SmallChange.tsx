import type { PathAnswers } from "@shared/game/answers";
import * as m from "@shared/i18n/messages.generated";
import { useId } from "react";
import { useTyped } from "../app/typedWords";
import { Button } from "../design";
import { attachFiles, makeSmallChange, useGamePath } from "./gamePathStore";
import { fits, TextBox, useTalking } from "./TextBox";

const SMALL_CHANGE_MAX = 4_000;

/**
 * A small change in the person's own words, made at once with no GM turn
 * (docs/game-path.md). It sits inside a question's own form, so it is a group
 * and not a second form; `answers` is what that question holds unsaved.
 */
export function SmallChange({ answers }: { answers?: PathAnswers }) {
  const busy = useGamePath((s) => s.busy);
  const repoId = useGamePath((s) => s.game?.repoId ?? "");
  const [words, setWords] = useTyped(`small-change:${repoId}`);
  const field = useId();
  const talking = useTalking();
  const asked = fits(words, SMALL_CHANGE_MAX) && !talking ? words.trim() : "";
  const make = () => {
    if (asked) void makeSmallChange(asked, answers).then((started) => started && setWords(""));
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would draw its own box in this row.
    <div role="group" aria-label={m.gameSmallLabel()} className="gm-game-form">
      <label htmlFor={field}>{m.gameSmallLabel()}</label>
      <TextBox
        id={field}
        marker="small-change"
        value={words}
        max={SMALL_CHANGE_MAX}
        hint={m.gameSmallExample()}
        describedBy={`${field}-hint`}
        onChange={setWords}
        // Enter here makes the change, never the question's Continue.
        onEnter={make}
        onAttach={(paths) =>
          void attachFiles(paths).then((names) =>
            setWords((now) => [now.trim(), ...names.map((name) => `game/art/${name}`)].join(" ")),
          )
        }
      />
      <Button
        type="button"
        variant="secondary"
        size="lg"
        pending={busy}
        disabled={!asked}
        onClick={make}
      >
        {m.gameSmallMake()}
      </Button>
      <span id={`${field}-hint`} className="gm-game-small">
        {m.gameSmallHint()}
      </span>
    </div>
  );
}
