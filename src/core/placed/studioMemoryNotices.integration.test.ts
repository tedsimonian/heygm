import type { StudioMemoryEvent } from "@shared/load";
import { GM_SESSION_ID } from "@shared/observe";
import type { ComputerResourcesView, ResourceObservation } from "@shared/resources";
import { expect, it } from "vitest";
import { freshDatabase } from "../../../tests/helpers/database";
import type { TypedWake } from "../orchestrator/wakes";
import { InboxStore } from "../storage/inboxStore";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import { attachComputerNotices } from "./computerNotices";

// #480, a plan, part 2: when the kernel holds a task's programs at
// the studio's ceiling or stops one, the app tells that task's helper a typed
// fact and writes one Activity line; the helper decides what to do.
const observation: Extract<ResourceObservation, { status: "sampled" }> = {
  epoch: "5e2d7a90-31c4-4b8f-a6e2-0c9d8b7f1a34",
  sequence: 1,
  status: "sampled",
  sampleMs: 2000,
  cpu: { logicalCpus: 2, idleFraction: 0.12 },
  memory: {
    totalBytes: 3_031_814_144,
    freeBytes: 88_211_456,
    availableBytes: 301_993_984,
    memoryPressure: "warning",
  },
};
// What the lab VM's watch kept when a runaway ran into the ceiling (studioMemory.test.ts).
const held: StudioMemoryEvent = {
  id: "mfz3k1-1",
  taskId: "795ec4ec",
  kind: "held",
  program: "python3 hog.py 32",
  memoryBytes: 600_059_904,
  ceilingBytes: 1_421_201_408,
  agoMs: 4_000,
};

function home() {
  const db = freshDatabase();
  const tasks = new TaskService({ db, strict: true });
  const inbox = new InboxStore(db);
  const task = seedTask(tasks, { id: "795ec4ec", title: "Run the test suite", status: "running" });
  return { db, tasks, inbox, task };
}

function attach(h: ReturnType<typeof home>) {
  const steered: { taskId: string; wake: TypedWake }[] = [];
  let observe!: (view: ComputerResourcesView) => void;
  attachComputerNotices(
    {
      computerResources: { acknowledgeDisk: () => {} },
      computerResourceFeed: { snapshot: () => ({ computers: [] }) },
      attachPressure: (full) => {
        observe = full;
      },
    },
    {
      tasks: h.tasks,
      inbox: h.inbox,
      here: { list: async () => ({ stops: [], programs: [], runs: [], kept: [] }) },
      moves: {
        readMoveOptions: async () => ({ ok: false as const, text: "" }),
        eligibility: { moveWouldWaitFor: () => [] },
      },
      work: { ask: async () => undefined, inReach: () => false, takesCurrentWork: () => false },
      notify: () => null,
      steer: () => undefined,
      steerProgram: (taskId, wake) => steered.push({ taskId, wake }),
      steerOverAsk: () => undefined,
      broadcast: () => {},
    },
  );
  const view = (events: StudioMemoryEvent[]): ComputerResourcesView => ({
    computers: [
      {
        computerId: "lab-vm",
        label: "Lab VM",
        reading: { status: "fresh", observation, ageMs: 0 },
        load: {
          status: "fresh",
          runs: [],
          studio: { ceilingBytes: 1_421_201_408, events },
        },
      },
    ],
  });
  return { steered, observe: (events: StudioMemoryEvent[]) => observe(view(events)) };
}

it("tells a task's helper once, and writes one Activity line, for each thing the kernel did", () => {
  const h = home();
  try {
    const first = attach(h);
    const gms: StudioMemoryEvent = { ...held, id: "mfz3k1-2", taskId: GM_SESSION_ID };
    first.observe([held, gms]);
    // The same reading again, as the feed sends every two seconds.
    first.observe([held, gms]);
    expect(first.steered).toEqual([
      {
        taskId: "795ec4ec",
        wake: {
          facts: {
            kind: "studio-memory",
            label: "Lab VM",
            event: "held",
            program: "python3 hog.py 32",
            memoryBytes: 600_059_904,
            ceilingBytes: 1_421_201_408,
          },
        },
      },
    ]);
    const stopped: StudioMemoryEvent = {
      id: "mfz3k1-3",
      taskId: "795ec4ec",
      kind: "stopped",
      memoryBytes: 424_550_400,
      ceilingBytes: 1_421_201_408,
      agoMs: 0,
    };
    first.observe([held, gms, stopped]);
    expect(first.steered.map(({ wake }) => wake.facts)).toMatchObject([
      { event: "held" },
      { event: "stopped", memoryBytes: 424_550_400 },
    ]);
    expect(first.steered[1]?.wake.facts).not.toHaveProperty("program");
    const lines = h.tasks
      .timeline("795ec4ec")
      .filter((entry) => entry.kind === "note")
      .map((entry) => entry.text);
    expect(lines).toEqual([
      "Slowed python3 hog.py 32: memory limit reached",
      "Computer stopped a program: out of memory",
    ]);
    // After a restart the same reading tells nothing again.
    const again = attach(h);
    again.observe([held, gms, stopped]);
    expect(again.steered).toEqual([]);
  } finally {
    h.db.close();
  }
});

it("tells nothing to a task that is not open or active", () => {
  const h = home();
  try {
    const done = seedTask(h.tasks, { id: "0d0e0f10", title: "Dropped work", status: "cancelled" });
    const { steered, observe } = attach(h);
    observe([{ ...held, taskId: done.id }]);
    expect(steered).toEqual([]);
  } finally {
    h.db.close();
  }
});

// #480, a plan, part 3: on a Windows PC the system refuses a task
// program more memory at the ceiling instead of slowing it.
it("tells a task's helper that Windows refused its program, in the refusal's own words", () => {
  const h = home();
  try {
    const { steered, observe } = attach(h);
    // What the reproduction PC's watch keeps when the hog crosses its 10,307,082,649-byte ceiling (windowsStudio.test.ts).
    observe([
      {
        id: "mj9x2c-1",
        taskId: "795ec4ec",
        kind: "held",
        refused: true,
        program: "powershell.exe -File hog.ps1",
        memoryBytes: 10_281_000_000,
        ceilingBytes: 10_307_082_649,
        agoMs: 0,
      },
    ]);
    expect(steered.map(({ wake }) => wake.facts)).toEqual([
      {
        kind: "studio-memory",
        label: "Lab VM",
        event: "held",
        refused: true,
        program: "powershell.exe -File hog.ps1",
        memoryBytes: 10_281_000_000,
        ceilingBytes: 10_307_082_649,
      },
    ]);
    const lines = h.tasks
      .timeline("795ec4ec")
      .filter((entry) => entry.kind === "note")
      .map((entry) => entry.text);
    expect(lines).toEqual([
      "Refused more memory to powershell.exe -File hog.ps1: memory limit reached",
    ]);
  } finally {
    h.db.close();
  }
});
