import type { ClaudeStudioMode } from "@shared/claudeStudioMode";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useState } from "react";
import { useHereAs } from "../devices/useGmPlace";
import { ROW_GAP, SECTION_GAP, SETTINGS_QUIET_TEXT, SectionLabel, SettingRow } from "./settingRows";

/**
 * Settings -> General's rows on a Claude Code policy (docs/harness-policies.md,
 * "In Settings"): the mode such a policy on the GM's computer leaves
 * Claude helpers and a Claude GM there. Shown only when the policy
 * turns permission bypass off, as read-only rows: HeyGM works within the
 * policy and never loosens it, so a person changes nothing here.
 */

function ModeValue({ value, words }: { value: string; words: string }) {
  return (
    <span
      data-claude-policy-value={value}
      style={{ fontSize: "var(--text-sm)", color: "var(--fg-2)", whiteSpace: "nowrap" }}
    >
      {words}
    </span>
  );
}

export function ClaudePolicySection() {
  // The policy is the GM's computer's Claude Code's, so another computer's window names it.
  const here = useHereAs();
  const [mode, setMode] = useState<ClaudeStudioMode | null>(null);

  useEffect(() => {
    let live = true;
    void window.heygm.claudePolicy
      .get()
      .then((read) => {
        if (live) setMode(read);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  if (!mode || mode.studio === "bypass") return null;
  return (
    <section data-claude-policy-section="" style={{ marginTop: SECTION_GAP }}>
      <SectionLabel>{m.settingsClaudePolicyHeading()}</SectionLabel>
      <div
        style={{ fontSize: "var(--text-sm)", color: SETTINGS_QUIET_TEXT, marginBottom: ROW_GAP }}
      >
        {here(m.settingsClaudePolicyIntro())}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: ROW_GAP }}>
        <SettingRow
          id="claude-policy-studio"
          title={m.settingsClaudePolicyStudio()}
          description={
            mode.studio === "auto"
              ? m.settingsClaudePolicyStudioAuto()
              : m.settingsClaudePolicyStudioAskFirst()
          }
          control={
            <ModeValue
              value={mode.studio}
              words={
                mode.studio === "auto"
                  ? m.settingsClaudePolicyAutoMode()
                  : m.settingsClaudePolicyAskFirstMode()
              }
            />
          }
        />
        {mode.gm === "stopped" && (
          <SettingRow
            id="claude-policy-gm"
            title={m.settingsClaudePolicyGm()}
            description={m.settingsClaudePolicyGmStopped()}
            control={<ModeValue value="stopped" words={m.settingsClaudePolicyStopped()} />}
          />
        )}
      </div>
    </section>
  );
}
