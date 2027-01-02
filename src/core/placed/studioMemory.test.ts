import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  resetStudioGroups,
  type StudioGroups,
  type StudioProgram,
  startStudioGroups,
} from "../studioGroups";
import { HELD_QUIET_MS, oomdStoppedUnits, StudioMemory } from "./studioMemory";
import { startStudioWatch } from "./studioWatch";

// #480, a plan, part 2: when a task's group counts the kernel stopping
// a program, or the studio is held at its ceiling, the app tells that task's
// helper. Every file below was read from a disposable Ubuntu 24.04 VM
// (systemd 255) while a task program ran into the studio's ceiling.
const STUDIO =
  "/sys/fs/cgroup/user.slice/user-1000.slice/user@1000.service/heygm.slice/heygm-studio.slice";
const groups: StudioGroups = {
  kind: "on",
  studioFolder: STUDIO,
  systemdRun: "/usr/bin/systemd-run",
  runtimeDir: "/run/user/1000",
  oomPolicy: true,
  totalBytes: 3_031_814_144,
  reserveBytes: 1_610_612_736,
  ceilingBytes: 1_421_201_408,
  highBytes: 1_279_081_267,
  swapMaxBytes: 177_650_176,
};
const events = (high: number, kills = 0, max = 0) =>
  `low 0\nhigh ${high}\nmax ${max}\noom ${kills}\noom_kill ${kills}\noom_group_kill 0\nsock_throttled 0\n`;
const pressure = (avg10: string, total: number) =>
  `some avg10=${avg10} avg60=10.30 avg300=2.25 total=${total}\nfull avg10=${avg10} avg60=10.30 avg300=2.25 total=${total}\n`;

function watch(programs: StudioProgram[], oomd: string[] = []) {
  const files = new Map<string, string>();
  const clock = { now: 1_000_000 };
  const kept: unknown[] = [];
  const asked: string[][] = [];
  const memory = new StudioMemory({
    files: {
      read: (path) => files.get(path),
      folders: (path) =>
        path === STUDIO
          ? [
              ...new Set(
                [...files.keys()].map((file) => file.slice(STUDIO.length + 1).split("/")[0]),
              ),
            ].filter((name): name is string => name?.endsWith(".slice") === true)
          : [],
    },
    now: () => clock.now,
    run: "lab",
    programs: () => programs,
    forget: () => {},
    groups: () => groups,
    refresh: () => {},
    oomdStopped: async (units) => {
      asked.push(units);
      return units.filter((unit) => oomd.includes(unit));
    },
    onEvent: (event) => kept.push(event),
  });
  return { memory, files, clock, kept, asked };
}

describe("the studio's memory watch", () => {
  it("tells a task held at the ceiling once for the stretch it is held", async () => {
    const hog: StudioProgram = {
      owner: "fxheld",
      program: "python3 hog.py 32",
      unit: "heygm-task-fxheld-a1b2c3d4",
      started: 0,
    };
    const { memory, files, clock, kept } = watch([hog]);
    const task = `${STUDIO}/heygm-studio-fxheld.slice`;
    const scope = `${task}/heygm-task-fxheld-a1b2c3d4.scope`;
    // The runaway's first look: nothing held yet.
    files.set(`${STUDIO}/memory.events`, events(0));
    files.set(`${task}/memory.events`, events(0));
    files.set(`${task}/memory.pressure`, pressure("0.00", 0));
    files.set(`${task}/memory.current`, "126418944\n");
    files.set(`${scope}/memory.events`, events(0));
    files.set(`${scope}/memory.current`, "126156800\n");
    await memory.look();
    expect(kept).toEqual([]);
    // Twelve seconds in: the studio slice counted 5,074 high events and the task stalled 7.9 s.
    clock.now += 5_000;
    files.set(`${STUDIO}/memory.events`, events(5074));
    files.set(`${task}/memory.pressure`, pressure("44.18", 7_902_793));
    files.set(`${task}/memory.current`, "600059904\n");
    files.set(`${scope}/memory.current`, "599797760\n");
    await memory.look();
    expect(kept).toEqual([
      {
        id: "lab-1",
        taskId: "fxheld",
        kind: "held",
        program: "python3 hog.py 32",
        memoryBytes: 600_059_904,
        ceilingBytes: 1_421_201_408,
        agoMs: 0,
      },
    ]);
    // Still held five seconds later: the same stretch, nothing new.
    clock.now += 5_000;
    files.set(`${STUDIO}/memory.events`, events(6858));
    files.set(`${task}/memory.pressure`, pressure("49.52", 11_241_488));
    await memory.look();
    expect(kept).toHaveLength(1);
    // Held again after a quiet stretch longer than HELD_QUIET_MS: news again.
    clock.now += HELD_QUIET_MS + 5_000;
    await memory.look();
    clock.now += 5_000;
    files.set(`${STUDIO}/memory.events`, events(7917));
    files.set(`${task}/memory.pressure`, pressure("49.52", 12_441_488));
    await memory.look();
    expect(kept).toHaveLength(2);
    expect(memory.reading()).toMatchObject({
      ceilingBytes: 1_421_201_408,
      events: [{ id: "lab-1" }, { id: "lab-2", agoMs: 0 }],
    });
  });

  it("names the program whose scope ended when its task's slice counts a stop", async () => {
    const holder: StudioProgram = {
      owner: "fxstop",
      program: "python3 hold.py 400",
      unit: "heygm-task-fxstop-9a8b7c6d",
      started: 0,
    };
    const sleeper: StudioProgram = {
      owner: "fxstop",
      program: "sleep 600",
      unit: "heygm-task-fxstop-1f2e3d4c",
      started: 0,
    };
    const { memory, files, clock, kept, asked } = watch([holder, sleeper]);
    const task = `${STUDIO}/heygm-studio-fxstop.slice`;
    const held = `${task}/heygm-task-fxstop-9a8b7c6d.scope`;
    const sleeping = `${task}/heygm-task-fxstop-1f2e3d4c.scope`;
    files.set(`${STUDIO}/memory.events`, events(0));
    files.set(`${task}/memory.events`, events(0));
    files.set(`${task}/memory.pressure`, pressure("0.00", 0));
    files.set(`${task}/memory.current`, "425512960\n");
    files.set(`${held}/memory.events`, events(0));
    files.set(`${held}/memory.current`, "424550400\n");
    files.set(`${sleeping}/memory.events`, events(0));
    files.set(`${sleeping}/memory.current`, "172032\n");
    await memory.look();
    // The kernel stopped the holder: its scope is gone and the slice counted the stop.
    clock.now += 5_000;
    files.delete(`${held}/memory.events`);
    files.delete(`${held}/memory.current`);
    files.set(`${STUDIO}/memory.events`, events(10054, 2, 37));
    files.set(`${task}/memory.events`, events(10054, 2, 37));
    files.set(`${task}/memory.current`, "172032\n");
    await memory.look();
    expect(kept).toEqual([
      {
        id: "lab-1",
        taskId: "fxstop",
        kind: "stopped",
        program: "python3 hold.py 400",
        memoryBytes: 424_550_400,
        ceilingBytes: 1_421_201_408,
        agoMs: 0,
      },
    ]);
    // The journal was asked about the ended scope, and named no systemd-oomd stop.
    expect(asked).toEqual([["heygm-task-fxstop-9a8b7c6d.scope"]]);
  });

  it("tells the task whose program systemd-oomd stopped, which no memory.events counts", async () => {
    const hog: StudioProgram = {
      owner: "fxheld",
      program: "python3 hog.py 32",
      unit: "heygm-task-fxheld-a1b2c3d4",
      started: 0,
    };
    const ended: StudioProgram = { ...hog, unit: "heygm-task-fxheld-0b1c2d3e", program: "make" };
    const { memory, files, clock, kept } = watch(
      [hog, ended],
      ["heygm-task-fxheld-a1b2c3d4.scope"],
    );
    const task = `${STUDIO}/heygm-studio-fxheld.slice`;
    files.set(`${STUDIO}/memory.events`, events(1484));
    files.set(`${task}/memory.events`, events(0));
    files.set(`${task}/memory.current`, "600059904\n");
    for (const program of [hog, ended]) {
      files.set(`${task}/${program.unit}.scope/memory.events`, events(0));
      files.set(`${task}/${program.unit}.scope/memory.current`, "599797760\n");
    }
    await memory.look();
    clock.now += 5_000;
    for (const program of [hog, ended]) {
      files.delete(`${task}/${program.unit}.scope/memory.events`);
      files.delete(`${task}/${program.unit}.scope/memory.current`);
    }
    files.set(`${task}/memory.current`, "20480\n");
    await memory.look();
    // The program that ended by itself is not told as stopped.
    expect(kept).toEqual([
      {
        id: "lab-1",
        taskId: "fxheld",
        kind: "stopped",
        program: "python3 hog.py 32",
        memoryBytes: 599_797_760,
        ceilingBytes: 1_421_201_408,
        agoMs: 0,
      },
    ]);
  });

  // The review's finding: the person's systemd keeps an emptied task slice and
  // its oom_kill count until they log out, so after the app restarts a stop
  // from before must not reach the task's freshly started programs.
  it("tells no stop an emptied slice counted before the app restarted", async () => {
    const programs: StudioProgram[] = [];
    const { memory, files, clock, kept } = watch(programs);
    const task = `${STUDIO}/heygm-studio-fxagain.slice`;
    // The app's first look after a restart: the slice is empty and counts one earlier stop.
    files.set(`${STUDIO}/memory.events`, events(0));
    files.set(`${task}/memory.events`, events(0, 1));
    files.set(`${task}/memory.pressure`, pressure("0.00", 0));
    files.set(`${task}/memory.current`, "0\n");
    await memory.look();
    // The task starts its coding client again.
    const client: StudioProgram = {
      owner: "fxagain",
      program: "Claude Code",
      unit: "heygm-task-fxagain-0d1e2f3a",
      started: clock.now,
    };
    programs.push(client);
    const scope = `${task}/heygm-task-fxagain-0d1e2f3a.scope`;
    files.set(`${scope}/memory.events`, events(0));
    files.set(`${scope}/memory.current`, "312475648\n");
    files.set(`${task}/memory.current`, "312475648\n");
    clock.now += 5_000;
    await memory.look();
    expect(kept).toEqual([]);
    // A stop in this run is still news.
    files.set(`${task}/memory.events`, events(0, 2));
    files.set(`${scope}/memory.events`, events(0, 1));
    clock.now += 5_000;
    await memory.look();
    expect(kept).toEqual([
      expect.objectContaining({ taskId: "fxagain", kind: "stopped", program: "Claude Code" }),
    ]);
  });

  it("tells no earlier stop when the task's client started before the watch's first look", async () => {
    const client: StudioProgram = {
      owner: "fxfirst",
      program: "Claude Code",
      unit: "heygm-task-fxfirst-4b5c6d7e",
      started: 1_000_000,
    };
    const { memory, files, clock, kept } = watch([client]);
    const task = `${STUDIO}/heygm-studio-fxfirst.slice`;
    const scope = `${task}/heygm-task-fxfirst-4b5c6d7e.scope`;
    // The slice counts one stop from before the restart; the client is new.
    files.set(`${STUDIO}/memory.events`, events(0));
    files.set(`${task}/memory.events`, events(0, 1));
    files.set(`${task}/memory.pressure`, pressure("0.00", 0));
    files.set(`${task}/memory.current`, "312475648\n");
    files.set(`${scope}/memory.events`, events(0));
    files.set(`${scope}/memory.current`, "312475648\n");
    await memory.look();
    clock.now += 5_000;
    await memory.look();
    expect(kept).toEqual([]);
  });

  it("reads the units systemd-oomd stopped from the person's journal", () => {
    // `journalctl --user --output=json MESSAGE_ID=…` from the VM, fields trimmed.
    const journal = [
      '{"MESSAGE":"heygm-task-fxheld-a1b2c3d4.scope: systemd-oomd killed 1 process(es) in this unit.","USER_UNIT":"heygm-task-fxheld-a1b2c3d4.scope","_PID":"901","_COMM":"systemd","MESSAGE_ID":"d989611b15e44c9dbf31e3c81256e4ed","SYSLOG_IDENTIFIER":"systemd"}',
      '{"MESSAGE":"Started heygm-task-fxheld-a1b2c3d4.scope - /usr/bin/python3 hog.py 32.","USER_UNIT":"heygm-task-fxheld-a1b2c3d4.scope","MESSAGE_ID":"39f53479d3a045ac8e11786248231fbf"}',
      '{"MESSAGE":"heygm-task-fxst',
    ].join("\n");
    expect(oomdStoppedUnits(journal)).toEqual(["heygm-task-fxheld-a1b2c3d4.scope"]);
  });
});

describe("the studio's memory watch for one run", () => {
  // `startStudioWatch` starts the studio's groups against the computer the tests
  // run on, which on a Linux runner would set its own studio slice's ceiling.
  // Started first with a Mac's answer, they stay off; the reset keeps that
  // answer from a later file in the same worker.
  beforeAll(async () => {
    resetStudioGroups();
    await startStudioGroups({
      platform: "darwin",
      uid: 501,
      env: {},
      read: () => undefined,
      exists: () => false,
      run: async () => ({ ok: false, out: "" }),
    });
  });
  afterAll(() => resetStudioGroups());

  // The run that starts a watch stops it as it ends, so the watch's
  // timer never outlives that run.
  it("looks every five seconds until its run stops it, and never after", () => {
    vi.useFakeTimers();
    const looks = vi.spyOn(StudioMemory.prototype, "look");
    try {
      // The studio job's file is read on Windows alone.
      const watch = startStudioWatch({ studioFile: "load/studio-jobs.json" });
      vi.advanceTimersByTime(10_000);
      expect(looks).toHaveBeenCalledTimes(2);
      watch.stop();
      vi.advanceTimersByTime(15_000);
      expect(looks).toHaveBeenCalledTimes(2);
    } finally {
      looks.mockRestore();
      vi.useRealTimers();
    }
  });
});
