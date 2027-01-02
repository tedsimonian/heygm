import { APPROVAL_MODES, type ApprovalMode, type StudioActionsView } from "@shared/approvalMode";
import * as m from "@shared/i18n/messages.generated";
import { useCallback, useEffect, useState } from "react";
import { GM_SELECT_STYLE } from "./GeneralTab";
import { InfoMark } from "./InfoMark";
import { PolicyLockedLine, useManagedPolicy } from "./policyLock";
import { SETTINGS_QUIET_TEXT, SettingRow } from "./settingRows";
import { approvalModeDoes, approvalModeWords } from "./studioActionsWords";

/**
 * Settings → General's Studio actions (docs/managed-policy.md, "Approval
 * modes"): how much the studio does without the person's yes, for everyone,
 * Full access by default (the person's answer "everyone-full"). A mode the
 * administrator's policy does not allow is offered but cannot be picked,
 * the organization's line names where it is set, and the row says the mode
 * the studio runs under when the pick is not allowed. A window controlling a
 * home without the setting shows no row.
 */
export function StudioActionsRow() {
  const policy = useManagedPolicy();
  const [view, setView] = useState<StudioActionsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Read again whenever the policy changes, so what it allows shows at once.
  // biome-ignore lint/correctness/useExhaustiveDependencies: policy is the trigger, not an input.
  useEffect(() => {
    let live = true;
    void window.heygm.settings
      .getStudioActions()
      .then((read) => {
        if (live) setView(read);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [policy]);

  const pick = useCallback((mode: ApprovalMode) => {
    setSaving(true);
    setError(null);
    void window.heygm.settings
      .setStudioActions(mode)
      .then(setView)
      .catch((caught: unknown) =>
        setError(caught instanceof Error ? caught.message : String(caught)),
      )
      .finally(() => setSaving(false));
  }, []);

  if (!view) return null;
  const limited = view.allowed.length < APPROVAL_MODES.length;
  return (
    <SettingRow
      id="studio-actions"
      error={error}
      title={m.settingsStudioActions()}
      titleTag={<InfoMark words={m.settingsStudioActionsDescription()} />}
      description={approvalModeDoes(view.pick)}
      detail={
        view.mode !== view.pick || limited ? (
          <div style={{ fontSize: "var(--text-sm)", color: SETTINGS_QUIET_TEXT }}>
            {view.mode !== view.pick ? (
              <span data-studio-actions-runs={view.mode} style={{ display: "block" }}>
                {m.settingsStudioActionsRunsAs({ mode: approvalModeWords(view.mode) })}
              </span>
            ) : null}
            {limited ? <PolicyLockedLine policy={policy} policyKey="allowedApprovalModes" /> : null}
          </div>
        ) : null
      }
      control={
        <select
          aria-label={m.settingsStudioActions()}
          value={view.pick}
          disabled={saving}
          onChange={(event) => pick(event.target.value as ApprovalMode)}
          style={GM_SELECT_STYLE}
        >
          {APPROVAL_MODES.map((mode) => (
            <option key={mode} value={mode} disabled={!view.allowed.includes(mode)}>
              {approvalModeWords(mode)}
            </option>
          ))}
        </select>
      }
    />
  );
}
