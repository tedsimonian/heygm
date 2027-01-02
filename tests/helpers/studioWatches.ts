import { onTestFinished, vi } from "vitest";
import { StudioMemory } from "../../src/core/placed/studioMemory";
import { resetStudioGroups, startStudioGroups } from "../../src/core/studioGroups";

/**
 * Follows each studio memory watch started from here to the end of the calling
 * test: how many started, and how many still run because nothing called the
 * stop their start handed back. Each watch looks and stops as it would
 * unfollowed; whether that stop ends its timer is `studioMemory.test.ts`'s.
 *
 * A closed run keeps every start off the computer's studio groups, so the call
 * lifts that for this test alone, and answers the groups' start with a Mac's
 * first: no groups and no ceiling on any computer, where a Linux runner's own
 * studio slice would be set (`startStudioWatch`).
 */
export async function followStudioWatches(): Promise<{
  started: () => number;
  running: () => number;
}> {
  vi.stubEnv("HEYGM_MEMORY_PRESSURE", undefined);
  resetStudioGroups();
  await startStudioGroups({
    platform: "darwin",
    uid: 501,
    env: {},
    read: () => undefined,
    exists: () => false,
    run: async () => ({ ok: false, out: "" }),
  });
  // The test restores the environment itself (`vi.unstubAllEnvs`): the leak check after each
  // test runs before this hook does.
  onTestFinished(() => resetStudioGroups());
  const watches: { stopped: boolean }[] = [];
  const start = StudioMemory.prototype.start;
  const spy = vi.spyOn(StudioMemory.prototype, "start").mockImplementation(function (
    this: StudioMemory,
  ) {
    const stop = start.call(this);
    const watch = { stopped: false };
    watches.push(watch);
    return () => {
      watch.stopped = true;
      stop();
    };
  });
  onTestFinished(() => spy.mockRestore());
  return {
    started: () => watches.length,
    running: () => watches.filter((watch) => !watch.stopped).length,
  };
}
