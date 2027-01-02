import { join } from "node:path";
import type { ResourceObservation } from "@shared/resources";
import { describe, expect, it } from "vitest";
import { idleLadderHarness, minutes, settle } from "../../../tests/helpers/idleLadderHarness";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { endTurn, fakeStudioTimersEachTest } from "../../../tests/helpers/studioHarness";
import { ComputerLoads } from "../placed/computerLoads";
import { LoadLine } from "../placed/loadLine";
import { processesFromPs } from "../placed/processResources";

fakeStudioTimersEachTest();

// Outside issue #516, reproduced in an earlier task: a heavy install waiting in its
// computer's line for memory was called running in its helper's check-back
// reminders and in the GM's studio line. The task's shell job runs the
// waiting wrapper, so it runs while its program has not started.
const INSTALL = "heygm-load-axi run --processors 4 --memory-mib 12288 -- pnpm install";
const GiB = 1024 ** 3;
// A recorded Mac reading's shape (loadLine.test.ts): 24 GiB installed.
const reading = (availableGiB: number): Extract<ResourceObservation, { status: "sampled" }> => ({
  epoch: "4f0c2a8e-6b1d-4c3e-9a57-2d8f1e0b7c64",
  sequence: 1,
  status: "sampled",
  sampleMs: 2000,
  cpu: { logicalCpus: 14, idleFraction: 0.8 },
  memory: {
    totalBytes: 24 * GiB,
    freeBytes: availableGiB * GiB,
    availableBytes: availableGiB * GiB,
    memoryPressure: "normal",
  },
});

describe("a heavy run's words while it waits in its line (#516)", () => {
  const { clock, hostClock, stopped } = idleLadderHarness();

  async function scene(otherHoldsMemory: boolean) {
    // Recorded Mac process identities (loadLine.test.ts): 118 another task's run, 119 ours.
    const processes =
      processesFromPs(`  118 1 118 1:17.87 45040 Tue Oct 27 11:03:36 2026
  119 1 119 0:01.46 6320 Tue Oct 27 11:03:36 2026
`) ?? [];
    const line = new LoadLine({
      stateFile: join(scratchDir("line-job-words-"), "holds.json"),
      now: hostClock,
      wallClock: hostClock,
      processes: async () => processes,
      groupExists: () => true,
    });
    const loads = new ComputerLoads({
      local: line,
      now: hostClock,
      overrides: () => [],
      moving: () => [],
      work: {
        ask: async () => line.snapshot(),
        inReach: () => true,
        takesCurrentWork: () => true,
        onWorkDevice: () => () => {},
      },
    });
    // The home's wiring (homeStudio.ts): the shell's jobs beside the line's runs.
    let shell: { jobId: string; command: string; startedAt: number } | undefined;
    let ours = "";
    const h = await stopped({
      hasRunningJobs: (id) => (id === ours && shell !== undefined) || loads.hasTask(id, null),
      oldestRunningJob: (id) => (id === ours ? shell : undefined),
      oldestLineJob: (id, now) =>
        loads.oldestLineJob(id, { id: null, label: "this computer" }, now),
      lineRun: (id) => loads.waitingRun(id, null),
    });
    ours = h.taskId;
    let available = 16;
    const fresh = () => line.observe(reading(available), processes);
    try {
      line.observe(reading(16), processes);
      if (otherHoldsMemory) {
        await line
          .forTask("another-task")
          .claim({ pid: 118, demand: { cpu: 2, memoryBytes: 10 * GiB } });
        // The other task's build now uses its memory: 4 GiB stays available.
        available = 4;
        fresh();
      }
      clock.now += 1;
      await h.supervisor.steer.steerHelper(ours, "Install the dependencies as a heavy run.");
      await settle();
      shell = { jobId: "5d1e9c07", command: INSTALL, startedAt: clock.now };
      const claim = await line
        .forTask(ours)
        .claim({ pid: 119, demand: { cpu: 4, memoryBytes: 12 * GiB } });
      h.specs.at(-1)?.onReport?.("The install runs in the background.", undefined, {
        checkBack: { minutes: 3, waitingFor: "the dependency install" },
      });
      await endTurn(h.helper, ours);
      const reported = h.helper.promptCalls.length;
      clock.now = shell.startedAt + minutes(3);
      fresh();
      await h.supervisor.watch.sweepGates(clock.now);
      await settle();
      const reminder = h.helper.promptCalls.slice(reported).join("\n");
      const studioStatus = h.supervisor.facts.studioStatus(ours)[0];
      const asked = h.helper.promptCalls.length;
      await endTurn(h.helper, ours, "Looked at it.");
      const ask = h.helper.promptCalls.slice(asked).join("\n");
      return { claim, reminder, ask, studioStatus };
    } finally {
      loads.dispose();
      line.dispose();
    }
  }

  it("says a run waiting for memory has not started, how long it waited in which line, why and how many wait ahead", async () => {
    const { claim, reminder, ask, studioStatus } = await scene(true);
    expect(claim).toMatchObject({ state: "waiting", reason: "capacity", ahead: 0 });
    expect(reminder).toContain(
      'The time this task was waiting for has come (the dependency install). Your background job 5d1e9c07 has not started yet: its heavy run "heygm-load-axi run --processors 4 --memory-mib 12288 -- pnpm install" has waited 3m in this computer\'s heavy-run line, with no runs ahead, and starts once the computer has room for the processors and memory it declared. If you no longer need it, stop it with `heygm-load-axi cancel 5d1e9c07` and say so; otherwise report again with check_back for your next look. Carry on from where you stopped.',
    );
    expect(ask).toContain(
      'Your turn ended while your background job has not started yet: its heavy run "heygm-load-axi run --processors 4 --memory-mib 12288 -- pnpm install" has waited 3m in this computer\'s heavy-run line, with no runs ahead, and starts once the computer has room for the processors and memory it declared. Nothing tells you when it starts. Report again with check_back',
    );
    expect(studioStatus?.job).toBe(
      "waiting in line 3m: heygm-load-axi run --processors 4 --memory-mib 12288 -- pnpm install",
    );
  });

  it("keeps the words for a run its line admitted at once", async () => {
    const { claim, reminder, ask, studioStatus } = await scene(false);
    expect(claim).toMatchObject({ state: "running" });
    expect(reminder).toContain(
      'The time this task was waiting for has come (the dependency install). Your background job 5d1e9c07 is still running after 3m: "heygm-load-axi run --processors 4 --memory-mib 12288 -- pnpm install". Read its output so far: if it is stuck or waiting on something that will not come, stop it with `heygm-load-axi cancel 5d1e9c07` and say so; if it is still making progress, report again with check_back for your next look. Carry on from where you stopped.',
    );
    expect(ask).toContain(
      'Your turn ended while your background job is still running after 3m: "heygm-load-axi run --processors 4 --memory-mib 12288 -- pnpm install". Nothing tells you if it stalls until it ends or runs for 2h.',
    );
    expect(studioStatus?.job).toBe(
      "running 3m: heygm-load-axi run --processors 4 --memory-mib 12288 -- pnpm install",
    );
  });
});
