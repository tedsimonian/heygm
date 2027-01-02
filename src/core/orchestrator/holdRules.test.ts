/**
 * A started task's hold that an event ends sooner (the
 * person's "Approve and build"; docs/automation.md "A rule that ends a
 * hold"): the GM's update_task hold with on_event makes a one-run
 * Automation rule tied to the task, whose run ends the hold on its own with
 * what arrived, and the rule goes with whatever ends the hold first.
 * Each case drives a real StudioSupervisor through the studio harness, the real
 * update_task tool, a real Scheduler over a migrated store, and the app's
 * own task events as the event source.
 */

import { describe, expect, it, vi } from "vitest";
import { freshDatabase } from "../../../tests/helpers/database";
import {
  idleLadderHarness,
  idleWakes,
  minutes,
  settle,
} from "../../../tests/helpers/idleLadderHarness";
import { tmpUserData } from "../../../tests/helpers/migrations";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { endTurn, fakeStudioTimersEachTest } from "../../../tests/helpers/studioHarness";
import { IntegrationSettingsStore, IntegrationsService, standInIntegration } from "../integrations";
import { createTaskTools } from "../pi/taskTools";
import { piToolsOf } from "../pi/toolSpec";
import { openDatabase, RELEASE_WAITS_TO_TAGS_VERSION } from "../storage/db";
import { ScheduleStore } from "../storage/scheduleStore";
import type { TaskRecord } from "../storage/taskRecords";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import { type GmTaskToolsHost, gmTaskTools } from "./gmTaskTools";
import { Scheduler } from "./scheduler";
import type { StudioSupervisor } from "./studioSupervisor";
import {
  integrationEvents,
  lookOnClose,
  TASK_CLOSED_EVENT,
  TASK_EVENTS_ID,
  withTaskEvents,
} from "./taskEvents";

fakeStudioTimersEachTest();

function gmUpdateTask(harness: { supervisor: StudioSupervisor; tasks: TaskService }) {
  const delegate = gmTaskTools({
    options: { supervisor: harness.supervisor, tasks: harness.tasks },
    turn: { replyFacts: {}, origin: "person-turn" },
    asks: { attach: () => {} },
    noteDelivery: () => {},
  } as unknown as GmTaskToolsHost);
  const tool = piToolsOf(createTaskTools(delegate)).find(
    (entry) => entry.name === "update_task",
  ) as unknown as {
    execute(id: string, params: unknown): Promise<{ content: { text: string }[] }>;
  };
  return async (params: unknown) => (await tool.execute("hold", params)).content[0]?.text;
}

describe("a hold an event ends sooner", () => {
  const { clock, hostClock, stopped } = idleLadderHarness();
  const reason = "the Windows run installing the alpha";

  /** A stopped helper, the run it waits on as another task, and Automation bound as at home. */
  async function heldOnEvent(integrations?: IntegrationsService) {
    const harness = await stopped();
    const { supervisor, tasks } = harness;
    const run = seedTask(tasks, {
      id: "windows-run",
      title: "Run the alpha on Windows",
      status: "running",
    });
    const notify = vi.fn();
    const scheduler = new Scheduler({
      store: new ScheduleStore(freshDatabase()),
      notify,
      broadcastEvent: () => {},
      now: hostClock,
      events: withTaskEvents(tasks, integrations && integrationEvents(integrations)),
      endHold: (taskId, ruleId, events) => supervisor.holdRules.ran(taskId, ruleId, events),
    });
    supervisor.holdRules.bindRules(scheduler);
    lookOnClose(tasks, scheduler);
    const update = gmUpdateTask(harness);
    const onEvent = {
      integration: TASK_EVENTS_ID,
      event: TASK_CLOSED_EVENT,
      filter: { task: run.key || run.id },
    };
    const until = harness.idleSince + minutes(6 * 60);
    const waiting = () =>
      scheduler
        .rules()
        .filter((rule) => rule.task === harness.taskId && rule.state !== "completed");
    const closeRun = async () => {
      tasks.close(run.id, { status: "done", reason: "finished", actor: "host" });
      await scheduler.settled();
      await settle();
    };
    return { ...harness, run, scheduler, notify, update, onEvent, until, waiting, closeRun };
  }

  it("the event ends the hold once, on its own, telling the helper what arrived", async () => {
    const h = await heldOnEvent();
    const text = await h.update({
      task: h.taskId,
      hold: { until: new Date(h.until).toISOString(), reason, on_event: h.onEvent },
    });
    expect(text).toContain("Held");
    expect(text).toContain("ends it sooner");
    const [rule] = h.waiting();
    // One rule, tied to the task, turned on without the person: it runs once.
    expect(rule).toMatchObject({ state: "enabled", task: h.taskId, spec: { kind: "event" } });
    expect(h.tasks.get(h.taskId)?.gate).toMatchObject({
      kind: "at-time",
      until: h.until,
      reason,
      ref: rule?.id,
    });

    const prompts = h.helper.promptCalls.length;
    for (const rung of [10, 20, 50, 80]) {
      await h.at(minutes(rung));
      await h.supervisor.watch.sweepGates(clock.now);
      await settle();
    }
    expect(h.helper.promptCalls).toHaveLength(prompts);
    expect(idleWakes(h.ops)).toEqual([]);

    await h.closeRun();
    expect(h.helper.promptCalls).toHaveLength(prompts + 1);
    expect(h.helper.promptCalls.at(-1)).toContain(
      `The event this task was waiting for came (${reason}):`,
    );
    expect(h.helper.promptCalls.at(-1)).toContain(`${h.run.key} Run the alpha on Windows closed`);
    expect(h.tasks.get(h.taskId)?.gate).toBeNull();
    // The GM heard nothing: the run ended the hold itself.
    expect(h.notify).not.toHaveBeenCalled();
    expect(h.waiting()).toEqual([]);
    expect(h.scheduler.rules().find((entry) => entry.id === rule?.id)?.state).toBe("completed");
    expect(h.scheduler.history(rule?.id ?? "")[0]).toMatchObject({ tasks: [h.taskId] });

    // Its time brings nothing more: the hold is already over.
    await endTurn(h.helper, h.taskId, "The run finished; carrying on.");
    clock.now = h.until + minutes(1);
    await h.supervisor.watch.sweepGates(clock.now);
    await settle();
    expect(h.helper.promptCalls).toHaveLength(prompts + 1);
  });

  it.each([
    [
      "lifted",
      async (h: Awaited<ReturnType<typeof heldOnEvent>>) =>
        h.update({ task: h.taskId, hold: null }),
    ],
    [
      "a turn",
      async (h: Awaited<ReturnType<typeof heldOnEvent>>) => {
        await h.supervisor.steer.steerHelper(h.taskId, "the run printed a warning; look at it");
        await settle();
        await endTurn(h.helper, h.taskId, "The warning is harmless.");
      },
    ],
    [
      "its time",
      async (h: Awaited<ReturnType<typeof heldOnEvent>>) => {
        clock.now = h.until + minutes(1);
        await h.supervisor.watch.sweepGates(clock.now);
        await settle();
        await endTurn(h.helper, h.taskId, "Still waiting on the run.");
      },
    ],
    [
      "a new hold",
      async (h: Awaited<ReturnType<typeof heldOnEvent>>) =>
        h.update({
          task: h.taskId,
          hold: { until: new Date(h.until).toISOString(), reason: "the logs" },
        }),
    ],
    [
      "the task's close",
      async (h: Awaited<ReturnType<typeof heldOnEvent>>) =>
        h.tasks.close(h.taskId, { status: "dropped", reason: "cancelled", actor: "person" }),
    ],
  ])("the rule goes when %s ends the hold, and the event then ends nothing", async (_end, end) => {
    const h = await heldOnEvent();
    await h.update({
      task: h.taskId,
      hold: { until: new Date(h.until).toISOString(), reason, on_event: h.onEvent },
    });
    expect(h.waiting()).toHaveLength(1);
    await end(h);
    expect(h.waiting()).toEqual([]);
    const prompts = h.helper.promptCalls.length;
    const gate = h.tasks.get(h.taskId)?.gate ?? null;
    await h.closeRun();
    expect(h.helper.promptCalls).toHaveLength(prompts);
    expect(h.tasks.get(h.taskId)?.gate ?? null).toEqual(gate);
    expect(h.notify).not.toHaveBeenCalled();
  });

  it("a hold refused, or on an event nothing tells, makes no rule and writes no gate", async () => {
    const h = await heldOnEvent();
    const at = new Date(h.until).toISOString();
    expect(
      await h.update({
        task: h.taskId,
        hold: { until: at, reason, on_event: { integration: "github", event: "nothing-like-it" } },
      }),
    ).toContain("Nothing connected tells");
    expect(
      await h.update({
        task: h.taskId,
        hold: { until: at, reason, on_event: { ...h.onEvent, filter: { task: "NOPE-1" } } },
      }),
    ).toContain('No task is named "NOPE-1"');
    h.tasks.starts.setQueued(h.taskId, "unqueue-task", { actor: "person" });
    expect(
      await h.update({ task: h.taskId, hold: { until: at, reason, on_event: h.onEvent } }),
    ).toContain("is in the backlog");
    expect(h.scheduler.rules()).toEqual([]);
    expect(h.tasks.get(h.taskId)?.gate).toBeNull();
  });

  it("a hold on a connection whose Use on leaves the task's project out is refused naming the setting", async () => {
    // An approved plan, part 4: work with no project reaches only connections on All projects.
    const root = scratchDir("gm-hold-use-on-");
    const integrations = new IntegrationsService({
      bindings: [standInIntegration({ dir: root })],
      store: new IntegrationSettingsStore(`${root}/integrations`),
      projectOf: () => null,
    });
    const id = integrations.view().integrations[0]?.id as string;
    integrations.configure(id, { useOn: ["acme-api"] });
    const h = await heldOnEvent(integrations);
    expect(
      await h.update({
        task: h.taskId,
        hold: {
          until: new Date(h.until).toISOString(),
          reason,
          on_event: { integration: "Stand-in", event: "item_arrived" },
        },
      }),
    ).toContain(
      "Stand-in's Use on lists only some projects, so a rule that listens to it needs one of them as its project.",
    );
    // Unstarted side-effect work waits on an event by its own path, with no time.
    const launch = seedTask(h.tasks, {
      id: "announce-launch",
      title: "Announce the launch",
      status: "queued",
      shape: { kind: "chore", side_effect: true },
    });
    expect(
      await h.update({
        task: launch.id,
        hold: { reason, on_event: { integration: "Stand-in", event: "item_arrived" } },
      }),
    ).toContain("Stand-in's Use on lists only some projects");
    expect(h.tasks.get(launch.id)?.gate).toBeNull();
    expect(h.scheduler.rules()).toEqual([]);
    expect(h.tasks.get(h.taskId)?.gate).toBeNull();
  });

  it("a hold with no event makes no rule", async () => {
    const h = await heldOnEvent();
    expect(
      await h.update({ task: h.taskId, hold: { until: new Date(h.until).toISOString(), reason } }),
    ).toContain("Held");
    expect(h.scheduler.rules()).toEqual([]);
    expect(h.tasks.get(h.taskId)?.gate).toEqual({ kind: "at-time", until: h.until, reason });
  });
});

// An earlier task Part 3 and its review: a hold an earlier build saved on
// "Work ships in a release" waits on the work's first tag after the upgrade,
// and that tag ends it once, in the held task's own conversation.
describe("a hold saved on a release, after the move to tags", () => {
  const { clock, hostClock, stopped } = idleLadderHarness();
  const reason = "the release carrying the meter fix";

  it("ends once, with one steer naming the tag, when the work reaches a tag", async () => {
    const harness = await stopped();
    const { supervisor, tasks } = harness;
    const fix = seedTask(tasks, { id: "meter-fix", title: "Fix the meter", status: "running" });
    const until = harness.idleSince + minutes(6 * 60);
    // The rule and the gate as the build before the move saved them.
    const dir = tmpUserData();
    const older = openDatabase(dir, RELEASE_WAITS_TO_TAGS_VERSION - 1);
    new ScheduleStore(older).insert({
      id: "hold-release",
      spec: {
        kind: "event",
        integration: TASK_EVENTS_ID,
        event: "task_released",
        filter: { task: fix.key || fix.id },
      },
      prompt: `End the hold on ${harness.taskId} when this comes: ${reason}`,
      nextFire: clock.now,
      createdAt: clock.now,
      state: "enabled",
      revision: 1,
      cursor: "looked",
      connection: TASK_EVENTS_ID,
      task: harness.taskId,
    });
    older.close();
    expect(tasks.turns.hold(harness.taskId, { until, reason, ref: "hold-release" }).ok).toBe(true);
    const tag = "v1.4.0";
    const tagged = {
      holding: async (named: readonly TaskRecord[]) =>
        named.every((task) => TaskService.isClosed(task))
          ? { repoId: "meter", project: "meter", tag }
          : undefined,
    };
    const notify = vi.fn();
    const scheduler = new Scheduler({
      store: new ScheduleStore(openDatabase(dir)),
      notify,
      broadcastEvent: () => {},
      now: hostClock,
      events: withTaskEvents(tasks, undefined, tagged),
      endHold: (taskId, ruleId, events) => supervisor.holdRules.ran(taskId, ruleId, events),
    });
    supervisor.holdRules.bindRules(scheduler);
    lookOnClose(tasks, scheduler);
    expect(scheduler.rules().find((rule) => rule.id === "hold-release")?.spec).toMatchObject({
      event: "task_tagged",
      filter: { tasks: fix.key || fix.id },
    });

    const prompts = harness.helper.promptCalls.length;
    tasks.close(fix.id, { status: "done", reason: "merged", actor: "host" });
    await scheduler.settled();
    await settle();
    expect(harness.helper.promptCalls).toHaveLength(prompts + 1);
    expect(harness.helper.promptCalls.at(-1)).toContain(
      `The event this task was waiting for came (${reason}):`,
    );
    expect(harness.helper.promptCalls.at(-1)).toContain(`reached tag ${tag} in meter`);
    expect(tasks.get(harness.taskId)?.gate).toBeNull();
    expect(notify).not.toHaveBeenCalled();
    expect(scheduler.rules().find((rule) => rule.id === "hold-release")?.state).toBe("completed");

    // A later look finds the same tag: the hold is over and nothing more comes.
    await endTurn(harness.helper, harness.taskId, "The fix is tagged; replying.");
    scheduler.lookNow(TASK_EVENTS_ID);
    await scheduler.settled();
    await settle();
    expect(harness.helper.promptCalls).toHaveLength(prompts + 1);
  });
});

// Three tasks stood still for hours after the app update
// their hold waited for was installed, since nothing but its time, an outside
// event or a turn could end it. A hold names the update, and its install ends it.
describe("a hold an app update ends", () => {
  const { clock, stopped } = idleLadderHarness();
  const reason = "an app build carrying the story fix, installed where stories are prepared";

  async function heldForUpdate() {
    const harness = await stopped();
    const update = gmUpdateTask(harness);
    const until = new Date(harness.idleSince + minutes(23 * 60)).toISOString();
    return { ...harness, update, until };
  }

  it("ends once, with one steer, when its computer runs a newer app, and not before", async () => {
    const h = await heldForUpdate();
    h.supervisor.holdRules.appRan(null, "0.8.5-alpha.6");
    const text = await h.update({
      task: h.taskId,
      hold: { until: h.until, reason, on_update: {} },
    });
    expect(text).toContain("Held");
    expect(text).toContain("newer than 0.8.5-alpha.6");
    expect(h.tasks.get(h.taskId)?.gate).toMatchObject({
      kind: "at-time",
      reason,
      update: { device: null, from: "0.8.5-alpha.6" },
    });

    const prompts = h.helper.promptCalls.length;
    // The same version again, or another computer's update, ends nothing.
    h.supervisor.holdRules.appRan(null, "0.8.5-alpha.6");
    h.supervisor.holdRules.appRan("mac-mini", "0.8.5-alpha.7");
    await h.at(minutes(60));
    await h.supervisor.watch.sweepGates(clock.now);
    await settle();
    expect(h.helper.promptCalls).toHaveLength(prompts);
    expect(h.tasks.get(h.taskId)?.gate?.update).toBeDefined();

    h.supervisor.holdRules.appRan(null, "0.8.5-alpha.7");
    await settle();
    expect(h.helper.promptCalls).toHaveLength(prompts + 1);
    expect(h.helper.promptCalls.at(-1)).toContain(
      `The event this task was waiting for came (${reason}):`,
    );
    expect(h.helper.promptCalls.at(-1)).toContain("HeyGM 0.8.5-alpha.7 is installed");
    expect(h.tasks.get(h.taskId)?.gate).toBeNull();
    await endTurn(h.helper, h.taskId, "The refusal is gone; showing the merge card.");
    h.supervisor.holdRules.appRan(null, "0.8.5-alpha.8");
    await settle();
    expect(h.helper.promptCalls).toHaveLength(prompts + 1);
  });

  it("waits for the version it names, past any earlier update", async () => {
    const h = await heldForUpdate();
    h.supervisor.holdRules.appRan(null, "0.8.5-alpha.6");
    await h.update({
      task: h.taskId,
      hold: { until: h.until, reason, on_update: { version: "0.8.5-alpha.8" } },
    });
    const prompts = h.helper.promptCalls.length;
    h.supervisor.holdRules.appRan(null, "0.8.5-alpha.7");
    await settle();
    expect(h.helper.promptCalls).toHaveLength(prompts);
    h.supervisor.holdRules.appRan(null, "0.8.5");
    await settle();
    expect(h.helper.promptCalls).toHaveLength(prompts + 1);
    expect(h.tasks.get(h.taskId)?.gate).toBeNull();
  });

  it("refuses a hold no update could end, and writes nothing", async () => {
    const h = await heldForUpdate();
    expect(
      await h.update({ task: h.taskId, hold: { until: h.until, reason, on_update: {} } }),
    ).toContain("is not known now");
    h.supervisor.holdRules.appRan(null, "0.8.5-alpha.7");
    expect(
      await h.update({
        task: h.taskId,
        hold: { until: h.until, reason, on_update: { version: "0.8.5-alpha.7" } },
      }),
    ).toContain("already runs 0.8.5-alpha.7");
    expect(
      await h.update({
        task: h.taskId,
        hold: { until: h.until, reason, on_update: { version: "the next alpha" } },
      }),
    ).toContain("is not one");
    expect(h.tasks.get(h.taskId)?.gate).toBeNull();
  });
});

// A wait on another task's end is a link alone, so a hold's reply
// names the links already holding the task, and the GM sees a hold
// that would repeat one.
describe("a hold's reply", () => {
  const { stopped } = idleLadderHarness();

  it("names each task a link already holds the held task on", async () => {
    const harness = await stopped();
    const release = seedTask(harness.tasks, {
      id: "stable-release",
      title: "Promote a stable that lists Windows",
      status: "queued",
      startPolicy: "on-request",
    });
    const update = gmUpdateTask(harness);
    const hold = {
      until: new Date(harness.idleSince + minutes(48 * 60)).toISOString(),
      reason: "stable",
    };
    expect(await update({ task: harness.taskId, hold })).not.toContain("through a link");
    harness.tasks.graph.link(release.id, harness.taskId, "blocks", "gm");
    expect(await update({ task: harness.taskId, hold })).toContain(
      `It also waits on ${release.key} "Promote a stable that lists Windows" through a link, whose close wakes it.`,
    );
  });
});
