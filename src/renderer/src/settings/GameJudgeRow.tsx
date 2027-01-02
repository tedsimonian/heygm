import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { usePlaytest } from "../app/usePlaytest";
import { Switch } from "../design";
import { SettingRow } from "./settingRows";

/** Whether a second AI holds each version of a game against the person's vision (docs/game-judge.md). */
export function GameJudgeRow() {
  const [view, setView] = usePlaytest();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // An older home has no judge to turn off.
  if (view?.judge === undefined) return null;
  const choose = (on: boolean) => {
    setBusy(true);
    setFailed(false);
    void window.heygm.playtest
      .judge(on)
      .then(setView)
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };
  return (
    <SettingRow
      id="game-judge"
      title={m.playtestJudge()}
      description={m.playtestJudgeNote()}
      error={failed ? m.playtestError() : null}
      control={
        <Switch
          checked={view.judge}
          disabled={busy}
          aria-label={m.playtestJudge()}
          onChange={choose}
        />
      }
    />
  );
}
