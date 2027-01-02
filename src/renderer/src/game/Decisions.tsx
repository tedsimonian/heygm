import { GAME_NOTEBOOK_LIMITS, type GameFact } from "@shared/game/notebook";
import * as m from "@shared/i18n/messages.generated";
import { useId, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { keepTyped, useTyped } from "../app/typedWords";
import { Button } from "../design";
import { HoldButton } from "../design/core/HoldButton";
import type { HeadingRef } from "./GamePath";
import { decide, useGamePath } from "./gamePathStore";
import { fits, TextBox, useTalking } from "./TextBox";

/**
 * Everything decided about the open game (docs/game-notebook.md, "The
 * person's page"): each decision, who made it and why. The person rewords or
 * removes any of them, and those at work on that part are told.
 */
export function Decisions({ heading }: { heading: HeadingRef }) {
  const notebook = useGamePath((s) => s.notebook);
  const game = useGamePath((s) => s.game?.repoId ?? "");
  const [open, setOpen] = useState<string | null>(null);
  const shown = notebook?.filter(({ page }) => !page || page.facts.length > 0);
  const close = (left?: HTMLElement | null) => {
    flushSync(() => setOpen(null));
    // The keyboard goes back to the decision, or to the top once it is gone.
    (left?.isConnected ? left.querySelector("button") : heading.current)?.focus();
  };
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="gm-game-title">
        {m.gameDecisionsTitle()}
      </h1>
      <p className="gm-game-why">{m.gameDecisionsWhy()}</p>
      {shown?.length === 0 && <p className="gm-game-small">{m.gameDecisionsEmpty()}</p>}
      {shown?.map(({ area, page }) => (
        <section key={area} className="gm-game-memory" data-game-area={area}>
          <h2 className="gm-game-subtitle gm-game-area">
            <bdi>{area.replaceAll("-", " ")}</bdi>
          </h2>
          {page ? (
            <ul className="gm-game-decisions">
              {page.facts.map((fact) => {
                const key = `${area}/${fact.id}`;
                return (
                  <Decision
                    key={key}
                    fact={fact}
                    box={`decision:${game}/${key}`}
                    open={open === key}
                    onOpen={() => setOpen(key)}
                    onClose={close}
                    onSave={(words) =>
                      decide({ area, revision: page.revision, id: fact.id, ...words })
                    }
                  />
                );
              })}
            </ul>
          ) : (
            <p className="gm-game-small">{m.gameDecisionsUnreadable()}</p>
          )}
        </section>
      ))}
    </>
  );
}

function Decision({
  fact,
  box,
  open,
  onOpen,
  onClose,
  onSave,
}: {
  fact: GameFact;
  /** Where its new words wait until they are saved or cancelled. */
  box: string;
  open: boolean;
  onOpen: () => void;
  onClose: (left?: HTMLElement | null) => void;
  onSave: (words: { says?: string; why?: string }) => Promise<boolean>;
}) {
  const row = useRef<HTMLLIElement>(null);
  const busy = useGamePath((s) => s.busy);
  const forget = () => {
    keepTyped(`${box}/says`, "");
    keepTyped(`${box}/why`, "");
  };
  return (
    <li ref={row} data-game-decision={fact.id}>
      {open ? (
        <DecisionForm
          fact={fact}
          box={box}
          onCancel={() => {
            forget();
            onClose(row.current);
          }}
          onSave={async (words) => {
            if (!(await onSave(words))) return;
            forget();
            onClose(row.current);
          }}
        />
      ) : (
        <>
          <div className="gm-game-decision-words">
            <p dir="auto">{fact.says}</p>
            <p className="gm-game-small">
              {fact.from === "person" ? m.gameDecisionYours() : m.gameDecisionHelpers()}
              {fact.why && <> {m.gameDecisionBecause({ why: fact.why })}</>}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            disabled={busy}
            aria-label={m.gameDecisionChangeLabel({ decision: fact.says })}
            onClick={onOpen}
          >
            {m.gameDecisionChange()}
          </Button>
        </>
      )}
    </li>
  );
}

function DecisionForm({
  fact,
  box,
  onCancel,
  onSave,
}: {
  fact: GameFact;
  box: string;
  onCancel: () => void;
  onSave: (words: { says?: string; why?: string }) => Promise<void>;
}) {
  const busy = useGamePath((s) => s.busy);
  // What the person started from: a helper may write a newer one while this is open.
  const [from] = useState(fact.says);
  const [says, setSays] = useTyped(`${box}/says`, from);
  const [why, setWhy] = useTyped(`${box}/why`, fact.why ?? "");
  const id = useId();
  const talking = useTalking();
  const max = GAME_NOTEBOOK_LIMITS.says;
  const ready = says.trim() !== "" && fits(says, max) && fits(why, max) && !talking;
  return (
    <form
      className="gm-game-decision-form"
      onSubmit={(event) => {
        event.preventDefault();
        const reason = why.trim();
        if (ready) void onSave({ says: says.trim(), ...(reason ? { why: reason } : {}) });
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.stopPropagation();
        onCancel();
      }}
    >
      {fact.says !== from && (
        <p className="gm-game-note" role="status">
          {m.gameDecisionNow({ words: fact.says })}
        </p>
      )}
      <label htmlFor={`${id}-says`}>{m.gameDecisionSays()}</label>
      <TextBox
        id={`${id}-says`}
        marker="decision-says"
        rows={2}
        max={GAME_NOTEBOOK_LIMITS.says}
        value={says}
        autoFocus
        onChange={setSays}
      />
      <label htmlFor={`${id}-why`}>{m.gameDecisionReason()}</label>
      <TextBox
        id={`${id}-why`}
        marker="decision-why"
        rows={2}
        max={GAME_NOTEBOOK_LIMITS.says}
        value={why}
        onChange={setWhy}
      />
      <div className="gm-game-row">
        <Button type="submit" size="sm" disabled={!ready} pending={busy}>
          {m.gameDecisionSave()}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
          {m.gameDecisionCancel()}
        </Button>
        <span className="gm-game-grow" />
        <HoldButton
          size="sm"
          name="decision-remove"
          asks={m.gameRemoveAsk()}
          act={m.gameDecisionRemove()}
          disabled={busy}
          onDone={() => void onSave({})}
        >
          {m.gameRemoveHold()}
        </HoldButton>
      </div>
    </form>
  );
}
