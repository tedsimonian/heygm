import { formatUsd } from "@shared/costLimit";
import * as m from "@shared/i18n/messages.generated";
import {
  PAID_JOB_LIMIT_DEFAULT_USD,
  PAID_JOB_LIMIT_MAX_USD,
  type PaidJobLimit,
} from "@shared/paidJobs";
import { useEffect, useState } from "react";
import { Input, Switch } from "../design";
import { SettingRow } from "./settingRows";
import { useSettingSave } from "./useSettingSave";

/**
 * When a paid art, sound or voice job asks first (docs/game-assets.md, "Paid
 * jobs"): the amount above which one asks, which saves on Enter or when focus
 * leaves it, and whether every new 3D model asks whatever it costs.
 */
export function PaidJobLimitRows() {
  const save = useSettingSave(() => window.heygm.settings.getPaidJobLimit());
  useEffect(() => {
    void save.refresh();
  }, [save.refresh]);
  const limit = save.value;
  const saved = limit?.usd ?? PAID_JOB_LIMIT_DEFAULT_USD;
  const on = limit !== null && limit.usd !== null;
  const [draft, setDraft] = useState(String(saved));
  useEffect(() => setDraft(String(saved)), [saved]);
  const change = (part: Partial<PaidJobLimit>) => {
    if (!limit) return;
    void save.save(() => window.heygm.settings.setPaidJobLimit({ ...limit, ...part }));
  };
  const commit = () => {
    const usd = Number(draft);
    if (!Number.isFinite(usd) || usd <= 0 || usd > PAID_JOB_LIMIT_MAX_USD) {
      setDraft(String(saved));
      return;
    }
    if (usd !== saved) change({ usd });
  };
  return (
    <>
      <SettingRow
        id="paid-job-limit"
        error={save.error}
        title={m.settingsPaidJobLimitTitle()}
        description={
          limit?.usd === null
            ? m.settingsPaidJobLimitDescriptionOff()
            : m.settingsPaidJobLimitDescription({ limit: formatUsd(saved) })
        }
        control={
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            {on ? (
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ color: "var(--fg-3)", fontSize: "var(--text-sm)" }}>$</span>
                <Input
                  aria-label={m.settingsPaidJobLimitAmountLabel()}
                  type="number"
                  min={0.1}
                  step={0.5}
                  value={draft}
                  disabled={save.saving}
                  onChange={(event) => setDraft(event.target.value)}
                  onBlur={commit}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") commit();
                  }}
                  style={{ width: 90 }}
                />
              </span>
            ) : null}
            <Switch
              aria-label={m.settingsPaidJobLimitSwitchLabel()}
              checked={on}
              disabled={limit === null || save.saving}
              onChange={(checked) => change({ usd: checked ? PAID_JOB_LIMIT_DEFAULT_USD : null })}
            />
          </div>
        }
      />
      <SettingRow
        id="paid-job-models"
        title={m.settingsPaidJobModelsTitle()}
        description={m.settingsPaidJobModelsDescription()}
        control={
          <Switch
            aria-label={m.settingsPaidJobModelsTitle()}
            checked={limit?.everyModel ?? true}
            disabled={limit === null || save.saving}
            onChange={(everyModel) => change({ everyModel })}
          />
        }
      />
    </>
  );
}
