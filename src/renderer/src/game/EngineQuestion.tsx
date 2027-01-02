import { ENGINE_IDS, type EngineId, engineNameOf, isEngineId } from "@shared/engines";
import type { PathAnswers } from "@shared/game/answers";
import {
  engineNamed,
  engineNotes,
  engineStrengths,
  type EngineQuestion as Suggested,
  startsSmall,
  suggestEngines,
} from "@shared/game/engineRules";
import type { GameView } from "@shared/game/path";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useId, useRef, useState } from "react";
import { usePlaytest } from "../app/usePlaytest";
import { Button } from "../design";
import { CheckMark } from "./CheckMark";
import type { HeadingRef } from "./GamePath";
import { askGm, chooseEngine, step as stepBy, useGamePath } from "./gamePathStore";
import { FEATURE_WORDS, GENRE_WORDS, noteWords, STYLE_WORDS, targetWord } from "./gameWords";
import { helpDraft, QuestionHead } from "./Question";
import { fits, TextBox, useTalking } from "./TextBox";

/**
 * Two suggestions with their reasons, then the person's own way: any listed
 * engine, any other by name, or none (docs/game-path.md, "The engine step").
 */
export function EngineQuestion({ game, heading }: { game: GameView; heading: HeadingRef }) {
  const { answers } = game.journey;
  const games = useGamePath((s) => s.games);
  const busy = useGamePath((s) => s.busy);
  const [view] = usePlaytest();
  const [own, setOwn] = useState<"list" | "other" | null>(null);
  // What a press opens is below the fold of a small window.
  const opened = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (own) opened.current?.scrollIntoView({ block: "nearest" });
  }, [own]);
  const past = (games ?? []).flatMap((other) =>
    other.repoId !== game.repoId && other.engine && isEngineId(other.engine) ? [other.engine] : [],
  );
  const question: Suggested = { answers, past, system: view?.system };
  const { noEngine, top, second, also, close } = suggestEngines(question);
  const chosen = answers.engine;
  const use = (id: EngineId) => void chooseEngine({ kind: "listed", id });
  const cards = [top, second].filter((id) => id !== null);
  const none = (
    <button
      type="button"
      className="gm-game-option"
      data-game-engine-way="none"
      aria-pressed={chosen?.kind === "none"}
      disabled={busy}
      onClick={() => void chooseEngine({ kind: "none" })}
    >
      <span>{m.gameEngineNone()}</span>
      {noEngine && <span className="gm-game-pick">{m.gameMyPick()}</span>}
      <span className="gm-game-small">{m.gameEngineNoneSub()}</span>
    </button>
  );
  return (
    <>
      <QuestionHead title={m.gameEngineTitle()} why={m.gameEngineWhy()} heading={heading} />
      <Facts answers={answers} />
      {close && !noEngine && <p className="gm-game-small">{m.gameEngineClose()}</p>}
      {startsSmall(answers) && <p className="gm-game-note">{m.gameEngineStartSmall()}</p>}
      {cards.length === 0 && <p className="gm-game-note">{m.gameEngineNoFit()}</p>}
      {noEngine && (
        <>
          <p className="gm-game-note">{m.gameEngineNoneFits()}</p>
          <div className="gm-game-options" data-columns="2">
            {none}
          </div>
        </>
      )}
      <div className="gm-game-options" data-columns="2">
        {cards.map((id) => (
          <EngineCard
            key={id}
            id={id}
            question={question}
            first={id === top && !noEngine}
            chosen={chosen?.kind === "listed" && chosen.id === id}
            busy={busy}
            onUse={() => use(id)}
          />
        ))}
      </div>
      {also.length > 0 && (
        <div className="gm-game-row">
          <span className="gm-game-small">{m.gameEngineAlso()}</span>
          {also.map((id) => (
            <Button key={id} variant="secondary" size="sm" disabled={busy} onClick={() => use(id)}>
              {engineNameOf(id)}
            </Button>
          ))}
        </div>
      )}
      <h2 className="gm-game-subtitle">{m.gameEngineOwnWay()}</h2>
      <div className="gm-game-options" data-columns="3">
        <button
          type="button"
          className="gm-game-option"
          data-game-engine-way="list"
          aria-expanded={own === "list"}
          onClick={() => setOwn(own === "list" ? null : "list")}
        >
          <span>{m.gameEnginePick()}</span>
          <span className="gm-game-small">
            {m.gameEnginePickSub({ count: formatNumber(ENGINE_IDS.length) })}
          </span>
        </button>
        <button
          type="button"
          className="gm-game-option"
          data-game-engine-way="other"
          aria-expanded={own === "other"}
          aria-pressed={chosen?.kind === "other"}
          onClick={() => setOwn(own === "other" ? null : "other")}
        >
          <span>{chosen?.kind === "other" ? chosen.name : m.gameEngineOther()}</span>
          <span className="gm-game-small">
            {chosen?.kind === "other" ? m.gameEngineChosen() : m.gameEngineOtherSub()}
          </span>
        </button>
        {!noEngine && none}
      </div>
      {own === "list" && (
        <div ref={opened} className="gm-game-options" data-columns="4" data-game-engine-list="">
          {ENGINE_IDS.map((id) => {
            const [worst] = engineNotes(id, question);
            return (
              <button
                key={id}
                type="button"
                className="gm-game-option"
                data-game-engine={id}
                aria-pressed={chosen?.kind === "listed" && chosen.id === id}
                disabled={busy}
                onClick={() => use(id)}
              >
                <span>{engineNameOf(id)}</span>
                {worst && <span className="gm-game-small">{noteWords(worst)}</span>}
              </button>
            );
          })}
        </div>
      )}
      {own === "other" && (
        <div ref={opened}>
          <OtherEngine busy={busy} />
        </div>
      )}
      <div className="gm-game-foot">
        <Button variant="secondary" size="lg" onClick={() => stepBy(-1)}>
          {m.gameBack()}
        </Button>
        <Button
          variant="secondary"
          size="lg"
          onClick={() => askGm(helpDraft(game, m.gameEngineTitle()))}
        >
          {m.gameAskHelp()}
        </Button>
        <span className="gm-game-grow" />
        <Button variant="secondary" size="lg" data-game-skip="" onClick={() => stepBy(1)}>
          {chosen ? m.gameContinue() : m.gameSkip()}
        </Button>
      </div>
    </>
  );
}

/** The answers the suggestion rests on, so the person sees why. */
function Facts({ answers }: { answers: PathAnswers }) {
  const facts = [
    answers.genre && answers.genre !== "not_sure" && GENRE_WORDS[answers.genre](),
    answers.style && STYLE_WORDS[answers.style](),
    ...(answers.features ?? []).map((feature) => FEATURE_WORDS[feature]()),
    ...(answers.platforms ?? []).map((p) => targetWord(p === "android" ? "mobile" : p)),
  ].filter((fact) => typeof fact === "string");
  if (facts.length === 0) return null;
  return (
    <ul className="gm-game-facts">
      {facts.map((fact) => (
        <li key={fact}>{fact}</li>
      ))}
    </ul>
  );
}

function EngineCard({
  id,
  question,
  first,
  chosen,
  busy,
  onUse,
}: {
  id: EngineId;
  question: Suggested;
  first: boolean;
  chosen: boolean;
  busy: boolean;
  onUse: () => void;
}) {
  const good = engineStrengths(id, question.answers);
  const notes = engineNotes(id, question).map(noteWords);
  const reasons = [
    good.genre && m.gameReasonGenre({ thing: GENRE_WORDS[good.genre]() }),
    ...good.features.map((feature) => m.gameReasonGenre({ thing: FEATURE_WORDS[feature]() })),
    good.targets.length > 0 &&
      m.gameReasonTargets({ places: good.targets.map(targetWord).join(", ") }),
    good.levelTools && m.gameReasonLevels(),
    good.easy && m.gameReasonEasy(),
  ].filter((reason) => typeof reason === "string");
  return (
    <article
      className="gm-game-engine"
      data-first={first ? "" : undefined}
      data-game-suggested={id}
    >
      <header>
        <h2>{engineNameOf(id)}</h2>
        {(chosen || first) && (
          <span className="gm-game-pick">{chosen ? m.gameEngineChosen() : m.gameMyPick()}</span>
        )}
      </header>
      <ul>
        {reasons.slice(0, 4).map((reason) => (
          <li key={reason}>
            <CheckMark result="passed" />
            {reason}
          </li>
        ))}
        {[...(good.slowToLearn ? [m.gameReasonSlow()] : []), ...notes].map((note) => (
          <li key={note} data-note="">
            <span className="gm-game-dash" aria-hidden="true" />
            {note}
          </li>
        ))}
      </ul>
      <Button variant={first ? "primary" : "secondary"} size="lg" disabled={busy} onClick={onUse}>
        {m.gameEngineUse({ engine: engineNameOf(id) })}
      </Button>
    </article>
  );
}

function OtherEngine({ busy }: { busy: boolean }) {
  const [name, setName] = useState("");
  const talking = useTalking();
  const id = useId();
  const ready = name.trim() !== "" && fits(name, 80) && !talking;
  return (
    <form
      className="gm-game-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) void chooseEngine(engineNamed(name));
      }}
    >
      <label htmlFor={id}>{m.gameEngineOtherLabel()}</label>
      <TextBox id={id} marker="engine" single value={name} max={80} autoFocus onChange={setName} />
      <Button type="submit" size="lg" disabled={!ready} pending={busy}>
        {m.gameContinue()}
      </Button>
    </form>
  );
}
