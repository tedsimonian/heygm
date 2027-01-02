import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { usePicturesWanted, wantPictures } from "../app/work/gameDiaries";
import { Switch } from "../design";
import { SettingRow } from "./settingRows";

/** Whether HeyGM takes screenshots of a game while it is built (docs/game-path.md, "The picture diary"). */
export function GamePicturesRow() {
  const wanted = usePicturesWanted();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (wanted === undefined) return null;
  const choose = (on: boolean) => {
    setBusy(true);
    setFailed(false);
    void wantPictures(on)
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };
  return (
    <SettingRow
      id="game-pictures"
      title={m.gameShotsSetting()}
      description={m.gameShotsSettingNote()}
      error={failed ? m.gameSaveFailed() : null}
      control={
        <Switch
          checked={wanted === true}
          disabled={busy}
          aria-label={m.gameShotsSetting()}
          onChange={choose}
        />
      }
    />
  );
}
