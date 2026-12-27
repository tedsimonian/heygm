import { GAME_PITCH_MAX } from "@shared/game/answers";
import {
  GAME_NAME_MAX,
  type GameView,
  isOpenStep,
  type OpenStepId,
  PATH_STEPS,
  type PathStepId,
  partsOf,
  type QuestionId,
  stateOf,
  stepChecks,
} from "@shared/game/path";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useId, useRef, useState } from "react";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { isView } from "../devices/viewWords";
import { CheckMark } from "./CheckMark";
import { Decisions } from "./Decisions";
import {
  askAbout,
  buildNextPart,
  canOpenStep,
  closeOver,
  finishStep,
  goTo,
  leavePath,
  NO_NEW_GAME,
  openDecisions,
  openGame,
  openGameStep,
  openMap,
  showGames,
  startGame,
  step as stepBy,
  useGamePath,
  writeNewGame,
} from "./gamePathStore";
import { CHECK_WORDS, LIVE_ASKS, PART_WORDS, STEP_WORDS, stateWord } from "./gameWords";
import { IdeaBox } from "./IdeaBox";
import { RememberedChoices } from "./PastChoices";
import { Question } from "./Question";
import { SmallChange } from "./SmallChange";
import { StepMap } from "./StepMap";
import { fits, TextBox, useTalking } from "./TextBox";
import "./gamePath.css";

/**
 * The path from an idea to a released game (docs/game-path.md): a screen of
 * its own over the stage, one question at a time. Nothing here is a gate:
 * every question and step can be skipped, and every step opened again.
 */
export function GamePath() {
  const game = useGamePath((s) => s.game);
  const place = useGamePath((s) => s.place);
  const over = useGamePath((s) => s.over);
  const error = useGamePath((s) => s.error);
  useEffect(() => leavePath, []);
  // The keyboard starts at the new question, and a screen reader reads it.
  const heading = useRef<HTMLHeadingElement>(null);
  const where = !game
    ? "games"
    : over
      ? `${game.repoId}/${over}`
      : `${game.repoId}/${place.step}/${place.question}`;
  const shown = useRef("");
  useEffect(() => {
    if (shown.current === where) return;
    shown.current = where;
    heading.current?.focus();
  }, [where]);
  return (
    <div className="fm-game" data-game-path={where}>
      {game && <StepBar />}
      <div className="fm-game-scroll">
        <section className="fm-game-panel" aria-live="off">
          {!game ? (
            <Games heading={heading} />
          ) : over === "map" ? (
            <StepMap game={game} heading={heading} />
          ) : over === "decisions" ? (
            <Decisions heading={heading} />
          ) : !isOpenStep(place.step) ? (
            <AfterRelease heading={heading} />
          ) : place.question === null ? (
            <StepEnd step={place.step} heading={heading} />
          ) : (
            <>
              <PartLine step={place.step} question={place.question} game={game} />
              <Question key={where} question={place.question} game={game} heading={heading} />
            </>
          )}
          {error && (
            <p role="alert" className="fm-game-error" data-game-error="">
              {error}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

export type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

/** The smaller step a question belongs to, and how many questions this big step has. */
function PartLine({
  step,
  question,
  game,
}: {
  step: OpenStepId;
  question: QuestionId;
  game: GameView;
}) {
  const parts = partsOf(step, game.journey.answers);
  const questions = parts.flatMap((part) => part.questions);
  const part = parts.find((each) => each.questions.includes(question));
  if (!part) return null;
  return (
    <p className="fm-game-part" data-game-part={part.id}>
      <span>{PART_WORDS[part.id]()}</span>
      <span>
        {m.gameQuestionOf({
          number: formatNumber(questions.indexOf(question) + 1),
          total: formatNumber(questions.length),
        })}
      </span>
      {(step === "build" || step === "demo") && (
        <span data-game-round={game.journey.round}>
          {m.gameRound({ number: formatNumber(game.journey.round) })}
        </span>
      )}
    </p>
  );
}

function StepBar() {
  const game = useGamePath((s) => s.game);
  const at = useGamePath((s) => s.place.step);
  const over = useGamePath((s) => s.over);
  if (!game) return null;
  const { journey } = game;
  const said = (id: PathStepId) => {
    const word = stateWord(stateOf(journey, id));
    return word ? `${STEP_WORDS[id]()}, ${word}` : STEP_WORDS[id]();
  };
  return (
    <nav className="fm-game-bar" aria-label={m.gameTitle()}>
      <button type="button" className="fm-game-name" onClick={showGames}>
        {journey.name}
      </button>
      <ol className="fm-game-steps">
        {PATH_STEPS.map((id, index) => {
          const open = canOpenStep(id, journey);
          return (
            <li key={id}>
              <button
                type="button"
                className="fm-game-step"
                data-state={stateOf(journey, id)}
                aria-current={id === at ? "step" : undefined}
                aria-label={said(id)}
                title={id === "live" ? `${said(id)}. ${m.gameLiveWhy()}` : said(id)}
                disabled={!open}
                onClick={() => openGameStep(id)}
              >
                {id === at ? (
                  <>
                    <span className="fm-game-step-number">{formatNumber(index + 1)}</span>
                    {STEP_WORDS[id]()}
                  </>
                ) : (
                  <span className="fm-game-dot" />
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <span className="fm-game-count">
        {m.gameStepOf({
          step: formatNumber(PATH_STEPS.indexOf(at) + 1),
          total: formatNumber(PATH_STEPS.length),
        })}
      </span>
      <Button
        variant="secondary"
        size="sm"
        data-game-map=""
        aria-expanded={over === "map"}
        onClick={over === "map" ? closeOver : openMap}
      >
        {over === "map" ? m.gameMapHide() : m.gameMapShow()}
      </Button>
      <Button
        variant="secondary"
        size="sm"
        data-game-decisions=""
        aria-expanded={over === "decisions"}
        onClick={over === "decisions" ? closeOver : openDecisions}
      >
        {over === "decisions" ? m.gameDecisionsHide() : m.gameDecisionsShow()}
      </Button>
    </nav>
  );
}

function Games({ heading }: { heading: HeadingRef }) {
  const games = useGamePath((s) => s.games);
  const busy = useGamePath((s) => s.busy);
  // The folder picker shows this computer's folders, so only its own window offers one.
  const view = useShellStore((s) => isView(s.thisMac));
  const [fromIdea, setFromIdea] = useState(() => useGamePath.getState().newGame !== NO_NEW_GAME);
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="fm-game-title">
        {m.gameNewTitle()}
      </h1>
      <p className="fm-game-why">{m.gameNewWhy()}</p>
      <div className="fm-game-options" data-columns="2">
        <button
          type="button"
          className="fm-game-option"
          data-game-way="idea"
          aria-expanded={fromIdea}
          aria-pressed={fromIdea}
          disabled={busy}
          onClick={() => setFromIdea(true)}
        >
          {m.gameWayIdea()}
        </button>
        {!view && (
          <button
            type="button"
            className="fm-game-option"
            data-game-way="existing"
            disabled={busy}
            onClick={() => void startGame({ name: m.gameNameDefault(), way: "existing" })}
          >
            {m.gameWayExisting()}
          </button>
        )}
      </div>
      {fromIdea && <FromIdea />}
      {games && games.length > 0 && (
        <>
          <h2 className="fm-game-subtitle">{m.gameKeepGoing()}</h2>
          <div className="fm-game-options" data-columns="2">
            {games.map((game) => (
              <button
                key={game.repoId}
                type="button"
                className="fm-game-option"
                data-game-open={game.repoId}
                disabled={busy || game.problem !== null}
                onClick={() => void openGame(game.repoId)}
              >
                <span>{game.name}</span>
                <span className="fm-game-small">
                  {game.problem === "newer"
                    ? m.gameProblemNewer()
                    : game.problem === "unreadable"
                      ? m.gameProblemUnreadable()
                      : game.step && STEP_WORDS[game.step]()}
                </span>
              </button>
            ))}
          </div>
          <RememberedChoices />
        </>
      )}
    </>
  );
}

/** The first screen's one form: the idea, files to look at, and a name when there is one. */
function FromIdea() {
  const busy = useGamePath((s) => s.busy);
  const talking = useTalking();
  // Kept while the app is open, so leaving the screen never loses an idea.
  const { idea, files, name } = useGamePath((s) => s.newGame);
  const ideaId = useId();
  const nameId = useId();
  const ready = fits(idea.text, GAME_PITCH_MAX) && fits(name, GAME_NAME_MAX) && !talking;
  const start = () => {
    if (!ready) return;
    const pitch = idea.text.trim();
    void startGame(
      {
        name: name.trim() || m.gameNameDefault(),
        way: "idea",
        ...(pitch ? { pitch } : {}),
        ...(pitch && idea.genre ? { genre: idea.genre } : {}),
      },
      files,
    );
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        start();
      }}
    >
      <div className="fm-game-field">
        <label htmlFor={ideaId}>{m.gamePitchTitle()}</label>
        <span className="fm-game-small">{m.gamePitchWhy()}</span>
        <IdeaBox
          id={ideaId}
          idea={idea.text}
          autoFocus
          onIdea={(next) => writeNewGame({ idea: next })}
          onAttach={(paths) =>
            // The files chosen by now, since the chooser may have been open for a while.
            writeNewGame({
              files: [...new Set([...useGamePath.getState().newGame.files, ...paths])],
            })
          }
        />
        {files.length > 0 && (
          <>
            <ul className="fm-game-files">
              {files.map((path) => {
                const file = path.split(/[\\/]/).at(-1) ?? path;
                return (
                  <li key={path} data-game-file={file}>
                    <span>{file}</span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={m.uiVoiceRemove({ name: file })}
                      onClick={() => writeNewGame({ files: files.filter((one) => one !== path) })}
                    >
                      ×
                    </Button>
                  </li>
                );
              })}
            </ul>
            <span className="fm-game-small">{m.gameAttachWhy()}</span>
          </>
        )}
      </div>
      <div className="fm-game-field">
        <label htmlFor={nameId}>{m.gameNameLabel()}</label>
        <span className="fm-game-small">{m.gameNameHint()}</span>
        <TextBox
          id={nameId}
          marker="name"
          max={GAME_NAME_MAX}
          hint={m.gameNameDefault()}
          value={name}
          onChange={(next) => writeNewGame({ name: next })}
        />
      </div>
      <Button type="submit" size="lg" pending={busy} disabled={!ready} data-game-start="">
        {m.gameCreate()}
      </Button>
    </form>
  );
}

function StepEnd({ step, heading }: { step: OpenStepId; heading: HeadingRef }) {
  const game = useGamePath((s) => s.game);
  const busy = useGamePath((s) => s.busy);
  if (!game) return null;
  const checks = stepChecks(step, game.journey);
  const missing = checks.some((check) => check.result === "missing");
  const loops = step === "demo";
  const next = STEP_WORDS[PATH_STEPS[PATH_STEPS.indexOf(step) + 1] ?? "release"]();
  const result = { passed: m.gameDoneOk, missing: m.gameDoneMissing, untested: m.gameDoneUntested };
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="fm-game-title">
        {m.gameDoneTitle()}
      </h1>
      <ul className="fm-game-checks">
        {checks.map((check) => (
          <li key={check.id} data-check={check.id} data-result={check.result}>
            <CheckMark result={check.result} />
            <span>{CHECK_WORDS[check.id]()}</span>
            <span className="fm-game-small">{result[check.result]()}</span>
          </li>
        ))}
      </ul>
      {missing && !loops && <p className="fm-game-why">{m.gameMissingNote()}</p>}
      {loops && <p className="fm-game-why">{m.gameLoopWhy()}</p>}
      <div className="fm-game-foot">
        <Button variant="ghost" size="lg" onClick={() => stepBy(-1)}>
          {m.gameChangeAnswers()}
        </Button>
        <span className="fm-game-grow" />
        {/* After a demo the usual way is another round; going on is for a whole game. */}
        <Button
          variant={loops ? "secondary" : undefined}
          size="lg"
          pending={busy}
          data-game-go-on=""
          onClick={() => void finishStep(step, missing ? "skipped" : "passed")}
        >
          {loops
            ? m.gameWhole({ step: next })
            : missing
              ? m.gameGoOnAnyway({ step: next })
              : m.gameGoOn({ step: next })}
        </Button>
        {loops && (
          <Button
            size="lg"
            pending={busy}
            data-game-next-part=""
            onClick={() => void buildNextPart()}
          >
            {m.gameNextPart()}
          </Button>
        )}
      </div>
    </>
  );
}

/** New Game+: the released game, and the work that comes back again and again. */
function AfterRelease({ heading }: { heading: HeadingRef }) {
  const game = useGamePath((s) => s.game);
  const busy = useGamePath((s) => s.busy);
  if (!game) return null;
  const { folder, journey, ownPages, kept } = game;
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="fm-game-title">
        {STEP_WORDS.live()}
      </h1>
      {journey.answers.pitch && <p className="fm-game-pitch">{journey.answers.pitch}</p>}
      <p className="fm-game-why">{m.gameLiveWhy()}</p>
      <div className="fm-game-options" data-columns="3">
        {LIVE_ASKS.map(({ id, button, draft }) => (
          <button
            key={id}
            type="button"
            className="fm-game-option"
            data-game-ask={id}
            onClick={() => askAbout(draft({ name: journey.name, folder }))}
          >
            {button()}
          </button>
        ))}
      </div>
      <SmallChange />
      <p className="fm-game-small">{m.gameFilesAt({ folder })}</p>
      {ownPages.length > 0 && (
        <p className="fm-game-small">{m.gameOwnPages({ pages: ownPages.join(", ") })}</p>
      )}
      {!kept && <p className="fm-game-small">{m.gameNotKept()}</p>}
      <div className="fm-game-foot">
        <Button variant="ghost" size="lg" onClick={() => goTo("release", null)}>
          {m.gameBack()}
        </Button>
        <span className="fm-game-grow" />
        <Button
          size="lg"
          pending={busy}
          data-game-next-part=""
          onClick={() => void buildNextPart()}
        >
          {m.gameLiveNewPart()}
        </Button>
      </div>
    </>
  );
}
