import { AWAKE_ORDER, type AwakeLine, awakeOrders } from "@shared/awake";
import { GM_SESSION_ID } from "@shared/observe";
import { COMPUTER_AWAKE } from "../connection/cardCompatibility";
import { listsChange } from "../connection/contractChanges";
import type { HostCapabilities } from "../host";
import { formatServedLocalTime } from "../prompts/timeZone";

import { AwakeChoices, followWorkingComputers } from "./awakeChoices";
import type { ComputerChoiceModels } from "./computerChoice";
import { AwakeHold } from "./stayAwake";
import type { WorkDevices } from "./workDevices";

/**
 * Where helpers work now, one entry per piece of work: a turn starting or
 * running (`TaskService.workingDevices`), background work a helper's
 * client or another computer counts, and this computer's job runner holding
 * a helper's command. Each is a device id, or null on this computer.
 * Staying awake and the resource feed (`studioAtWork`) both follow it.
 */
export function studioWorkDevices(sources: {
  tasks: { workingDevices(): (string | null)[] };
  jobs: { runningByOwner(): ReadonlyMap<string, number> };
  studio: { clientWorkDevices(): (string | null)[] };
}): (string | null)[] {
  const studioJobs = [...sources.jobs.runningByOwner().keys()].some(
    (owner) => owner !== GM_SESSION_ID,
  );
  return [
    ...sources.tasks.workingDevices(),
    ...sources.studio.clientWorkDevices(),
    ...(studioJobs ? [null] : []),
  ];
}

/**
 * Staying awake on the home (docs/work-mode.md, "Staying awake while it
 * works"): this computer's own hold and every computer's awake question,
 * following where helpers' turns and background runs go on. `line` is each
 * row's line in Settings -> Devices, null for this computer; `studioWork` is
 * where that work goes on now (`studioWorkDevices`); `stop` lets this
 * computer's hold go at quit.
 */
export function startHomeAwake(options: {
  host: Pick<HostCapabilities, "awake">;
  tasks: {
    workingDevices(): (string | null)[];
    onChange(listener: () => void): () => void;
  };
  /** The background commands this computer's job runner holds, by owner (`JobManager`). */
  jobs: { runningByOwner(): ReadonlyMap<string, number> };
  /** Background work a helper's client or another computer counts (`StudioFacts.clientWorkDevices`). */
  studio: { clientWorkDevices(): (string | null)[] };
  models: Pick<ComputerChoiceModels, "decide" | "allowsUse">;
  directions: { every(): string[] };
  work: Pick<WorkDevices, "ask" | "inReach" | "version">;
  nameOf: (computerId: string | null) => string;
  /** A row's line changed: Settings -> Devices reads the list again. */
  changed: () => void;
}): {
  line: (computerId: string | null) => AwakeLine | undefined;
  studioWork: () => (string | null)[];
  /** Background work started or ended, which no task write tells. */
  backgroundMoved: () => void;
  stop: () => void;
} {
  const here = options.host.awake ? new AwakeHold(options.host.awake, options.changed) : undefined;
  const choices = new AwakeChoices({
    models: options.models,
    directions: () => options.directions.every(),
    ...(here ? { here } : {}),
    nameOf: options.nameOf,
    tell: async (computerId, rule) => {
      const { work } = options;
      if (
        !work.inReach(computerId) ||
        !listsChange(work.version(computerId)?.changes, COMPUTER_AWAKE)
      )
        return undefined;
      return awakeOrders[AWAKE_ORDER].response.parse(
        await work.ask(computerId, AWAKE_ORDER, [rule]),
      );
    },
    now: Date.now,
    localTime: (at) => formatServedLocalTime(at),
    later: (ms, run) => {
      const timer = setTimeout(run, ms);
      timer.unref?.();
      return () => clearTimeout(timer);
    },
    changed: options.changed,
    log: (line) => console.warn(`[awake] ${line}`),
  });
  const following = followWorkingComputers(
    {
      devices: () => studioWorkDevices(options),
      onChange: (listener) => options.tasks.onChange(listener),
    },
    (computerId, working) => choices.setWorking(computerId, working),
  );
  return {
    line: (computerId) => choices.line(computerId),
    studioWork: () => studioWorkDevices(options),
    backgroundMoved: following.read,
    stop: () => {
      following.stop();
      choices.dispose();
    },
  };
}
