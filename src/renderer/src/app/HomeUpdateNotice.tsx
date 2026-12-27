import type { HomeUpdate } from "@shared/homeUpdate";
import * as m from "@shared/i18n/messages.generated";
import { useEffect } from "react";
import { Button, MicroLabel } from "../design";
import { useMinute } from "../design/core/useMinute";
import type { ViewMac } from "../devices/viewWords";
import {
  homeChannelName,
  homeFollowerView,
  homeNoticeParts,
  homeUpdateUnderWay,
  homeUpdateView,
} from "../settings/homeUpdateWords";
import {
  askHomeUpdate,
  checkHomeUpdate,
  heardHomeUpdate,
  installHomeVersion,
  readHomeUpdate,
  useFollowersMoving,
  useHomeUpdateState,
} from "./homeUpdateState";
import { useShellStore } from "./store";
import { UpdateChip, type UpdateMood, UpdateTrayBody } from "./UpdateTray";
import { setUpdateNoticeOpen as setOpen, useUpdateState } from "./updateState";

/** How often the notice reads the first mate's computer's update while nothing moves: as the quiet notice reads its own. */
const READ_EVERY_MS = 60 * 60 * 1000;

/**
 * The top-right update notice on a window that controls another
 * (INF-14651's plan): it shows the first mate's computer's update, the
 * same line and buttons as its row in Settings → General, and this
 * computer's own step only when it needs the person. Update opens that row,
 * which reads that computer again and asks first.
 */
export function HomeUpdateIndicator({ mac }: { mac: ViewMac }) {
  const update = useHomeUpdateState((state) => state.update);
  const checking = useHomeUpdateState((state) => state.checking);
  const checkFailed = useHomeUpdateState((state) => state.checkFailed);
  const open = useUpdateState((state) => state.noticeOpen);
  const now = useMinute();
  const inReach = mac.contact === "in-reach";

  useEffect(() => {
    if (!inReach) return;
    void readHomeUpdate();
    const interval = setInterval(() => void readHomeUpdate(), READ_EVERY_MS);
    return () => clearInterval(interval);
  }, [inReach]);

  useFollowersMoving();

  const view = update
    ? homeUpdateView(update, {
        name: mac.name,
        inReach,
        checks: mac.homeUpdateChecks === true,
        checking,
        checkFailed,
        now,
      })
    : null;
  const { home: homeWaits, here } = homeNoticeParts(update, inReach);
  const shown = homeWaits || here !== null;

  useEffect(() => {
    if (!shown && open) setOpen(false);
  }, [shown, open]);

  if (!shown || !update || !view) return null;
  const name = mac.name;
  const toRow = () => {
    setOpen(false);
    useShellStore.setState({ view: "settings", settingsSection: "general" });
    askHomeUpdate();
  };
  const hereSaid = here ? homeFollowerView(here, update, { name, inReach }) : null;

  const mood = homeWaits ? homeMood(update) : hereSaid?.tone === "danger" ? "stopped" : "new";
  const percent = homeWaits ? view.percent : undefined;
  const later = view.primary?.action === "later";
  const hereButton =
    hereSaid?.button && hereSaid.button.action !== "devices" ? hereSaid.button : null;

  return (
    <UpdateChip mood={mood} percent={percent} version={update.offered ?? update.version}>
      <UpdateTrayBody
        mood={mood}
        percent={percent}
        data-home-update-notice=""
        buttons={
          <>
            {homeWaits && view.primary && (
              <Button
                variant={later ? "secondary" : "primary"}
                onClick={() =>
                  later ? void window.heygm.update.home.later().then(heardHomeUpdate) : toRow()
                }
              >
                {view.primary.label}
              </Button>
            )}
            {hereButton && (
              <Button
                variant={homeWaits && view.primary ? "secondary" : "primary"}
                onClick={() => void installHomeVersion()}
              >
                {hereButton.label}
              </Button>
            )}
            {!later && (
              <Button variant="ghost" data-update-close="" onClick={() => setOpen(false)}>
                {mood === "getting" || mood === "installing"
                  ? m.shellUpdateBack()
                  : m.shellUpdateNotNow()}
              </Button>
            )}
          </>
        }
        details={
          homeWaits && (
            <>
              <MicroLabel>{`${name} · ${homeChannelName(update.channel)}`}</MicroLabel>
              {view.check && (
                <Button
                  variant="secondary"
                  disabled={view.check.disabled}
                  onClick={() => void checkHomeUpdate()}
                >
                  {view.check.label}
                </Button>
              )}
            </>
          )
        }
      >
        {homeWaits && (
          <p role="status" style={view.tone === "danger" ? { color: "var(--danger)" } : undefined}>
            {view.line}
          </p>
        )}
        {here && hereSaid && (
          <>
            {homeWaits && <MicroLabel>{here.name}</MicroLabel>}
            <p
              style={
                hereSaid.tone === "danger"
                  ? { color: "var(--danger)" }
                  : hereSaid.tone === "warn"
                    ? { color: "var(--warn)" }
                    : undefined
              }
            >
              {hereSaid.line}
            </p>
          </>
        )}
      </UpdateTrayBody>
    </UpdateChip>
  );
}

/** How the first mate's computer's update stands, as the word in the top bar says it. */
function homeMood(update: HomeUpdate): UpdateMood {
  if (update.step === "failed") return "stopped";
  if (!homeUpdateUnderWay(update)) return "new";
  return update.step === "starting" || update.step === "downloading" ? "getting" : "installing";
}
