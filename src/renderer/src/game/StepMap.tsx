import {
  type GameView,
  isOpenStep,
  PATH_STEPS,
  type PathStepId,
  partsOf,
  stateOf,
} from "@shared/game/path";
import { formatList, formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { type CSSProperties, Fragment, useState } from "react";
import shells from "../character/cartridge/art/shells.webp";
import type { HeadingRef } from "./GamePath";
import { canOpenStep, openGameStep, useGamePath } from "./gamePathStore";
import { PART_WORDS, STEP_WORDS, stateWord } from "./gameWords";
import { DOTS, STEP_PICTURES } from "./stepPictures";
import { LOOP_STEPS, stepRows } from "./stepRows";
import "./stepMap.css";

const ROWS = stepRows(PATH_STEPS);

/**
 * The whole way on one board (docs/game-path.md, "The map"): a cartridge for
 * each step, drawn from `PATH_STEPS`, the first at the top. Build and Demo
 * share a frame, because the person goes round them until the game is whole.
 */
export function StepMap({ game, heading }: { game: GameView; heading: HeadingRef }) {
  const at = useGamePath((s) => s.place.step);
  const [looked, setLooked] = useState<PathStepId | null>(null);
  const { journey } = game;
  const told = looked ?? at;
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="fm-game-title">
        {m.gameMapTitle()}
      </h1>
      <p className="fm-map-told" data-step-told={told}>
        <strong>
          <bdi>{STEP_WORDS[told]()}</bdi>
        </strong>{" "}
        {stepLine(told, game)}
      </p>
      <div className="fm-map" data-step-map="">
        {ROWS.map((row, index) => {
          const next = ROWS[index + 1];
          const tiles = (
            <ol className="fm-map-row" start={PATH_STEPS.indexOf(row.steps[0] ?? "idea") + 1}>
              {row.steps.map((step) => (
                <StepTile
                  key={step}
                  step={step}
                  game={game}
                  here={step === at}
                  onLook={(on) => setLooked(on ? step : null)}
                />
              ))}
            </ol>
          );
          return (
            <Fragment key={row.steps[0]}>
              {row.loop ? (
                <div className="fm-map-loop" data-step-loop={journey.round}>
                  {tiles}
                  <p className="fm-map-again">
                    <svg viewBox="0 0 10 10" aria-hidden="true">
                      <path d="M5 1 1 5h3v4h2V5h3z" />
                    </svg>
                    <span>
                      <strong>{m.gameRound({ number: formatNumber(journey.round) })}</strong>{" "}
                      {m.gameMapAgain()}
                    </span>
                  </p>
                </div>
              ) : (
                tiles
              )}
              {next && (
                <span
                  className="fm-map-turn"
                  data-lit={lit(game, next.steps[0]) || undefined}
                  style={
                    {
                      "--from": row.steps.length - 1,
                      "--to": next.steps.length - 1,
                    } as CSSProperties
                  }
                />
              )}
            </Fragment>
          );
        })}
      </div>
    </>
  );
}

/** Whether the person has been at a step: a new round of Build and Demo takes nothing away. */
const lit = ({ journey }: GameView, step: PathStepId | undefined) =>
  step !== undefined &&
  (stateOf(journey, step) !== "not-started" ||
    journey.step === step ||
    (journey.round > 1 && LOOP_STEPS.includes(step)));

const STEP_WHY: Partial<Record<PathStepId, () => string>> = {
  build: m.gameBuildWhy,
  demo: m.gameDemoWhy,
  polish: m.gamePolishWhy,
  release: m.gameReleasedWhy,
  live: m.gameLiveWhy,
};

/** The smaller steps inside one, or what the step is when it has none. */
function stepLine(step: PathStepId, { journey }: GameView): string {
  const parts = isOpenStep(step) ? partsOf(step, journey.answers) : [];
  if (parts.length > 1) return formatList(parts.map((part) => PART_WORDS[part.id]()));
  return STEP_WHY[step]?.() ?? "";
}

function StepTile({
  step,
  game,
  here,
  onLook,
}: {
  step: PathStepId;
  game: GameView;
  here: boolean;
  onLook: (on: boolean) => void;
}) {
  const { journey } = game;
  const open = canOpenStep(step, journey);
  const state = stateOf(journey, step);
  const word = here ? m.gameMapHere() : (stateWord(state) ?? (open ? null : m.gameMapLater()));
  const index = PATH_STEPS.indexOf(step);
  return (
    <li className="fm-map-stop" data-lit={lit(game, step) || undefined}>
      <button
        type="button"
        className="fm-map-tile"
        data-step-tile={step}
        data-state={state}
        aria-current={here ? "step" : undefined}
        aria-disabled={!open || undefined}
        aria-description={stepLine(step, game)}
        onClick={() => {
          if (open) openGameStep(step);
        }}
        onFocus={() => onLook(true)}
        onBlur={() => onLook(false)}
        onPointerEnter={() => onLook(true)}
        onPointerLeave={() => onLook(false)}
      >
        <Cartridge step={step} shell={step === "live" ? 3 : index % 3} />
        <span className="fm-map-name">
          {formatNumber(index + 1)}. <bdi>{STEP_WORDS[step]()}</bdi>
        </span>
        <span className="fm-map-state">{word}</span>
      </button>
    </li>
  );
}

// Where one shell and its label lie in the strip of four (character/cartridge/art).
const SHELL = { step: 180, strip: 720, height: 216, view: "30 52 120 126" } as const;
const LABEL = { x: 44, y: 90, width: 91, height: 66 } as const;

function Cartridge({ step, shell }: { step: PathStepId; shell: number }) {
  const dot = { width: LABEL.width / DOTS.columns, height: LABEL.height / DOTS.rows };
  return (
    <svg className="fm-map-cart" viewBox={SHELL.view} aria-hidden="true">
      <image href={shells} x={-shell * SHELL.step} width={SHELL.strip} height={SHELL.height} />
      <rect className="fm-map-label" {...LABEL} rx="1.5" />
      <g shapeRendering="crispEdges">
        {STEP_PICTURES[step].map(([x, y, w, h, ink]) => (
          <rect
            key={`${x}/${y}`}
            data-ink={ink}
            x={LABEL.x + x * dot.width}
            y={LABEL.y + y * dot.height}
            width={w * dot.width}
            height={h * dot.height}
          />
        ))}
      </g>
    </svg>
  );
}
