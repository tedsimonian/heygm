import * as m from "@shared/i18n/messages.generated";
import { PLUGIN_TEXT_MAX } from "@shared/pluginText";
import type { PluginAddAnswer } from "@shared/runbooks";
import { type FormEvent, useId, useState } from "react";
import { Button, Input } from "../design";
import { ROW_GAP, SettingRow } from "./settingRows";

/**
 * Settings → Runbooks' add box (docs/runbooks.md, "Adding and removing"):
 * an address or a folder, checked by the same installer the first mate
 * asks. It adds nothing itself: the card it puts up on Home does, on the
 * person's click.
 */
export function PluginAdd() {
  const [typed, setTyped] = useState("");
  const [checking, setChecking] = useState(false);
  const [said, setSaid] = useState<{ words: string; bad: boolean } | null>(null);
  const ids = useId();
  const check = async (event: FormEvent) => {
    event.preventDefault();
    if (!typed.trim() || checking) return;
    setChecking(true);
    setSaid(null);
    try {
      const answer = await window.heygm.settings.addPlugin(typed);
      const bad = answer.state === "unread" || answer.state === "not-added";
      setSaid({ words: answerWords(answer), bad });
      if (!bad) setTyped("");
    } catch (error) {
      setSaid({ words: error instanceof Error ? error.message : String(error), bad: true });
    } finally {
      setChecking(false);
    }
  };
  return (
    <SettingRow
      id="runbooks-add"
      title={m.settingsPluginsAdd()}
      description={m.settingsPluginsAddHelp()}
      control={null}
      below={
        <form
          data-plugin-add=""
          onSubmit={(event) => void check(event)}
          style={{ display: "grid", gap: ROW_GAP, flexBasis: "100%" }}
        >
          <div style={{ display: "flex", gap: ROW_GAP, alignItems: "center" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <Input
                aria-label={m.settingsPluginsAddField()}
                aria-describedby={`${ids}-said`}
                // i18n-exempt: a sample address, not words
                placeholder="https://github.com/ndragun92/gamedev-craft"
                maxLength={PLUGIN_TEXT_MAX}
                spellCheck={false}
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
              />
            </div>
            <Button type="submit" pending={checking} disabled={checking || !typed.trim()}>
              {m.settingsPluginsAddButton()}
            </Button>
          </div>
          <div
            id={`${ids}-said`}
            role="status"
            style={{
              fontSize: "var(--text-sm)",
              color: said?.bad ? "var(--danger)" : "var(--fg-2)",
              overflowWrap: "anywhere",
            }}
          >
            {said?.words}
          </div>
        </form>
      }
    />
  );
}

function answerWords(answer: PluginAddAnswer): string {
  switch (answer.state) {
    case "asked":
      return m.settingsPluginsAsked();
    case "updated":
      return m.settingsPluginsUpdated();
    case "unread":
      return m.settingsPluginsUnread();
    case "not-added":
      return m.settingsPluginsNotAdded({ reason: answer.reason });
  }
}
