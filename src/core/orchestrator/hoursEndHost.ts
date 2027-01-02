import { RUNS_ON_THIS_MAC } from "@shared/repos";
import { HoursEnd } from "../placed/hoursEnd";
import { keptOn } from "./lineKeep";
import type { StudioSupervisor } from "./studioSupervisor";
import type { StudioSupervisorOptions } from "./studioSupervisorOptions";

/** The hours-end sweep's reach into the studio (docs/work-mode/computer-work-hours.md). */
export function hoursEndOf(
  hours: NonNullable<StudioSupervisorOptions["hoursEnd"]>,
  options: StudioSupervisorOptions,
  studio: Pick<StudioSupervisor, "placement" | "moves" | "watch">,
): HoursEnd {
  const kept = keptOn(options.tasks);
  return new HoursEnd({
    now: Date.now,
    hoursOf: (computerId) => hours.hoursOf(computerId),
    active: () => options.tasks.listActive(),
    computers: () => hours.computers(),
    inReach: (computerId, taskId) =>
      computerId === null || options.machines?.ready(computerId, taskId) === true,
    automatic: (record) => studio.placement.followsAutomatic(record),
    movable: (record) => !studio.moves.eligibility.moveBlocker(record),
    kept: (record) => kept(record.id, record.deviceId ?? null),
    safePause: (taskId) => studio.moves.eligibility.pauseBlockers(taskId).length === 0,
    // Its rehearsal there, so a computer that would refuse the landing is never asked to take it,
    // and a refused move is asked again only once that computer's answer changed. Read from what
    // this Mac last heard of its accounts, as each sweep and the ask read it; the safe pause reads fresh.
    takes: async (record, computerId) =>
      !(await studio.moves.eligibility
        .landingRefusal(
          record,
          computerId ?? RUNS_ON_THIS_MAC,
          studio.moves.eligibility.computerOf(record),
          undefined,
          false,
        )
        .catch(() => ({ kind: "reach" as const, text: "" }))),
    move: (record, to) =>
      studio.moves.requestComputerMove(
        record.id,
        to ?? RUNS_ON_THIS_MAC,
        "gm",
        [],
        false,
        undefined,
        { workHours: true },
      ),
    setWatch: (taskId, watch, line) => options.tasks.placement.setHoursWatch(taskId, watch, line),
    deliver: (taskId) => studio.watch.deliverLane(taskId),
    nameOf: (computerId) => studio.moves.computerName(computerId),
  });
}
