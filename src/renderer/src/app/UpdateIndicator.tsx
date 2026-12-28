import * as m from "@shared/i18n/messages.generated";
import type { UpdateStatus } from "@shared/update";
import { updateWorded } from "@shared/updateWords";
import { useEffect } from "react";
import { Button, MicroLabel } from "../design";
import { useMinute } from "../design/core/useMinute";
import { HomeUpdateIndicator } from "./HomeUpdateNotice";
import { homeLeads } from "./homeUpdateState";
import { useShellStore } from "./store";
import { runUpdateStep, StepButton, UpdateCommand, UpdateStepText } from "./UpdateStepView";
import { UpdateChip, type UpdateMood, UpdateTrayBody } from "./UpdateTray";
import {
  followAskedUpdate,
  refreshUpdateStatus,
  setUpdateNoticeOpen as setOpen,
  useUpdateState,
} from "./updateState";
import {
  type UpdateStep,
  type UpdateStepAction,
  type UpdateStepPresses,
  updateStep,
} from "./updateStep";

const CHANNEL_LABEL: Record<UpdateStatus["channel"], () => string> = {
  stable: () => m.shellUpdateStable(),
  alpha: () => m.shellUpdateAlpha(),
};

const MOOD: Record<UpdateStep["state"], UpdateMood> = {
  current: "new",
  checking: "new",
  "check-failed": "new",
  available: "new",
  command: "new",
  downloading: "getting",
  saving: "installing",
  updating: "installing",
  resuming: "installing",
  ready: "ready",
  retry: "stopped",
  blocked: "stopped",
  unknown: "stopped",
};

/**
 * The quiet update word (docs/architecture.md section 10): polls the
 * installed channel's update target through main (at most every 4h there),
 * shows nothing when current, and otherwise says how the update stands in
 * the top bar until the person presses it. Its tray draws the same ladder as
 * the Version row in Settings (docs/alpha.md "Update channels"). Nothing
 * installs on its own, ever.
 */
export function UpdateIndicator() {
  const thisMac = useShellStore((s) => s.thisMac);
  // A window that controls another shows the first mate's computer's update (INF-14651's plan).
  if (homeLeads(thisMac)) return <HomeUpdateIndicator mac={thisMac} />;
  return <OwnUpdateIndicator />;
}

function OwnUpdateIndicator() {
  const { status, checking, busy, problem, later, noticeOpen: open } = useUpdateState();
  const now = useMinute();

  useEffect(() => {
    void refreshUpdateStatus();
    const interval = setInterval(
      () => {
        void refreshUpdateStatus();
      },
      60 * 60 * 1000,
    );
    // A paired phone or Mac started this computer's update: the notice opens and follows it.
    const unsubscribe = window.heygm.update.onAsked(() => followAskedUpdate());
    return () => {
      clearInterval(interval);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!status?.updateAvailable && open) setOpen(false);
  }, [status?.updateAvailable, open]);

  const presses = { checking, busy, problem, later };
  const step = updateStep(status, { ...presses, now });
  if (!status?.updateAvailable || !step) return null;
  return (
    <UpdateChip mood={MOOD[step.state]} percent={step.percent} version={status.latestVersion ?? ""}>
      <UpdatePanel status={status} presses={presses} now={now} />
    </UpdateChip>
  );
}

const NOTHING_PRESSED: Omit<UpdateStepPresses, "now"> = {
  checking: false,
  busy: false,
  problem: null,
  later: null,
};

/** The short line of an offer the app installs itself; every other step's own line is short. */
function offerLead(status: UpdateStatus, later: string | null): string | null {
  if (!status.install) return status.upgradeCommand ? m.updateRunCommand() : null;
  if (later !== null) return updateWorded(later);
  if (status.install.restarts) return m.shellUpdateLead();
  return status.install.asksPassword ? m.updateInstallAsksPassword() : m.updateInstallReplaces();
}

/**
 * The open tray's inside: where the update stands, one line, and the step's
 * main button beside Later. The channel, both versions, the release page and
 * Check for updates wait under Details. While the update saves the crew's
 * work it says whose running work it waits for and offers Update later
 * (docs/alpha.md, "Saving work before an update").
 */
export function UpdatePanel({
  status,
  presses = NOTHING_PRESSED,
  now = Date.now(),
  onAction = (action) => void runUpdateStep(action),
}: {
  status: UpdateStatus;
  presses?: Omit<UpdateStepPresses, "now">;
  now?: number;
  onAction?: (action: UpdateStepAction) => void;
}) {
  const step = updateStep(status, { ...presses, now });
  if (!step) return null;
  const mood = MOOD[step.state];
  const lead =
    step.state === "available" || step.state === "command"
      ? offerLead(status, presses.later)
      : step.state === "downloading"
        ? m.shellUpdateGettingLead()
        : null;
  const moving = mood === "getting" || mood === "installing";
  // An offer held back has no step of its own but another check, which waits under Details.
  const main = moving || step.primary.action === "check" ? null : step.primary;
  const check = [step.primary, step.secondary].find((button) => button?.action === "check");
  const said = <UpdateStepText step={step} strong bare onAction={onAction} />;
  return (
    <UpdateTrayBody
      mood={mood}
      percent={step.percent}
      data-update-channel={status.channel}
      buttons={
        <>
          {main && (
            <StepButton
              button={main}
              variant="primary"
              command={step.command}
              onAction={onAction}
            />
          )}
          {step.secondary?.action === "later" ? (
            <StepButton button={step.secondary} variant="secondary" onAction={onAction} />
          ) : (
            <Button
              variant={main ? "ghost" : "secondary"}
              data-update-close=""
              onClick={() => setOpen(false)}
            >
              {moving ? m.shellUpdateBack() : m.shellUpdateNotNow()}
            </Button>
          )}
        </>
      }
      details={
        <>
          <MicroLabel>
            {status.source
              ? m.shellUpdateSource({ branch: status.source.branch })
              : CHANNEL_LABEL[status.channel]()}
          </MicroLabel>
          {lead && said}
          <div data-update-installed="" style={{ fontSize: "var(--text-sm)" }}>
            {m.shellUpdateInstalled({ version: status.currentVersion })}
          </div>
          {check && <StepButton button={check} variant="secondary" onAction={onAction} />}
        </>
      }
    >
      {lead ? <p>{lead}</p> : said}
      {step.command && <UpdateCommand command={step.command} />}
      {status.askedFrom && (
        <p data-update-asked-from="">{m.viewHomeUpdateAskedFrom({ name: status.askedFrom })}</p>
      )}
    </UpdateTrayBody>
  );
}
