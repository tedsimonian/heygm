import { ANDROID_PAGE, androidSteps, setupPage } from "@shared/engineSetup";
import type { EngineHere } from "@shared/engines";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { PlaytestResult, PlaytestView } from "@shared/playtest";
import { useState } from "react";
import { EngineSetup, SetupSteps } from "../app/EngineSetup";
import { useShellStore } from "../app/store";
import { usePlaytest } from "../app/usePlaytest";
import { Button, Switch } from "../design";
import { isView } from "../devices/viewWords";
import { ROW_GAP, SECTION_GAP, SectionLabel, SettingRow } from "./settingRows";

const RESULT_WORDS: Record<PlaytestResult, () => string> = {
  passed: m.playtestPassed,
  failed: m.playtestFailed,
  "could-not-tell": m.playtestCouldNotTell,
  "not-tested": m.playtestNotTested,
};
const LATEST_SHOWN = 5;

/**
 * Game tests in Settings → General (docs/playtest.md): the person's yes to
 * looking for engines, what was found and where to get what was not, the
 * games tested without asking, and the newest results.
 */
export function PlaytestSection() {
  const remote = useShellStore((s) => isView(s.thisMac));
  const [view, setView] = usePlaytest();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!view) return null;
  const ask = (work: () => Promise<PlaytestView | null>) => {
    setBusy(true);
    setFailed(false);
    void work()
      .then((next) => next && setView(next))
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };
  const api = window.heygm.playtest;
  const found = view.engines.filter((engine) => engine.state === "found");
  const missing = view.engines.filter((engine) => engine.state === "missing");
  const engineButtons = (engine: EngineHere) => (
    <div style={{ display: "flex", gap: "var(--space-2)" }}>
      <Button
        variant="ghost"
        size="sm"
        aria-label={m.playtestGetLabel({ engine: engine.name })}
        onClick={() => void window.heygm.app.openExternal(setupPage(engine.id, view.system))}
      >
        {m.playtestGet()}
      </Button>
      {/* A folder on another computer cannot be picked from this one. */}
      {!remote && (
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          aria-label={m.playtestChooseLabel({ engine: engine.name })}
          onClick={() =>
            ask(async () => {
              const folder = await window.heygm.app.chooseFolder();
              return folder ? api.place(engine.id, folder) : null;
            })
          }
        >
          {m.playtestChooseFolder()}
        </Button>
      )}
    </div>
  );
  return (
    <section style={{ marginTop: SECTION_GAP }} aria-label={m.playtestSection()}>
      <SectionLabel>{m.playtestSection()}</SectionLabel>
      <div style={{ display: "grid", gap: ROW_GAP }}>
        <SettingRow
          id="playtest"
          title={m.playtestLook()}
          description={m.playtestLookNote()}
          error={failed ? m.playtestError() : null}
          control={
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
              {view.mayLook && (
                <Button
                  variant="ghost"
                  size="sm"
                  pending={busy}
                  pendingLabel={m.playtestLooking()}
                  onClick={() => ask(() => api.look(true))}
                >
                  {m.playtestLookAgain()}
                </Button>
              )}
              <Switch
                checked={view.mayLook}
                disabled={busy}
                aria-label={m.playtestLook()}
                onChange={(may) => ask(() => api.look(may))}
              />
            </div>
          }
        />
        {found.map((engine) => (
          <SettingRow
            key={engine.id}
            id="playtest-engine"
            title={engine.name}
            description={engine.path}
            control={
              <span style={{ color: "var(--fg-2)", fontSize: "var(--text-sm)" }}>
                {engine.version ?? m.playtestInstalled()}
              </span>
            }
          />
        ))}
        {view.linuxScreen === "missing" && (
          <SettingRow
            id="playtest-screen"
            title={m.playtestScreen()}
            description={m.playtestScreenNote()}
            control={
              <span style={{ color: "var(--fg-3)", fontSize: "var(--text-sm)" }}>
                {m.playtestMissing()}
              </span>
            }
          />
        )}
        {view.android && (
          <SettingRow
            id="playtest-android"
            title={m.playtestAndroid()}
            description={
              <>
                {m.playtestAndroidNote()}
                {view.android !== "found" && (
                  <details style={{ marginTop: "var(--space-1)" }}>
                    <summary
                      style={{ cursor: "pointer" }}
                      aria-label={m.playtestHowLabel({ engine: m.playtestAndroid() })}
                    >
                      {m.playtestHow()}
                    </summary>
                    <div style={{ marginTop: "var(--space-2)" }}>
                      <SetupSteps
                        id="android"
                        name={m.playtestAndroid()}
                        steps={androidSteps(view.android)}
                        remote={remote}
                        buttons={{ get: m.playtestGet(), again: m.playtestLookAgain() }}
                      />
                    </div>
                  </details>
                )}
              </>
            }
            control={
              view.android === "missing" ? (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={m.playtestGetLabel({ engine: m.playtestAndroid() })}
                  onClick={() => void window.heygm.app.openExternal(ANDROID_PAGE)}
                >
                  {m.playtestGet()}
                </Button>
              ) : (
                <span style={{ color: "var(--fg-2)", fontSize: "var(--text-sm)" }}>
                  {view.android === "found" ? m.playtestInstalled() : m.playtestAndroidNoPhone()}
                </span>
              )
            }
          />
        )}
        {missing.length > 0 && (
          <details>
            <summary style={{ cursor: "pointer", color: "var(--fg-2)", padding: "var(--space-1)" }}>
              {m.playtestMissingCount({ count: formatNumber(missing.length) })}
            </summary>
            <div style={{ display: "grid", gap: ROW_GAP, marginTop: ROW_GAP }}>
              {missing.map((engine) => (
                <SettingRow
                  key={engine.id}
                  id="playtest-engine"
                  title={engine.name}
                  description={
                    view.system && (
                      <details>
                        <summary
                          style={{ cursor: "pointer" }}
                          aria-label={m.playtestHowLabel({ engine: engine.name })}
                        >
                          {m.playtestHow()}
                        </summary>
                        <div style={{ marginTop: "var(--space-2)" }}>
                          <EngineSetup
                            engine={engine}
                            system={view.system}
                            remote={remote}
                            buttons={{ get: m.playtestGet(), again: m.playtestLookAgain() }}
                          />
                        </div>
                      </details>
                    )
                  }
                  control={engineButtons(engine)}
                />
              ))}
            </div>
          </details>
        )}
        {view.games.map((game) => (
          <SettingRow
            key={game.id}
            id="playtest-game"
            title={game.name}
            description={m.playtestAllowed()}
            control={
              <Button
                variant="ghost"
                size="sm"
                disabled={busy}
                aria-label={m.playtestAskAgainLabel({ game: game.name })}
                onClick={() => ask(() => api.forget(game.id))}
              >
                {m.playtestAskAgain()}
              </Button>
            }
          />
        ))}
        {view.runs.length > 0 && (
          <SettingRow
            id="playtest-latest"
            title={m.playtestLatest()}
            description={
              <ul style={{ margin: 0, padding: 0, listStyle: "none" }}>
                {view.runs.slice(0, LATEST_SHOWN).map((run) => (
                  <li key={run.id} style={{ marginTop: "var(--space-1)" }}>
                    <strong>{run.game.name}</strong> · {RESULT_WORDS[run.result]()}
                  </li>
                ))}
              </ul>
            }
            control={null}
          />
        )}
      </div>
    </section>
  );
}
