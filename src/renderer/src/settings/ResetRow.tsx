import { fileSizeWords } from "@shared/attachments";
import * as m from "@shared/i18n/messages.generated";
import { useState } from "react";
import { Button } from "../design";
import { AgreeDialog } from "../design/core/AgreeDialog";
import { SettingRow } from "./settingRows";

/**
 * Reset HeyGM, in Settings → General (docs/reset.md): Reset opens the box for
 * what cannot be undone (`AgreeDialog`), which says what goes and waits for
 * the typed words. Then the system's own confirmation (Touch ID, a password,
 * Windows Hello) follows; once given, the app quits, and its next start
 * wipes this computer's HeyGM and opens on the welcome screen.
 *
 * On a computer that controls another's GM, `home` names that
 * computer: the row resets it first, then this one (docs/reset.md, "From a
 * computer that controls the GM").
 */
export function ResetRow({ home }: { home?: string } = {}) {
  const [asking, setAsking] = useState(false);
  const [openTasks, setOpenTasks] = useState(0);
  const [openLinks, setOpenLinks] = useState(0);
  const [keptBytes, setKeptBytes] = useState(0);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ask = () => {
    setError(null);
    setAsking(true);
    void window.heygm.app
      .resetScope()
      .then(({ tasks, links }) => {
        setOpenTasks(tasks);
        setOpenLinks(links ?? 0);
      })
      .catch(() => {
        setOpenTasks(0);
        setOpenLinks(0);
      });
    // Kept working files live in HeyGM's own data, so a reset deletes them too.
    void window.heygm.retention
      .keptFiles()
      .then(({ bytes, tasks }) => setKeptBytes(tasks > 0 ? bytes : 0))
      .catch(() => setKeptBytes(0));
  };
  const confirm = () => {
    setResetting(true);
    void window.heygm.app.reset().then(
      ({ outcome }) => {
        if (outcome === "restarting") return;
        setResetting(false);
        // The system's own confirmation was not given, or the GM's
        // computer did not answer: nothing changed.
        if (outcome === "unreached" && home) {
          setAsking(false);
          setError(m.settingsGeneralResetUnreached({ home }));
          return;
        }
        setAsking(false);
      },
      (caught: unknown) => {
        setResetting(false);
        setAsking(false);
        setError(caught instanceof Error ? caught.message : String(caught));
      },
    );
  };

  return (
    <>
      <SettingRow
        id="reset-heygm"
        error={error}
        title={m.settingsGeneralReset()}
        description={
          home
            ? m.settingsGeneralResetDescriptionBoth({ home })
            : m.settingsGeneralResetDescription()
        }
        control={
          <Button variant="danger" onClick={ask}>
            {m.settingsGeneralResetButton()}
          </Button>
        }
      />
      {asking && (
        <AgreeDialog
          name="reset"
          title={
            home ? m.settingsGeneralResetQuestionBoth({ home }) : m.settingsGeneralResetQuestion()
          }
          lines={[
            home ? m.settingsGeneralResetDeletesBoth() : m.settingsGeneralResetDeletes(),
            ...(openLinks > 0 ? [m.settingsGeneralResetOpenLinks({ count: openLinks })] : []),
            ...(openTasks > 0 ? [m.settingsGeneralResetOpenTasks({ count: openTasks })] : []),
            ...(keptBytes > 0
              ? [m.settingsGeneralResetKeptFiles({ size: fileSizeWords(keptBytes) })]
              : []),
            m.settingsGeneralResetKeeps(),
          ]}
          act={m.settingsGeneralReset()}
          back={m.settingsGeneralResetKeep()}
          pending={resetting}
          pendingLabel={m.settingsGeneralResetting()}
          onAct={confirm}
          onClose={() => setAsking(false)}
        />
      )}
    </>
  );
}
