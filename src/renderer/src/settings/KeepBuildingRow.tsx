import type { GameMemory } from "@shared/game/pastChoices";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useState } from "react";
import { Switch } from "../design";
import { SettingRow } from "./settingRows";

/** Whether a new game's plan opens with Keep building picked (docs/game-path.md, "Keep building"). */
export function KeepBuildingRow() {
  const [memory, setMemory] = useState<GameMemory | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void window.heygm.game.memory().then(setMemory, () => {});
  }, []);
  if (!memory) return null;
  const choose = (keepBuilding: boolean) => {
    setBusy(true);
    setFailed(false);
    void window.heygm.game
      .remember({ keepBuilding })
      .then(setMemory)
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };
  return (
    <SettingRow
      id="keep-building"
      title={m.gameKeepDefault()}
      description={m.gameKeepDefaultNote()}
      error={failed ? m.gameSaveFailed() : null}
      control={
        <Switch
          checked={memory.keepBuilding === true}
          disabled={busy}
          aria-label={m.gameKeepDefault()}
          onChange={choose}
        />
      }
    />
  );
}
