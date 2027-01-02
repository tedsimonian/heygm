import * as m from "@shared/i18n/messages.generated";
import { offeringKey, type SlotModelView } from "@shared/modelSlots";
import { catalogEntry, type SpeedOffer, speedOfferFor } from "@shared/providers";
import { SPEED_NAMES, type StudioSpeed } from "@shared/studioSpeed";
import { useEffect, useRef, useState } from "react";
import { focusWithRing } from "../design/focus";

/** Each provider's cost line, by the catalog message its speed offer names. */
const COST_LINES: Record<SpeedOffer["costMessage"], () => string> = {
  codex: () => m.settingsSpeedCostCodex(),
  grok: () => m.settingsSpeedCostGrok(),
};

/** One speed choice for the whole offering, never one for each intelligence level. */
export function SpeedControl({
  model,
  onSave,
}: {
  model: SlotModelView;
  onSave?: (key: string, speed: StudioSpeed) => Promise<boolean>;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const select = useRef<HTMLSelectElement>(null);
  const restore = useRef(false);
  useEffect(() => {
    if (!saving && restore.current) {
      restore.current = false;
      if (select.current) focusWithRing(select.current);
    }
  }, [saving]);
  const offer = speedOfferFor(model.provider);
  if (!offer) return null;
  const provider = catalogEntry(model.provider)?.name ?? model.providerLabel;
  const chosen = model.speed ?? "standard";
  const offered = model.speeds;
  const speeds: StudioSpeed[] = ["standard", ...offer.speeds];
  const save = async (speed: StudioSpeed) => {
    if (saving) return;
    restore.current = document.activeElement === select.current;
    setSaving(true);
    setError(false);
    try {
      setError(!(await onSave?.(offeringKey(model), speed)));
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="gm-models-speed">
      <label>
        <span>{m.settingsSpeedStudioSpeed()}</span>
        <select
          ref={select}
          aria-label={m.settingsSpeedLabel({ model: model.label })}
          aria-busy={saving}
          disabled={saving}
          value={chosen}
          onChange={(event) => void save(event.currentTarget.value as StudioSpeed)}
        >
          {speeds.map((speed) => (
            <option
              key={speed}
              value={speed}
              disabled={speed !== "standard" && !offered?.includes(speed)}
            >
              {speed !== "standard" && !offered?.includes(speed)
                ? chosen === speed
                  ? m.settingsSpeedSavedUnavailable({ speed: SPEED_NAMES[speed] })
                  : m.settingsSpeedUnavailable({ speed: SPEED_NAMES[speed] })
                : SPEED_NAMES[speed]}
            </option>
          ))}
        </select>
      </label>
      <p>{COST_LINES[offer.costMessage]()}</p>
      <p>{m.settingsSpeedScope()}</p>
      <p>
        {offer.availability === "replies"
          ? model.servedSpeed
            ? m.settingsSpeedLastServed({ provider, speed: SPEED_NAMES[model.servedSpeed] })
            : m.settingsSpeedRepliesUnknown({ provider })
          : offered
            ? m.settingsSpeedShared()
            : m.settingsSpeedUnknown()}
      </p>
      {error && <p role="alert">{m.settingsSpeedSaveFailed()}</p>}
    </div>
  );
}
