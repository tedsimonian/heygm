import { PICKED_AGAIN, type PickedAgain, type PickedAgainId } from "@shared/game/answers";
import { type PastChoice, samePick } from "@shared/game/pastChoices";
import * as m from "@shared/i18n/messages.generated";
import { Button, Switch } from "../design";
import { HoldButton } from "../design/core/HoldButton";
import { changeMemory, useGamePath } from "./gamePathStore";
import { pickWords, QUESTION_WORDS } from "./gameWords";

/**
 * One line above a question the person answered before
 * (docs/game-path.md, "Your choices in the next game"): their past answer
 * to use again, or, once they gave it twice, the offer to remember it.
 */
export function PastChoiceLine({
  id,
  past: { remembered, last },
  ready,
  onUse,
}: {
  id: PickedAgainId;
  past: PastChoice;
  /** What is picked on the screen now. */
  ready: PickedAgain | null;
  onUse: (picks: PickedAgain) => void;
}) {
  const busy = useGamePath((s) => s.busy);
  const now = ready?.[id];
  const line = (() => {
    if (remembered && samePick(now, remembered[id]))
      return {
        state: "remembered",
        words: m.gamePastRemembered(),
        button: m.gamePastForget(),
        press: () => void changeMemory({ forget: [id] }),
      };
    if (last && samePick(now, last.picks[id]))
      return {
        state: "twice",
        words: m.gamePastTwice({ game: last.game }),
        button: m.gamePastRemember(),
        press: () => void changeMemory({ remember: last.picks }),
      };
    const offer = remembered ?? last?.picks;
    if (!offer) return null;
    return {
      state: "offer",
      words:
        remembered || !last
          ? m.gamePastUsual({ answer: pickWords(offer) })
          : m.gamePastLast({ game: last.game, answer: pickWords(offer) }),
      button: m.gamePastUse(),
      press: () => onUse(offer),
    };
  })();
  if (!line) return null;
  return (
    <div className="gm-game-row gm-game-note" data-game-past={line.state}>
      <span role="status">{line.words}</span>
      <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={line.press}>
        {line.button}
      </Button>
    </div>
  );
}

/** Everything remembered for the next games, each with its way out, and the switch for all of it. */
export function RememberedChoices() {
  const memory = useGamePath((s) => s.memory);
  const busy = useGamePath((s) => s.busy);
  if (!memory) return null;
  const kept = PICKED_AGAIN.filter((id) => memory.remembered[id] !== undefined);
  return (
    <section className="gm-game-memory" data-game-memory="">
      <h2 className="gm-game-subtitle">{m.gameMemoryTitle()}</h2>
      <Switch
        checked={memory.suggest}
        disabled={busy}
        label={m.gameMemorySuggest()}
        onChange={(suggest) => void changeMemory({ suggest })}
      />
      {kept.length === 0 ? (
        <p className="gm-game-small">{m.gameMemoryEmpty()}</p>
      ) : (
        <ul className="gm-game-files">
          {kept.map((id) => (
            <li key={id} data-game-remembered={id}>
              <span>{QUESTION_WORDS[id].title()}</span>
              <span className="gm-game-small">{pickWords({ [id]: memory.remembered[id] })}</span>
              <HoldButton
                size="sm"
                name={`forget-${id}`}
                about={m.gameMemoryForgetLabel({ question: QUESTION_WORDS[id].title() })}
                asks={m.gameForgetAsk()}
                act={m.gamePastForget()}
                disabled={busy}
                onDone={() => void changeMemory({ forget: [id] })}
              >
                {m.gameForgetHold()}
              </HoldButton>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
