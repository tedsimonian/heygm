import { setupPage } from "@shared/engineSetup";
import { engineNameOf, engineToolOf, isEngineId } from "@shared/engines";
import type { GameView } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import type { PlaytestView } from "@shared/playtest";
import { useState } from "react";
import { EngineSetup } from "../app/EngineSetup";
import { useShellStore } from "../app/store";
import { usePlaytest } from "../app/usePlaytest";
import { Button } from "../design";
import { isView } from "../devices/viewWords";
import type { HeadingRef } from "./GamePath";
import { askAbout, changeGame, step as stepBy, useGamePath } from "./gamePathStore";
import { QuestionHead } from "./Question";

const WORDS = {
  found: m.gameReadyFound,
  browser: m.gameReadyBrowser,
  missing: m.gameReadyMissing,
  "not-checked": m.gameReadyAsk,
  unknown: m.gameReadyUnknown,
};

/**
 * Whether the chosen engine is on the computer, and how to get it
 * (docs/game-path.md). The app's one engine check answers (docs/playtest.md),
 * so nothing is looked for before the person says yes.
 */
export function EngineReady({ game, heading }: { game: GameView; heading: HeadingRef }) {
  const engine = game.journey.answers.engine;
  const [view, setView] = usePlaytest();
  const [looking, setLooking] = useState(false);
  const [failed, setFailed] = useState(false);
  const busy = useGamePath((s) => s.busy);
  // A folder on another computer cannot be picked from this one.
  const remote = useShellStore((s) => isView(s.thisMac));
  if (!engine || engine.kind === "none") return null;
  const id = engine.kind === "listed" && isEngineId(engine.id) ? engine.id : null;
  const name = id ? engineNameOf(id) : engine.kind === "other" ? engine.name : engine.id;
  const here = id ? view?.engines.find((one) => one.id === id) : undefined;
  const state = here?.state ?? "unknown";
  const tool = id ? engineToolOf(id) : undefined;
  const guided = id !== null && state === "missing" && view?.system != null;
  const ready = state === "found" || state === "browser";
  const said = game.journey.answers.engineReady === true;
  const have = async () => {
    if (await changeGame({ set: { engineReady: true } })) stepBy(1);
  };
  const ask = (work: () => Promise<PlaytestView | null>) => {
    setLooking(true);
    setFailed(false);
    void work()
      .then((next) => next && setView(next))
      .catch(() => setFailed(true))
      .finally(() => setLooking(false));
  };
  const api = window.heygm.playtest;
  return (
    <>
      <QuestionHead title={m.gameReadyTitle({ engine: name })} why="" heading={heading} />
      <p className="fm-game-why" role="status" data-game-engine-here={looking ? "looking" : state}>
        {looking ? m.gameReadyLooking() : WORDS[state]()}
      </p>
      {here?.path && <p className="fm-game-small">{here.path}</p>}
      {tool && <p className="fm-game-small">{m.gameReadyNeeds({ engine: name, tool })}</p>}
      {engine.kind === "other" && <p className="fm-game-note">{m.gameReadyOther()}</p>}
      {here && state === "missing" && view && (
        <EngineSetup
          engine={here}
          system={view.system}
          remote={remote}
          buttons={{ get: m.gameReadyGet(), again: m.gameReadyAgain() }}
        />
      )}
      {failed && (
        <p role="alert" className="fm-game-error">
          {m.playtestError()}
        </p>
      )}
      {!ready && (
        <div className="fm-game-row">
          {(state === "not-checked" || state === "missing") && (
            <Button
              variant={state === "missing" ? "secondary" : undefined}
              size="lg"
              pending={looking}
              data-game-look=""
              onClick={() => ask(() => api.look(true))}
            >
              {state === "missing" ? m.gameReadyAgain() : m.gameReadyLook()}
            </Button>
          )}
          {here && state === "missing" && !remote && (
            <Button
              variant="secondary"
              size="lg"
              disabled={looking}
              onClick={() =>
                ask(async () => {
                  const folder = await window.heygm.app.chooseFolder();
                  return folder ? api.place(here.id, folder) : null;
                })
              }
            >
              {m.playtestChooseFolder()}
            </Button>
          )}
          {here && (
            <Button
              variant="secondary"
              size="lg"
              onClick={() =>
                void window.heygm.app.openExternal(setupPage(here.id, view?.system ?? null))
              }
            >
              {m.gameReadyGet()}
            </Button>
          )}
          <Button
            variant="secondary"
            size="lg"
            onClick={() => askAbout(m.gameDraftInstall({ engine: name, name: game.journey.name }))}
          >
            {guided ? m.gameReadyStuck() : m.gameReadyTeach()}
          </Button>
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
          disabled={looking}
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
