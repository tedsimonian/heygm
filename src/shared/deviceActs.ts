import type { DeviceRestartRoute } from "./deviceRestart";
import { type DeviceView, deviceRunsWork } from "./devices";
import { runsForAnotherGm } from "./sshConnection";

/**
 * Which of a computer's own acts Settings → Devices offers for it, read for
 * its row and for the GM's cards: the one that opens it
 * (`src/shared/handoverActions.ts`), so a card never sends the person to a
 * control the row does not show, and the one whose press keeps a copy there
 * (`offersStandby`, read by `src/core/orchestrator/settingPressWords.ts`).
 * `settling` is the row's own: a removal,
 * an update or a move under way there, which the GM's card reads
 * as the computer's removal alone. A computer that left for another
 * GM offers only Remove.
 */

/** Change address: a computer added by its address that this computer reaches over SSH. */
export function offersAddressChange(device: DeviceView, settling = false): boolean {
  return Boolean(device.ssh && device.remoteLogin) && !settling && !runsForAnotherGm(device.ssh);
}

/**
 * Whether a card may offer moving the GM to this computer, which its
 * Runs your GM switch starts (design skill
 * `components/devices/DevicesTab`, "Moving your GM"): one that runs
 * work, in reach, on this computer's version, and not settling.
 */
export function offersHomeMove(device: DeviceView, settling = false): boolean {
  return (
    device.inReach === true &&
    !settling &&
    !device.otherVersion &&
    device.removal === undefined &&
    !runsForAnotherGm(device.ssh)
  );
}

/**
 * Whether a card may offer keeping a copy on this computer, which its Can
 * run your GM switch turns on: one that runs work, keeps no copy yet
 * and is not being removed.
 */
export function offersStandby(device: DeviceView, keepsCopy: boolean): boolean {
  return device.removal === undefined && !keepsCopy && !runsForAnotherGm(device.ssh);
}

/**
 * How Restart reaches a computer that runs work (docs/devices.md,
 * "Restarting"): over this computer's SSH for a Mac or Linux computer added
 * by its address, which works even when its program is stuck, and otherwise
 * by an order over its connection, which works only while it answers. None
 * for a window-only Mac, a phone, or a computer that left for another
 * GM.
 */
export function restartRoute(device: DeviceView): DeviceRestartRoute | null {
  if (!deviceRunsWork(device.kind) || runsForAnotherGm(device.ssh)) return null;
  if (device.remoteLogin && device.system !== "windows") return "ssh";
  return device.inReach === true || device.otherVersion !== undefined ? "connection" : null;
}

/** Restart HeyGM: a route reaches it, and nothing settles it now. */
export function offersRestart(device: DeviceView, settling = false): boolean {
  return (
    restartRoute(device) !== null &&
    !settling &&
    device.removal === undefined &&
    device.carrying === undefined &&
    device.updating === undefined
  );
}
