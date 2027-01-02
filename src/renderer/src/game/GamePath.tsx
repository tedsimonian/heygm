import { type GameView, isOpenStep, partsOf, type QuestionId } from "@shared/game/path";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useRef } from "react";
import { Button } from "../design";
import { Decisions } from "./Decisions";
import {
  closeOver,
  leavePath,
  openGameStep,
  type PathPlace,
  startAnother,
  useGamePath,
} from "./gamePathStore";
import { PART_WORDS } from "./gameWords";
import { Question } from "./Question";
import { RoadMap } from "./RoadMap";
import { StartHome } from "./StartHome";
import { StepPage } from "./StepPage";
import "./gamePath.css";

/**
 * The path from an idea to a released game (docs/game-path.md): a screen of
 * its own over the stage, with the eight steps on a map and the page of the
 * one that is open beside it. Nothing here is a gate: every step can be skipped, and
 * every step opened again. With no game open it is the start of a new one.
 */
export function GamePath() {
  const game = useGamePath((s) => s.game);
  const place = useGamePath((s) => s.place);
  const over = useGamePath((s) => s.over);
  const error = useGamePath((s) => s.error);
  useEffect(() => leavePath, []);
  // The keyboard starts at the new page, and a screen reader reads it.
  const heading = useRef<HTMLHeadingElement>(null);
  const where = !game
    ? "start"
    : over
      ? `${game.repoId}/${over}`
      : [game.repoId, place.step, place.question].filter(Boolean).join("/");
  const shown = useRef("");
  useEffect(() => {
    if (shown.current === where) return;
    shown.current = where;
    heading.current?.focus();
  }, [where]);
  if (!game) return <StartHome />;
  const onStep = !over && (place.question === null || !isOpenStep(place.step));
  return (
    <div className="gm-game" data-game-path={where}>
      <div className="gm-game-scroll">
        <section className="gm-game-page" aria-live="off">
          <WhichGame game={game} />
          {/* A question or the decisions need the whole width, so the map is a strip there.
              Each shape is an element of its own, so that the map only moves when a step ends. */}
          <div
            key={onStep ? "board" : "strip"}
            className="gm-road"
            data-strip={!onStep || undefined}
          >
            <RoadMap game={game} />
            <div className="gm-road-desk">
              {over === "decisions" ? (
                <>
                  <Decisions heading={heading} />
                  <div className="gm-game-foot">
                    <Button variant="secondary" data-game-decisions="" onClick={closeOver}>
                      {m.gameBack()}
                    </Button>
                  </div>
                </>
              ) : place.question === null || !isOpenStep(place.step) ? (
                <StepPage key={place.step} step={place.step} game={game} heading={heading} />
              ) : (
                <>
                  <PartLine place={place} question={place.question} game={game} />
                  <Question key={where} question={place.question} game={game} heading={heading} />
                </>
              )}
            </div>
          </div>
          {error && (
            <p role="alert" className="gm-game-error" data-game-error="">
              {error}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

/** The idea a name ending in three dots was cut from (`nameFromIdea`), for the pointer's rest (design/core/cutWords.ts). */
function wholeName({ name, answers }: GameView["journey"]): string | undefined {
  const start = name.endsWith("…") ? name.slice(0, -1).trim() : "";
  const idea = answers.pitch?.replace(/\s+/g, " ").trim();
  return start && idea?.startsWith(start) ? idea : undefined;
}

/** The game that is open by its name, with the ways to rename it and to go to another. */
function WhichGame({ game }: { game: GameView }) {
  const games = useGamePath((s) => s.games) ?? [];
  const onIdea = useGamePath((s) => s.place.step === "idea" && s.place.question === null);
  return (
    <div className="gm-game-row" data-game-which="">
      <b data-whole-words={wholeName(game.journey)}>{game.journey.name}</b>
      {!onIdea && (
        <Button
          variant="secondary"
          size="sm"
          data-game-name-change=""
          onClick={() => openGameStep("idea")}
        >
          {m.gameNameChange()}
        </Button>
      )}
      {games.length > 1 && (
        <Button variant="secondary" size="sm" data-game-mine="" onClick={startAnother}>
          {m.gameMine()}
        </Button>
      )}
    </div>
  );
}

export type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

/** The smaller step a question belongs to, and how many questions this visit has. */
function PartLine({
  place: { step, asked },
  question,
  game,
}: {
  place: PathPlace;
  question: QuestionId;
  game: GameView;
}) {
  if (!isOpenStep(step)) return null;
  const parts = partsOf(step, game.journey.answers);
  const questions = parts
    .flatMap((part) => part.questions)
    .filter((id) => id === question || !asked || asked.includes(id));
  const part = parts.find((each) => each.questions.includes(question));
  if (!part) return null;
  return (
    <p className="gm-game-part" data-game-part={part.id}>
      <span>{PART_WORDS[part.id]()}</span>
      {questions.length > 1 && (
        <span>
          {m.gameQuestionOf({
            number: formatNumber(questions.indexOf(question) + 1),
            total: formatNumber(questions.length),
          })}
        </span>
      )}
    </p>
  );
}
