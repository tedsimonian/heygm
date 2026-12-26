import type { EngineChoice } from "@shared/game/answers";
import { ENGINES } from "@shared/game/engineFacts";
import { isEngineId } from "@shared/game/engineRules";
import type { EngineHere, GameView } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "../design";
import type { HeadingRef } from "./GamePath";
import { askAbout, changeGame, step as stepBy, useGamePath } from "./gamePathStore";
import { QuestionHead } from "./Question";

/** Whether the chosen engine is on the computer, and how to get it (docs/game-path.md). */
export function EngineReady({ game, heading }: { game: GameView; heading: HeadingRef }) {
  const engine = game.journey.answers.engine;
  const [here, setHere] = useState<EngineHere | null>(null);
  const busy = useGamePath((s) => s.busy);
  const asked = useRef(0);
  const look = useCallback((choice: EngineChoice) => {
    const turn = ++asked.current;
    setHere(null);
    window.heygm.game
      .engineHere(choice)
      .catch((): EngineHere => ({ state: "unknown" }))
      .then((answer) => {
        if (asked.current === turn) setHere(answer);
      });
  }, []);
  // The engine by its content: a saved view brings an equal object anew.
  const key = JSON.stringify(engine);
  useEffect(() => {
    if (key) look(JSON.parse(key) as EngineChoice);
    return () => {
      asked.current++;
    };
  }, [key, look]);
  if (!engine || engine.kind === "none") return null;
  const facts = engine.kind === "listed" && isEngineId(engine.id) ? ENGINES[engine.id] : null;
  const name = facts?.name ?? (engine.kind === "other" ? engine.name : engine.id);
  const ready = here?.state === "found" || here?.state === "browser";
  const said = game.journey.answers.engineReady === true;
  const have = async () => {
    if (await changeGame({ set: { engineReady: true } })) stepBy(1);
  };
  const words =
    here === null
      ? m.gameReadyLooking()
      : {
          found: m.gameReadyFound,
          browser: m.gameReadyBrowser,
          missing: m.gameReadyMissing,
          unknown: m.gameReadyUnknown,
        }[here.state]();
  return (
    <>
      <QuestionHead title={m.gameReadyTitle({ engine: name })} why="" heading={heading} />
      <p className="fm-game-why" role="status" data-game-engine-here={here?.state ?? "looking"}>
        {words}
      </p>
      {here?.where && <p className="fm-game-small">{here.where}</p>}
      {engine.kind === "other" && <p className="fm-game-note">{m.gameReadyOther()}</p>}
      {here && !ready && (
        <div className="fm-game-row">
          {facts && (
            <Button
              variant="secondary"
              size="lg"
              onClick={() => void window.heygm.app.openExternal(facts.site)}
            >
              {m.gameReadyGet()}
            </Button>
          )}
          <Button
            variant="secondary"
            size="lg"
            onClick={() => askAbout(m.gameDraftInstall({ engine: name, name: game.journey.name }))}
          >
            {m.gameReadyTeach()}
          </Button>
          {here.state === "missing" && (
            <Button variant="secondary" size="lg" onClick={() => look(engine)}>
              {m.gameReadyAgain()}
            </Button>
          )}
        </div>
      )}
      <div className="fm-game-foot">
        <Button variant="ghost" size="lg" onClick={() => stepBy(-1)}>
          {m.gameBack()}
        </Button>
        <span className="fm-game-grow" />
        {!ready && !said && (
          <Button variant="secondary" size="lg" data-game-skip="" onClick={() => stepBy(1)}>
            {m.gameSkip()}
          </Button>
        )}
        <Button
          size="lg"
          disabled={here === null}
          pending={busy}
          data-game-continue=""
          onClick={() => void have()}
        >
          {ready || said ? m.gameContinue() : m.gameReadyHave()}
        </Button>
      </div>
    </>
  );
}
