import { z } from "zod";
import { type AbilityFixed, fixedFor, kindHasWork } from "./deviceAbilities";
import { type DeviceView, isPhone } from "./devices";
import { runsForAnotherGm } from "./sshConnection";

/**
 * The four switches each computer's row shows (docs/devices.md, "What a
 * computer can do"): Can control your GM and Can take work, which
 * `deviceAbilities.ts` keeps, then Can run your GM, which is the
 * live copy the GM keeps there (`devices/standbys.json`), and Runs
 * your GM, which is where the GM runs now. Runs is on for
 * exactly one computer, and that computer has Can run and Can control on.
 * This file is the one rule Settings, to know what a click does, the move,
 * to know what the computer it leaves keeps (`leaveBehind`), and a window's
 * Take over (`ViewTakeOver.offer`) read.
 */

export type GmRole = "control" | "work" | "run" | "runs";

/** The four switches of one computer, as on or off. */
export type RoleSwitches = Record<GmRole, boolean>;

/**
 * What the computer a move leaves keeps on (docs/devices.md, "Moving the
 * GM"): it keeps taking work, and keeps Can control and Can run
 * unless the person turned that one off there to start the move.
 */
export const moveLeaveSchema = z.strictObject({ control: z.boolean(), run: z.boolean() });
export type MoveLeave = z.infer<typeof moveLeaveSchema>;

/** A move the person started with Runs on another computer: the one it leaves keeps both. */
export const KEEP_BOTH: MoveLeave = { control: true, run: true };

/**
 * What one click on a switch does (design skill `components/devices/DevicesTab`,
 * "What it can do"):
 *
 * - `turn`: the switch turns in place, as any switch of a computer that
 *   does not run the GM does.
 * - `move`: Runs turned on for another computer is a move there, with its
 *   Ready list; once the GM runs there that computer has every
 *   switch on, and the computer it left keeps what `leave` says.
 * - `ask-where`: on the computer that runs the GM, turning off Runs,
 *   Can run or Can control asks which computer the GM moves to,
 *   and the move leaves that one switch off there.
 * - `none`: nothing to turn, such as Runs turned off where it is already off
 *   or Can take work on the computer that runs the GM, which part 1
 *   fixed on.
 */
export type SwitchStep =
  | { kind: "turn"; role: Exclude<GmRole, "runs">; on: boolean }
  | { kind: "move"; to: string; leave: MoveLeave }
  | { kind: "ask-where"; leave: MoveLeave }
  | { kind: "none" };

export function switchStep(
  computer: { id: string; runs: boolean },
  role: GmRole,
  on: boolean,
): SwitchStep {
  if (computer.runs) {
    if (on || role === "work") return { kind: "none" };
    return { kind: "ask-where", leave: { control: role !== "control", run: role !== "run" } };
  }
  if (role === "runs")
    return on ? { kind: "move", to: computer.id, leave: KEEP_BOTH } : { kind: "none" };
  return { kind: "turn", role, on };
}

/**
 * The switches of the computer a move or a takeover left, once the
 * GM runs elsewhere: it keeps taking work, and Can control and Can run as
 * `leave` says. An old home that returns after a takeover keeps both, as a
 * computer that runs work and keeps a copy from then on.
 */
export function leftBehind(leave: MoveLeave): RoleSwitches {
  return { control: leave.control, work: true, run: leave.run, runs: false };
}

/**
 * Whether turning `role` off on a computer that does not run the GM
 * leaves it none of Can control, Can take work and Can run, which Settings
 * asks to remove it instead (docs/devices.md, "What a computer can do"); the
 * GM's computer answers the same for the first two (`abilityChange`).
 */
export function lastSwitch(
  roles: Pick<RoleSwitches, "control" | "work" | "run">,
  role: GmRole,
): boolean {
  if (role === "runs") return false;
  const left = { ...roles, [role]: false };
  return !left.control && !left.work && !left.run;
}

/**
 * Why Can run your GM cannot turn on a computer, or undefined when
 * it can: only a computer with the part that runs work keeps a copy, and a
 * computer that left for another GM keeps none of this one.
 */
export function runFixedFor(
  device: Pick<DeviceView, "kind" | "system" | "onThisMac" | "ssh"> & { ownGm?: boolean },
): AbilityFixed | undefined {
  if (runsForAnotherGm(device.ssh)) return "own-gm";
  if (kindHasWork(device.kind)) return undefined;
  return fixedFor("work", {
    kind: device.kind,
    phone: isPhone(device),
    onThisMac: device.onThisMac,
    ...(device.ownGm ? { ownGm: true } : {}),
  });
}

/**
 * The computers the GM could move to from the one it runs on, in
 * the list's order: each that could run it and is not being removed. The
 * Ready list there says what still blocks it, such as being out of reach.
 */
export function moveCandidates<
  T extends Parameters<typeof runFixedFor>[0] & { id: string; removal?: unknown },
>(devices: readonly T[]): T[] {
  return devices.filter(
    (device) => device.removal === undefined && runFixedFor(device) === undefined,
  );
}

/**
 * Whether a computer offers Take over (docs/devices.md, "Taking over"): it
 * can run the GM, so it keeps a copy, and the computer that runs it
 * is out of reach. Whether it can control the GM does not matter.
 */
export function offersTakeOver(
  computer: { run: boolean; runs: boolean },
  runnerInReach: boolean,
): boolean {
  return computer.run && !computer.runs && !runnerInReach;
}
