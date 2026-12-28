import { type GameView, PATH_STEPS, type PathStepId, stateOf } from "@shared/game/path";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { shellOnPage } from "../character/cartridge/figures";
import { GmPicture } from "./GmPicture";
import { openGameStep, useGamePath } from "./gamePathStore";
import { STEP_WORDS, stateWord } from "./gameWords";
import { Mark, PixelIcon, type Tone } from "./Mark";
import { DOTS, STEP_PICTURES } from "./stepPictures";

/** The board the map is drawn on, and where each step's middle stands on it. */
const BOARD = { width: 640, height: 690 } as const;
const SPOTS: Readonly<Record<PathStepId, readonly [x: number, y: number]>> = {
  idea: [110, 100],
  prototype: [320, 100],
  plan: [530, 100],
  build: [200, 355],
  demo: [440, 355],
  polish: [110, 588],
  release: [320, 588],
  live: [530, 588],
};
/** The wire turns at the board's edge, so every row reads from its start. */
const EDGE = { from: 30, to: 610 } as const;
const TURNS: readonly (readonly [x: number, y: number])[] = [
  SPOTS.idea,
  SPOTS.prototype,
  SPOTS.plan,
  [EDGE.to, 100],
  [EDGE.to, 206],
  [EDGE.from, 206],
  [EDGE.from, 355],
  SPOTS.build,
  SPOTS.demo,
  [EDGE.to, 355],
  [EDGE.to, 472],
  [EDGE.from, 472],
  [EDGE.from, 588],
  SPOTS.polish,
  SPOTS.release,
  SPOTS.live,
];
const WIRE = `M${TURNS.map((spot) => spot.join(" ")).join("L")}`;
/** How far along the wire each turn is, out of 100. */
const REACH = (() => {
  let length = 0;
  const at = TURNS.map(([x, y], index) => {
    const [fromX, fromY] = TURNS[index - 1] ?? [x, y];
    length += Math.abs(x - fromX) + Math.abs(y - fromY);
    return length;
  });
  return at.map((one) => (one / length) * 100);
})();
const reachOf = (id: PathStepId) => REACH[TURNS.indexOf(SPOTS[id])] ?? 0;

/** The colored shells of the picture (`shellOnPage`), dealt so that no two neighbors match. */
const SHELL: Readonly<Record<PathStepId, number>> = {
  idea: 0,
  prototype: 1,
  plan: 3,
  build: 2,
  demo: 1,
  polish: 0,
  release: 2,
  live: 3,
};

const place = (id: PathStepId) =>
  ({
    "--map-x": `${(SPOTS[id][0] / BOARD.width) * 100}%`,
    "--map-y": `${(SPOTS[id][1] / BOARD.height) * 100}%`,
    "--map-index": PATH_STEPS.indexOf(id),
  }) as React.CSSProperties;

/**
 * The roadmap (docs/game-path.md, "The map"): the eight steps as cartridges on
 * a circuit board, with a wire that is lit as far as the person has come and
 * the GM's console on the step they are in. Build and Demo carry a dotted way
 * back, because the person goes round them until the game is whole. In a small
 * window the same steps stand in one strip.
 */
export function RoadMap({ game }: { game: GameView }) {
  const seen = useGamePath((s) => s.place.step);
  const { journey } = game;
  const here = PATH_STEPS.indexOf(journey.step);
  const reached = here >= PATH_STEPS.indexOf("build");
  return (
    <nav className="fm-map" aria-label={m.shellNavPath()} style={place(journey.step)}>
      <svg
        viewBox={`0 0 ${BOARD.width} ${BOARD.height}`}
        preserveAspectRatio="none"
        className="fm-map-wires"
        aria-hidden="true"
      >
        <path d={WIRE} />
        <path
          d={WIRE}
          pathLength={100}
          data-lit=""
          style={{ strokeDasharray: `${reachOf(journey.step)} 200` }}
        />
        <path d="M440 270V244H200V270" data-back="" />
      </svg>
      <p className="fm-map-round" data-game-round={journey.round}>
        <PixelIcon name="loop" />
        {reached ? m.gameRound({ number: formatNumber(journey.round) }) : m.gameRounds()}
      </p>
      {PATH_STEPS.map((id, index) => (
        <Step
          key={id}
          id={id}
          here={index === here}
          next={index === here + 1}
          seen={id === seen}
          game={game}
        />
      ))}
      <span className="fm-map-gm" aria-hidden="true">
        <GmPicture face="rest" small />
      </span>
    </nav>
  );
}

const TONES: Partial<Record<ReturnType<typeof stateOf>, Tone>> = {
  passed: "done",
  said: "done",
  "needs-a-look": "need",
};

function Step({
  id,
  here,
  next,
  seen,
  game,
}: {
  id: PathStepId;
  here: boolean;
  next: boolean;
  seen: boolean;
  game: GameView;
}) {
  const state = stateOf(game.journey, id);
  const fresh = state === "not-started";
  return (
    <button
      type="button"
      className="fm-map-step"
      style={place(id)}
      data-game-step={id}
      data-state={here ? "here" : state}
      aria-current={here ? "step" : undefined}
      aria-pressed={seen}
      onClick={() => openGameStep(id)}
    >
      <Cartridge id={id} />
      <b>{STEP_WORDS[id]()}</b>
      {here ? (
        <Mark tone="need">{m.gameStateHere()}</Mark>
      ) : fresh && !next ? (
        // Only the next step says so; the ones after it are dimmed, and say it to a screen reader.
        <span className="fm-game-hidden">{stateWord(state)}</span>
      ) : (
        <Mark tone={TONES[state] ?? "off"}>{fresh ? m.gameStateNext() : stateWord(state)}</Mark>
      )}
    </button>
  );
}

function Cartridge({ id }: { id: PathStepId }) {
  const { shell, screen } = shellOnPage(SHELL[id]);
  return (
    <span
      className="fm-map-cartridge"
      style={shell}
      aria-hidden="true"
    >
      <svg
        style={screen}
        viewBox={`-1 -1 ${DOTS.columns + 2} ${DOTS.rows + 2}`}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {STEP_PICTURES[id].map(([x, y, w, h, ink]) => (
          <path key={`${x} ${y}`} data-ink={ink} d={`M${x} ${y}h${w}v${h}h-${w}z`} />
        ))}
      </svg>
    </span>
  );
}
