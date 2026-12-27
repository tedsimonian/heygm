import type { PathAnswers } from "@shared/game/answers";
import * as m from "@shared/i18n/messages.generated";
import { useId, useState } from "react";
import { Button } from "../design";
import { makeSmallChange, useGamePath } from "./gamePathStore";

/**
 * A small change in the person's own words, made at once with no GM turn
 * (docs/game-path.md). It sits inside a question's own form, so it is a group
 * and not a second form; `answers` is what that question holds unsaved.
 */
export function SmallChange({ answers }: { answers?: PathAnswers }) {
  const busy = useGamePath((s) => s.busy);
  const [words, setWords] = useState("");
  const field = useId();
  const asked = words.trim();
  const make = () => {
    if (asked) void makeSmallChange(asked, answers);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would draw its own box in this row.
    <div role="group" aria-label={m.gameSmallLabel()} className="fm-game-form">
      <label htmlFor={field}>{m.gameSmallLabel()}</label>
      <input
        id={field}
        className="fm-game-text"
        data-game-small-change=""
        value={words}
        maxLength={4_000}
        placeholder={m.gameSmallExample()}
        aria-describedby={`${field}-hint`}
        onChange={(event) => setWords(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
          // Enter here makes the change, never the question's Continue.
          event.preventDefault();
          make();
        }}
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
      <span id={`${field}-hint`} className="fm-game-small">
        {m.gameSmallHint()}
      </span>
    </div>
  );
}
