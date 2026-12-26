import * as m from "@shared/i18n/messages.generated";
import type { PlaytestAnswer, PlaytestView } from "@shared/playtest";
import { useState } from "react";
import { ConsentDialog } from "../design/core/ConsentDialog";
import { usePlaytest } from "./usePlaytest";

/**
 * The person's yes before a game runs on their computer (docs/playtest.md,
 * "Permission"): it shows over everything while a test waits for it. Focus
 * starts on the box or Not now, so Enter alone never agrees, and Escape and
 * Not now both refuse this one test.
 */
export function PlaytestAskSheet() {
  const [view, setView] = usePlaytest();
  const ask = view?.asks[0];
  if (!ask) return null;
  return <PlaytestAsk key={ask.id} ask={ask} onView={setView} />;
}

function PlaytestAsk({
  ask,
  onView,
}: {
  ask: PlaytestView["asks"][number];
  onView: (view: PlaytestView) => void;
}) {
  const [always, setAlways] = useState(false);
  const [failed, setFailed] = useState(false);
  const answer = (said: PlaytestAnswer) => {
    setFailed(false);
    void window.heygm.playtest
      .answer(ask.id, said)
      .then(onView)
      .catch(() => setFailed(true));
  };
  return (
    <div data-playtest-ask={ask.id}>
      <ConsentDialog
        title={m.playtestAskTitle({ game: ask.game.name })}
        facts={[
          [m.playtestAskWhat(), m.playtestAskWhatText()],
          [m.playtestAskWork(), m.playtestAskWorkText()],
        ]}
        act={m.playtestAskAct()}
        onAct={() => answer(always ? "always" : "once")}
        onClose={() => answer("no")}
      >
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "var(--space-2)",
            color: "var(--fg-2)",
            fontSize: "var(--text-sm)",
          }}
        >
          <input
            type="checkbox"
            checked={always}
            onChange={(event) => setAlways(event.target.checked)}
          />
          {m.playtestAskAlways()}
        </label>
        {failed && (
          <p role="alert" style={{ margin: 0, color: "var(--danger)", fontSize: "var(--text-sm)" }}>
            {m.playtestError()}
          </p>
        )}
      </ConsentDialog>
    </div>
  );
}
