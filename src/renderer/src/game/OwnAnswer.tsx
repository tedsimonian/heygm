import * as m from "@shared/i18n/messages.generated";
import { useId, useState } from "react";
import { Button } from "../design";
import type { AddedFile } from "./addedFiles";
import { TextBox } from "./TextBox";

/**
 * Under every list of choices (docs/game-path.md, "Your own answer"): say it
 * in your own words, or ask for other choices. The words are the answer to
 * this one question. It knows nothing of where it stands.
 */
export function OwnAnswer({
  value,
  max,
  onChange,
  onNewOptions,
  onAttach,
  busy = false,
}: {
  value: string;
  max: number;
  onChange: (words: string) => void;
  /** Asks for other choices; without it that button is not there. */
  onNewOptions?: (() => void) | undefined;
  onAttach?: (files: AddedFile[]) => void;
  /** The new choices are on their way. */
  busy?: boolean;
}) {
  const id = useId();
  const [asked, setAsked] = useState(false);
  // A pick from the list empties the box; what was typed waits behind the button.
  const [typed, setTyped] = useState(value);
  const open = value !== "" || (asked && typed === "");
  const type = (words: string) => {
    setTyped(words);
    onChange(words);
  };
  return (
    <div className="fm-own-answer" data-own-answer="">
      {open && (
        <>
          <label htmlFor={id} className="fm-game-label">
            {m.gameOwnLabel()}
          </label>
          <TextBox
            id={id}
            marker="own"
            rows={2}
            max={max}
            hint={m.gameOwnHint()}
            value={value}
            autoFocus={asked}
            onChange={type}
            {...(onAttach ? { onAttach } : {})}
          />
        </>
      )}
      <div className="fm-game-row">
        {!open && (
          <Button
            type="button"
            variant="secondary"
            data-own-describe=""
            onClick={() => {
              setAsked(true);
              if (typed) onChange(typed);
            }}
          >
            {m.gameOwnDescribe()}
          </Button>
        )}
        {onNewOptions && (
          <Button
            type="button"
            variant="secondary"
            pending={busy}
            data-own-new=""
            onClick={onNewOptions}
          >
            {m.gameOwnNew()}
          </Button>
        )}
      </div>
    </div>
  );
}
