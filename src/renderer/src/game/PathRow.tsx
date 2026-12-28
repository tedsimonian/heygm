import { type GameView, PATH_STEPS, type PathStepId, stateOf } from "@shared/game/path";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { Fragment } from "react";
import { openGameStep, useGamePath } from "./gamePathStore";
import { STEP_WORDS, stateWord } from "./gameWords";
import { LOOP_STEPS } from "./stepRows";

const LOOP = (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M6 3h9v2h2v5h-2V5H6v2H4V5H2V3h2V1h2zM3 10h2v5h9v-2h2v2h2v2h-2v2h-2v-2H5v-2H3z" />
  </svg>
);
const ON = (
  <svg viewBox="0 0 20 20" aria-hidden="true">
    <path d="M8 4h3v2h2v2h2v4h-2v2h-2v2H8v-3h2v-2H4V9h6V7H8z" />
  </svg>
);

/**
 * The whole way in one row (docs/game-path.md, "The steps"). Build and Demo
 * share a frame that counts the rounds, because the person goes round them
 * until the game is whole.
 */
export function PathRow({ game }: { game: GameView }) {
  const seen = useGamePath((s) => s.place.step);
  const { journey } = game;
  const step = (id: PathStepId) => (
    <Step id={id} here={id === journey.step} seen={id === seen} game={game} />
  );
  const before = PATH_STEPS.slice(0, PATH_STEPS.indexOf("build"));
  const after = PATH_STEPS.slice(PATH_STEPS.indexOf("demo") + 1);
  const reached = PATH_STEPS.indexOf(journey.step) >= before.length;
  return (
    <nav className="fm-path" aria-label={m.gameTitle()}>
      {before.map((id) => (
        <Fragment key={id}>{step(id)}</Fragment>
      ))}
      <div className="fm-path-loop" data-game-round={journey.round}>
        <p>
          {LOOP}
          {reached ? m.gameRound({ number: formatNumber(journey.round) }) : m.gameRounds()}
        </p>
        {LOOP_STEPS.map((id, index) => (
          <Fragment key={id}>
            {index > 0 && ON}
            {step(id)}
          </Fragment>
        ))}
      </div>
      {after.map((id) => (
        <Fragment key={id}>{step(id)}</Fragment>
      ))}
    </nav>
  );
}

function Step({
  id,
  here,
  seen,
  game,
}: {
  id: PathStepId;
  here: boolean;
  seen: boolean;
  game: GameView;
}) {
  const state = stateOf(game.journey, id);
  const word = here ? m.gameStateHere() : stateWord(state);
  return (
    <button
      type="button"
      className="fm-path-step"
      data-game-step={id}
      data-state={here ? "here" : state}
      data-seen={seen || undefined}
      aria-current={here ? "step" : undefined}
      aria-pressed={seen}
      onClick={() => openGameStep(id)}
    >
      <i />
      <span>{STEP_WORDS[id]()}</span>
      <small>{word}</small>
    </button>
  );
}
