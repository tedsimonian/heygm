import type { SpeedSelection } from "@shared/studioSpeed";
import { describe, expect, it } from "vitest";
import { computerSelectors } from "../../../tests/helpers/accountSelectors";
import { freshDatabase } from "../../../tests/helpers/database";
import { fakeBinding } from "../../../tests/helpers/fakeSession";
import { DeviceOutOfReachError } from "../connection/connection";
import { seatSessionSpec } from "../orchestrator/seat";
import { helperSessionSpec } from "../orchestrator/studioSession";
import { appPathsFor } from "../paths";
import { PI_CONTROL_PROFILE } from "../pi/controlProfile";
import type { SessionSpec } from "../session/session";
import { TaskService } from "../tasks/taskService";
import { PlacedOpens } from "./placedOpens";
import { PlacedSessions } from "./placedSessions";
import { WorkDevices } from "./workDevices";

/**
 * What a computer's factories refuse before anything is asked there
 * (`PlacedOpens.open`). Guardrails for the split that moved the opens out of
 * placedSessions.ts: before it, no test reached these two refusals.
 */

const THERE = "work-computer";
const MODEL = { provider: "openai-codex", id: "gpt-5.5" };

function factoryThere() {
  const paths = appPathsFor("/nowhere/heygm-placed-opens");
  const devices = new WorkDevices();
  const asked: string[] = [];
  devices.attach({
    ask: async (_deviceId, channel) => {
      asked.push(channel);
      return new Promise(() => {});
    },
    onWorkDevice: () => () => {},
    onViewDevice: () => () => {},
  });
  const accountSelectors = computerSelectors(() => null);
  const placed = new PlacedSessions({
    selectors: () => accountSelectors,
    tasks: new TaskService({ db: freshDatabase(), now: () => Date.now() }),
    paths,
    devices,
    profiles: { pi: PI_CONTROL_PROFILE },
    deviceName: () => "Work computer",
    projectName: () => undefined,
    broadcastEvent: () => {},
    now: () => Date.now(),
    log: () => {},
  });
  const factory = placed.factories(THERE)?.pi;
  if (!factory) throw new Error("no Pi factory for that computer");
  return { paths, asked, open: (spec: SessionSpec) => factory.open(spec) };
}

describe("a computer's factory", () => {
  // docs/work-mode.md, "The home's side", "Factories": each refuses anything but
  // a helper's rolling coding conversation.
  it("refuses the GM's seat, a rolling conversation without the coding set, asking that computer nothing", async () => {
    const there = factoryThere();
    const seat = {
      ...seatSessionSpec({ paths: there.paths, binding: fakeBinding(), model: MODEL, tools: [] }),
      machine: THERE,
    };
    await expect(there.open(seat)).rejects.toThrow(
      "A Pi session held on another computer holds a helper's conversation only.",
    );
    expect(there.asked).toEqual([]);
  });

  // docs/agents-reach.md, "An unsafe data reader": a fenced spec waits for
  // its computer like any other, and is refused as behind only once that
  // computer is in reach and lists no `fenced-reader` (a plan,
  // part 3; the refusal itself is `askedSpec`'s, in sessionCrossing.test.ts).
  it("holds a fenced helper for a computer out of reach as out of reach, asking it nothing", async () => {
    const there = factoryThere();
    const fenced = helperSessionSpec(
      there.paths,
      { taskId: "t-reader", machineId: THERE, cwd: "/there/t-reader", model: MODEL, fenced: true },
      fakeBinding(),
    );
    await expect(there.open(fenced)).rejects.toBeInstanceOf(DeviceOutOfReachError);
    expect(there.asked).toEqual([]);
  });
});

// An approved plan, part 2, step 8: a computer that takes studio speed
// but lacks Grok's (`grok-studio-speed`) keeps Grok at Standard and the home
// says that computer needs an update; Codex there keeps its speed.
describe("studio speed on a computer from before Grok's", () => {
  async function openAt(model: { provider: string; id: string }) {
    const paths = appPathsFor("/nowhere/heygm-placed-opens");
    const notes: { model: { provider: string; id: string }; reason?: string; sent: string }[] = [];
    const spec = {
      ...helperSessionSpec(
        paths,
        { taskId: "t-speed", machineId: THERE, cwd: "/there/t-speed", model },
        fakeBinding(),
      ),
      speed: {
        requested: () => "fast" as const,
        record: (at: { provider: string; id: string }, selection: SpeedSelection) =>
          notes.push({ model: at, reason: selection.reason, sent: selection.sent }),
      },
    };
    const opens = new PlacedOpens(
      {
        tasks: { get: () => undefined },
        devices: {
          inReach: () => true,
          takesCurrentWork: () => true,
          version: () => ({ contract: "5.9" }),
        },
        profiles: { pi: PI_CONTROL_PROFILE },
        now: () => Date.now(),
      } as unknown as ConstructorParameters<typeof PlacedOpens>[0],
      {
        device: () => ({ roster: {} }),
        nameOf: () => "Work computer",
        listsChange: () => false,
        load: () => {
          throw new Error("stop after the speed check");
        },
      } as unknown as ConstructorParameters<typeof PlacedOpens>[1],
    );
    await opens.open(THERE, "pi", PI_CONTROL_PROFILE, spec).catch(() => undefined);
    return notes;
  }

  it("records Grok at Standard with the update it needs, and leaves Codex's speed alone", async () => {
    expect(await openAt({ provider: "xai", id: "grok-4.7" })).toEqual([
      {
        model: { provider: "xai", id: "grok-4.7" },
        sent: "standard",
        reason: "Work computer must be updated before it can use this speed for Grok",
      },
    ]);
    expect(await openAt(MODEL)).toEqual([]);
  });
});
