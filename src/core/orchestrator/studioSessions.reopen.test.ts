/**
 * Opening and reopening a helper's session (`StudioSessions`):
 * a start on the model and account the routing chose, a reopen after a quit
 * on the task's own model and effort, the work an update saves first, and a
 * recorded conversation reopened only in its own backend's shape.
 * Each case drives a real StudioSupervisor through the studio harness
 * (tests/helpers/studioHarness.ts) and reads what it answers, the cards and the record.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { HOME } from "@shared/deviceNames";
import type { GmEvent } from "@shared/events";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { levelDefaultReasoning, type WorkShape } from "@shared/routingPolicy";
import type { ComputerSignIns } from "@shared/signIns";
import { describe, expect, it, vi } from "vitest";
import { computerSelectors } from "../../../tests/helpers/accountSelectors";
import type { FakeSessionOptions } from "../../../tests/helpers/fakeSession";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  catalogLessRouter,
  type FakeHelper,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  reboot,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { PI_CONTROL_PROFILE } from "../pi/controlProfile";
import type { StudioMachines } from "../placed/studioMachines";
import type { SessionSpec } from "../session/session";
import { GM_RECIPIENT, InboxStore } from "../storage/inboxStore";
import { carryOnWords, RESTART_RESUMED_WORDS } from "../tasks/recordActivity";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import type { WorkspaceService } from "../workspace/workspaceService";
import { type HelperSpec, helperRenewedNote, helperRestartText } from "./studioSession";
import type { AccountAttachment } from "./studioSupervisorOptions";
import { type SaveThere, updatePauseLine } from "./studioUpdates";
import { RESTART_REPLAY_NOTE, renderWake } from "./wakes";

fakeStudioTimersEachTest();

/**
 * What the GM hears of a start its spawn answered before it ran:
 * every wake that names the task, once the start has run.
 */
async function startWakes(
  ops: readonly string[],
  handle: { taskId: string; started?: Promise<void> },
): Promise<string[]> {
  await handle.started;
  return ops.filter((line) => line.includes(`task ${handle.taskId} `));
}

/** The words of the wake naming the model that took a start the GM asked for. */
function startedOn(taskId: string, model: { named: string; took: string | null }): string {
  return renderWake({
    facts: {
      kind: "queued-started",
      task: { id: taskId, title: "Teach the colors" },
      model,
      asked: true,
    },
  });
}

/**
 * The words of the wake a failed start behind the GM's answer sends:
 * the refusal itself, and that the task is still open for start_now or a
 * drop (the person's answer on a review of an earlier task).
 */
function startFailed(taskId: string, title: string, error: string): string {
  return renderWake({
    facts: {
      kind: "queued-start-failed",
      task: { id: taskId, title },
      error,
      asked: true,
      open: true,
    },
  });
}

describe("StudioSupervisor", () => {
  // Startup must bind a signed-in model/account,
  // or explain why none serves, before a coding session can ask Pi for a key.
  it.each(["openai-codex", CLAUDE_PROVIDER_ID])(
    "starts work on an explicit %s model and isolated account",
    async (provider) => {
      const model = { provider, id: provider === "openai-codex" ? "gpt-5.5" : "claude-sonnet-5-5" };
      const helper = fakeHelper({ model });
      const selectForSpawn = vi.fn(() => "acct_signed_in");
      const { supervisor, tasks, sessionSpecs } = setup(helper, {
        realRouter: (db) => catalogLessRouter(db, [model]),
        accounts: {
          selectForSpawn,
          reselectForResume: () => ({ changed: false }),
          labelOf: () => "Personal",
        },
      });
      const { taskId } = await supervisor.intake.commission({
        title: "Read the project",
        intent: intentOf("read the project without changing it"),
        shape: { override_model_id: `${provider}/${model.id}` },
      });
      await tick();
      // The account is ranked for the routed model.
      expect(selectForSpawn).toHaveBeenCalledWith(taskId, provider, { model: model.id }, null);
      expect(sessionSpecs).toHaveLength(1);
      expect(sessionSpecs[0]?.model).toEqual(model);
      expect(sessionSpecs[0]?.binding).toMatchObject({ accountId: "acct_signed_in" });
      expect(tasks.get(taskId)?.accountId).toBe("acct_signed_in");
      expect(tasks.get(taskId)?.model).toBe(`${provider}/${model.id}`);
      expect(helper.promptCalls).toHaveLength(1);
    },
  );

  it.each(["empty-pool", "account-disappeared"])(
    "explains startup with %s without opening an account-less session",
    async (scenario) => {
      const model = { provider: "openai-codex", id: "gpt-5.5" };
      const { supervisor, sessionSpecs, ops } = setup(fakeHelper(), {
        realRouter: (db) => catalogLessRouter(db, scenario === "empty-pool" ? [] : [model]),
        accountlessServes: () => false,
        accounts: {
          selectForSpawn: () => undefined,
          reselectForResume: () => ({ changed: false }),
          labelOf: () => undefined,
        },
      });
      const handle = await supervisor.intake.commission({
        title: "Read the project",
        intent: intentOf("read the project"),
      });
      // The spawn answers before the start runs; the refusal
      // reaches the GM as the start-failed wake, in the same words.
      expect(await startWakes(ops, handle)).toEqual([
        startFailed(
          handle.taskId,
          "Read the project",
          scenario === "empty-pool"
            ? "No signed-in model can take this task now. Check your accounts and their allowance in Settings → AI and spending."
            : "No eligible account can serve the selected model now. Check your accounts and their allowance in Settings → AI and spending.",
        ),
      ]);
      expect(sessionSpecs).toHaveLength(0);
    },
  );

  // A fresh install signed in only to OpenRouter started its
  // helper with no model and no account, and the account-less session
  // failed as if the key had lapsed.
  it("starts a helper on an OpenRouter model under its key when OpenRouter is the only sign-in", async () => {
    const model = { provider: "openrouter", id: "~anthropic/claude-sonnet-latest" };
    const helper = fakeHelper({ model });
    const selectForSpawn = vi.fn(() => "acct_openrouter");
    const { supervisor, tasks, sessionSpecs } = setup(helper, {
      realRouter: (db) => catalogLessRouter(db, [model]),
      accountlessServes: () => false,
      accounts: {
        selectForSpawn,
        reselectForResume: () => ({ changed: false }),
        labelOf: () => "OpenRouter key",
      },
    });
    const { taskId } = await supervisor.intake.commission({
      title: "Read the project",
      intent: intentOf("read the project without changing it"),
    });
    await tick();
    expect(selectForSpawn).toHaveBeenCalledWith(taskId, "openrouter", { model: model.id }, null);
    expect(sessionSpecs).toHaveLength(1);
    expect(sessionSpecs[0]?.model).toEqual(model);
    expect(sessionSpecs[0]?.binding).toMatchObject({ accountId: "acct_openrouter" });
    expect(tasks.get(taskId)?.accountId).toBe("acct_openrouter");
    expect(tasks.get(taskId)?.model).toBe(`openrouter/${model.id}`);
    expect(helper.promptCalls).toHaveLength(1);
  });

  it("refuses in words a start no model can take when the account-less runtime serves none", async () => {
    const { supervisor, sessionSpecs, ops } = setup(fakeHelper(), {
      realRouter: (db) => catalogLessRouter(db, []),
      accountlessServes: () => false,
    });
    const handle = await supervisor.intake.commission({
      title: "Read the project",
      intent: intentOf("read the project"),
    });
    expect(await startWakes(ops, handle)).toEqual([
      startFailed(
        handle.taskId,
        "Read the project",
        "No signed-in model can take this task now. Check your accounts and their allowance in Settings → AI and spending.",
      ),
    ]);
    expect(sessionSpecs).toHaveLength(0);
  });

  it("still opens on the account-less runtime when it serves a model of its own", async () => {
    const helper = fakeHelper();
    const { supervisor, sessionSpecs } = setup(helper, {
      realRouter: (db) => catalogLessRouter(db, []),
      accountlessServes: () => true,
    });
    await supervisor.intake.commission({
      title: "Read the project",
      intent: intentOf("read the project"),
    });
    await tick();
    expect(sessionSpecs).toHaveLength(1);
    expect(sessionSpecs[0]?.model).toBeUndefined();
    expect(helper.promptCalls).toHaveLength(1);
  });

  it("binds the selected account at spawn and records usage under it (broker phase 4)", async () => {
    const helper = fakeHelper();
    const selectForSpawn = vi.fn(() => "acct_work2");
    const recordUsage = vi.fn();
    const accounts: AccountAttachment = {
      selectForSpawn,
      reselectForResume: () => ({ changed: false }),
      labelOf: () => "Work #2",
    };
    const { supervisor, sessionSpecs, tasks } = setup(helper, {
      accounts,
      routedModel: { provider: "openai-codex", id: "gpt-5.5" },
      recordUsage,
    });
    const { taskId } = await supervisor.intake.commission({
      title: "acct",
      intent: intentOf("do the work"),
    });
    await tick();
    expect(selectForSpawn).toHaveBeenCalledWith(taskId, "openai-codex", { model: "gpt-5.5" }, null);
    // The account is the session's binding: its own store, direct injection.
    expect(sessionSpecs[0]?.binding).toMatchObject({ accountId: "acct_work2" });
    expect(tasks.get(taskId)?.accountId).toBe("acct_work2");

    helper.emit({ type: "turn_end", taskId, usage: { input: 5, cost: 0.02 } });
    await tick();
    expect(recordUsage).toHaveBeenCalledWith(
      expect.objectContaining({ taskId, accountId: "acct_work2" }),
    );
  });

  it("records a typed cut-off on the helper's account, once per failed turn and never from words", async () => {
    const helper = {
      ...fakeHelper(),
      controlProfile: { ...PI_CONTROL_PROFILE, backgroundWork: "client", failureSignals: "typed" },
    } satisfies FakeHelper;
    const noteCutOff = vi.fn();
    const { supervisor } = setup(helper, {
      accounts: {
        selectForSpawn: () => "acct_claude",
        reselectForResume: () => ({ changed: false }),
        labelOf: () => "Claude",
      },
      routedModel: { provider: CLAUDE_PROVIDER_ID, id: "claude-opus" },
      noteCutOff,
    });
    const { taskId } = await supervisor.intake.commission({ title: "t", intent: intentOf("work") });
    await tick();
    const fail = (event: GmEvent) => {
      helper.emit(event);
      helper.emit({ type: "turn_end", taskId });
      helper.finishPrompt();
    };
    // A failure with no class is not a cut-off, whatever it says.
    fail({ type: "turn_failed", taskId, error: "403: permission_error" });
    await tick();
    expect(noteCutOff).not.toHaveBeenCalled();

    await supervisor.steer.steerHelper(taskId, "go on");
    await tick();
    fail({ type: "turn_failed", taskId, error: "Claude said no.", cutOff: { class: "refused" } });
    await tick();
    expect(noteCutOff).toHaveBeenCalledTimes(1);
    expect(noteCutOff).toHaveBeenCalledWith("acct_claude", { class: "refused" });
  });

  it("threads spawn_helper's model override into the routing decision", async () => {
    const helper = fakeHelper();
    const decideCalls: { shape: WorkShape }[] = [];
    const { supervisor } = setup(helper, {
      routedModel: { provider: "openai-codex", id: "gpt-6-astra" },
      onRouteDecide: (args) => decideCalls.push(args),
    });
    await supervisor.intake.commission({
      title: "Redesign the dock",
      intent: intentOf("use gpt-6-astra for this"),
      shape: { override_model_id: "gpt-6-astra" },
    });
    await tick();
    expect(decideCalls.at(-1)?.shape.override_model_id).toBe("gpt-6-astra");
  });

  it("wakes spawn_helper only when new work started on another model than the one named", async () => {
    const fable = { provider: CLAUDE_PROVIDER_ID, id: "claude-fable-5-1" };
    const spawn = async (helper: FakeHelper, named?: string) => {
      const { supervisor, tasks, ops } = setup(helper, { routedModel: fable });
      const handle = await supervisor.intake.commission({
        title: "Teach the colors",
        intent: intentOf("start it with a fable helper"),
        ...(named ? { shape: { override_model_id: named } } : {}),
      });
      // The spawn answers before the start runs: a model other
      // than the one named reaches the GM on the started wake.
      const wakes = await startWakes(ops, handle);
      await tick();
      return { handle, wakes, model: tasks.get(handle.taskId)?.model };
    };

    // The named model took it: that is no news, so no wake; the record
    // holds it, which the studio list reads.
    const served = await spawn(fakeHelper({ model: fable }), "claude-fable-5-1");
    expect(served.wakes).toEqual([]);
    expect(served.model).toBe(`${CLAUDE_PROVIDER_ID}/claude-fable-5-1`);
    // The session runs on another model than the one named: that one is what took it.
    const fellBack = await spawn(fakeHelper(), "claude-fable-5-1");
    expect(fellBack.wakes).toEqual([
      startedOn(fellBack.handle.taskId, { named: "claude-fable-5-1", took: "gm-mock/mock-1" }),
    ]);
    expect(fellBack.model).toBe("gm-mock/mock-1");
    const plain = await spawn(fakeHelper({ model: fable }));
    expect(plain.wakes).toEqual([]);
  });

  it("hands spawn_helper no model when none is recorded, never the named one", async () => {
    const helper = fakeHelper({ model: undefined });
    const { supervisor, tasks, ops } = setup(helper);
    const handle = await supervisor.intake.commission({
      title: "Teach the colors",
      intent: intentOf("start it with a fable helper"),
      shape: { override_model_id: "claude-fable-5-1" },
    });
    expect(await startWakes(ops, handle)).toEqual([
      startedOn(handle.taskId, { named: "claude-fable-5-1", took: null }),
    ]);
    expect(tasks.get(handle.taskId)?.model).toBeNull();
  });

  it("re-checks the account at a resume attachment point and moves to a sibling", async () => {
    const helper = fakeHelper();
    const accounts: AccountAttachment = {
      selectForSpawn: () => undefined,
      reselectForResume: vi.fn(() => ({ accountId: "acct_new", changed: true })),
      labelOf: () => "Work #2",
    };
    const reasoningChoice = vi.fn(() => "low" as const);
    const { supervisor, specs, sessionSpecs, tasks, events } = setup(helper, {
      accounts,
      reasoningChoice,
      routedModel: { provider: "openai-codex", id: "gpt-6.1-sol" },
    });
    // A task left idle by a previous process, bound to a removed account.
    seedTask(tasks, {
      id: "t-resume",
      title: "Old task",
      prompt: "old work",
      repoId: null,
      repoDir: "/tmp/repo",
      worktreeDir: "/tmp/wt",
      branch: "heygm/task-t-resume",
      sessionFile: "/tmp/old-session.jsonl",
      accountId: "acct_dead",
      status: "idle",
      createdAt: Date.now(),
    });

    await supervisor.steer.steerHelper("t-resume", "carry on");
    await tick();
    expect(accounts.reselectForResume).toHaveBeenCalledWith(
      "t-resume",
      "acct_dead",
      undefined,
      null,
    );
    expect(specs[0]).toMatchObject({ resumeToken: "/tmp/old-session.jsonl" });
    expect(reasoningChoice).not.toHaveBeenCalled();
    expect(specs[0]?.thinkingLevel).toBeUndefined();
    expect(sessionSpecs[0]?.binding).toMatchObject({ accountId: "acct_new" });
    expect(tasks.get("t-resume")?.accountId).toBe("acct_new");
    // The move is announced as a feed line, never silent.
    const note = events.find((event) => event.type === "gm_note");
    expect(note && "text" in note ? note.text : "").toContain('Task "Old task" moved to Work #2');
  });

  // The person: "a reopened task keeps its model". An update that
  // changes a Claude helper's instructions starts its conversation over,
  // with no transcript to restore a model from; the reopen asks for the
  // model and effort its routing chose, here or on a computer that runs work.
  describe("a reopen asks for the task's own model and effort", () => {
    const fable = { provider: CLAUDE_PROVIDER_ID, id: "claude-fable-5-1" };

    /** The next launch: a new supervisor over the same record and routing ledger. */
    function relaunch(
      h: ReturnType<typeof setup>,
      boot: FakeHelper,
      machines?: StudioMachines,
      accounts?: AccountAttachment,
    ) {
      const specs: HelperSpec[] = [];
      const fresh = reboot(
        h,
        vi.fn(async () => boot),
        {
          specs,
          ...(h.router
            ? { router: h.router as unknown as import("../routing/router").Router }
            : {}),
          ...(machines ? { machines } : {}),
          ...(accounts ? { accounts } : {}),
        },
      );
      return { fresh, specs };
    }

    const moves = (h: ReturnType<typeof setup>, taskId: string) =>
      h.tasks.timeline(taskId).filter((event) => event.kind === "note" && event.data?.servedModel);

    it("reopens a Fable helper at extra-high effort after a quit, with no model-move line", async () => {
      const helper = fakeHelper({ model: fable });
      const h = setup(helper, {
        routeResult: { choice: fable, bucket: "premium", rule: "R0" },
        reasoningChoice: () => "medium",
      });
      const { taskId } = await h.supervisor.intake.commission({
        title: "Project scopes",
        intent: intentOf("build it on fable at extra high reasoning"),
        shape: { override_model_id: "claude-fable-5-1", override_reasoning: "xhigh" },
      });
      await tick();
      expect(h.specs[0]).toMatchObject({ model: fable, thinkingLevel: "xhigh" });
      helper.finishPrompt();
      await tick();
      await h.supervisor.disposeAll();

      // The update changed its instructions: its conversation starts over,
      // and the client answers on whatever the reopen asked for.
      const boot = fakeHelper({ model: fable });
      const { fresh, specs } = relaunch(h, boot);
      await fresh.steer.steerHelper(taskId, "carry on");
      await tick();
      expect(specs[0]).toMatchObject({
        resumeToken: "/tmp/s1.jsonl",
        model: fable,
        thinkingLevel: "xhigh",
      });
      boot.emit({ type: "model_served", model: fable });
      expect(h.tasks.get(taskId)?.model).toBe(`${CLAUDE_PROVIDER_ID}/claude-fable-5-1`);
      expect(moves(h, taskId)).toEqual([]);
      await fresh.disposeAll();
    });

    it("reopens a moved task on the model it moved to, and a fallback on the model it asked for", async () => {
      const opus55 = { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-5-5" };
      const opus48 = { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-4-8" };
      const codex = { provider: "openai-codex", id: "gpt-6.1-sol" };
      const helper = fakeHelper({ model: opus55 });
      const h = setup(helper, {
        routedModel: opus55,
        helpers: [fakeHelper({ model: codex })],
        movePick: (shape) =>
          shape.override_model_id === "openai-codex/gpt-6.1-sol" ? codex : undefined,
        reasoningChoice: (ref) => (ref.provider === "openai-codex" ? "low" : undefined),
      });
      const { taskId } = await h.supervisor.intake.commission({
        title: "t",
        intent: intentOf("work"),
      });
      await tick();
      helper.finishPrompt();
      await tick();
      // Claude Code moved the session after a safeguard stopped a reply: a
      // fallback, never a routing choice.
      helper.emit({ type: "model_served", model: opus48, fallback: { from: opus55 } });
      expect(h.tasks.get(taskId)?.model).toBe(`${CLAUDE_PROVIDER_ID}/claude-opus-4-8`);
      await h.supervisor.disposeAll();

      const boot = fakeHelper({ model: opus55 });
      const reopened = relaunch(h, boot);
      await reopened.fresh.steer.steerHelper(taskId, "carry on");
      await tick();
      // No word on its effort and no Settings choice: the routed level's default.
      expect(reopened.specs[0]).toMatchObject({
        model: opus55,
        thinkingLevel: levelDefaultReasoning("high"),
      });
      boot.finishPrompt();
      await tick();

      expect(
        (
          await reopened.fresh.moves.requestMove(taskId, {
            by: "gm",
            model: "openai-codex/gpt-6.1-sol",
          })
        ).ok,
      ).toBe(true);
      await tick();
      expect(reopened.specs.at(-1)).toMatchObject({ model: codex, thinkingLevel: "low" });
      await reopened.fresh.disposeAll();
      const again = relaunch(h, fakeHelper({ model: codex }));
      await again.fresh.steer.steerHelper(taskId, "carry on");
      await tick();
      expect(again.specs[0]).toMatchObject({ model: codex, thinkingLevel: "low" });
      await again.fresh.disposeAll();
    });

    it("tells the GM once when a task answers on a model it did not ask for", async () => {
      const opus = { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-5-5" };
      const helper = fakeHelper({ model: fable });
      const h = setup(helper, {
        routeResult: { choice: fable, bucket: "premium", rule: "R0" },
        modelName: (model) => (model.id === fable.id ? "Fable 5.1" : "Opus 5.5"),
      });
      // The GM's lane as it really is, so a once-named wake goes out once.
      h.supervisor.setGmHooks({
        notifyOp: (wake, origin, ref) => h.inbox.enqueueWake(GM_RECIPIENT, wake, origin, ref),
        retryConverse: vi.fn(),
      });
      const { taskId } = await h.supervisor.intake.commission({
        title: "Orbit prototype",
        intent: intentOf("build it on fable"),
        shape: { override_model_id: "claude-fable-5-1" },
      });
      await tick();
      const notices = () =>
        h.inbox
          .allFor(GM_RECIPIENT)
          .filter((row) => row.facts?.kind === "model-unasked")
          .map((row) => renderWake(row));
      // The model asked for answers: nothing to tell.
      helper.emit({ type: "model_served", model: fable });
      expect(notices()).toEqual([]);
      // Its conversation opened on the client's default instead.
      helper.emit({ type: "model_served", model: opus });
      const key = h.tasks.get(taskId)?.key || taskId;
      expect(notices()).toEqual([
        `[gm-op] ${key} "Orbit prototype" now answers on Opus 5.5, not on Fable 5.1, the model it asked for: its conversation opened on Opus 5.5 although the app asked for Fable 5.1. The user named Fable 5.1 for this task.`,
      ]);
      helper.emit({ type: "model_served", model: fable });
      helper.emit({ type: "model_served", model: opus });
      expect(notices()).toHaveLength(1);
    });

    it("names the cause of a fallback, and says when the routing chose the model", async () => {
      const opus48 = { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-4-8" };
      const opus55 = { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-5-5" };
      const helper = fakeHelper({ model: opus55 });
      const h = setup(helper, { routedModel: opus55 });
      const { taskId } = await h.supervisor.intake.commission({
        title: "Read logs",
        intent: intentOf("go"),
      });
      await tick();
      helper.emit({
        type: "model_served",
        model: opus48,
        fallback: { from: opus55, category: "cyber" },
      });
      const key = h.tasks.get(taskId)?.key || taskId;
      expect(h.ops).toContain(
        `[gm-op] ${key} "Read logs" now answers on claude-opus-4-8, not on claude-opus-5-5, the model it asked for: Claude Code moved it after claude-opus-5-5's safeguards stopped a reply (cyber). The app's routing chose claude-opus-5-5; the user named no model.`,
      );
    });

    it("names at launch the tasks a quit paused, which carry on by themselves", async () => {
      const helper = fakeHelper({ model: fable });
      const finished = fakeHelper({ model: fable });
      const h = setup(helper, {
        routeResult: { choice: fable, bucket: "premium", rule: "R0" },
        helpers: [finished],
      });
      const { taskId } = await h.supervisor.intake.commission({
        title: "Project scopes",
        intent: intentOf("build it"),
      });
      await h.supervisor.intake.commission({
        title: "Skill packs",
        intent: intentOf("build it too"),
      });
      await tick();
      // The second task's turn ended; the first is mid-turn when the app quits.
      finished.finishPrompt();
      await tick();
      await h.supervisor.disposeAll();
      h.inbox.resetInFlight();
      const events: GmEvent[] = [];
      const fresh = reboot(
        h,
        vi.fn(async () => fakeHelper({ model: fable })),
        {
          broadcastEvent: (event) => events.push(event),
        },
      );
      fresh.watch.announceCarryOn();
      // Only the task whose turn the quit cut; the one that had finished waits.
      expect(events).toEqual([
        {
          type: "gm_note",
          text: carryOnWords([
            { key: h.tasks.get(taskId)?.key || taskId, title: "Project scopes" },
          ]),
        },
      ]);
      await fresh.disposeAll();
    });

    // An update's deliberate abort remains a pause, not a recovery failure.
    it("records restart recovery without a wake while an update pauses its turn", async () => {
      const helper = fakeHelper();
      const h = setup(helper);
      const { taskId } = await h.supervisor.intake.commission({
        title: "Update observation",
        intent: intentOf("keep working"),
      });
      await tick();
      h.tasks.placement.setDevice(taskId, "mac-mini");
      const wakesBefore = h.ops.length;
      await h.supervisor.updates.pauseForUpdate("mac-mini");
      const paused = h.supervisor.facts.studioStatus(taskId)[0]?.restart;
      expect(paused?.text).toContain("is being updated");
      helper.emit({ type: "turn_failed", taskId, error: "The turn was aborted for the update." });
      helper.emit({ type: "request_started" });
      expect(h.supervisor.facts.studioStatus(taskId)[0]?.restart).toEqual(paused);
      expect(h.ops).toHaveLength(wakesBefore);
      await h.supervisor.disposeAll();
    });

    // docs/devices.md, "Restarting": a restart's pause names it as a restart.
    it("records a pause for its computer's restart as one, on its record and its timeline", async () => {
      const helper = fakeHelper();
      const h = setup(helper, { restartingOf: (deviceId) => deviceId === "mac-mini" });
      const { taskId } = await h.supervisor.intake.commission({
        title: "Restart observation",
        intent: intentOf("keep working"),
      });
      await tick();
      h.tasks.placement.setDevice(taskId, "mac-mini");
      await h.supervisor.updates.pauseForUpdate("mac-mini");
      expect(h.supervisor.facts.studioStatus(taskId)[0]?.restart?.text).toContain(
        "is being restarted",
      );
      const notes = h.tasks
        .timeline(taskId)
        .filter((event) => event.kind === "note" && event.text?.startsWith("paused while"))
        .map((event) => event.text);
      expect(notes).toEqual([expect.stringMatching(/^paused while HeyGM on .+ is restarted$/)]);
      await h.supervisor.disposeAll();
    });

    // A lane sweep while the update holds the lane - the minute's
    // sweep, or its computer's work catching up - read the computer as out of
    // reach and replaced the pause's restart record, flaking placedUpdateSave's
    // resumed-turn case under load. With this computer's own update below, a
    // bounded check over each kind of update, swept while it holds the lane.
    it.each([
      ["updated", false],
      ["restarted", true],
    ])(
      "keeps the pause for its computer being %s as the restart record through a lane sweep",
      async (_done, restarting) => {
        const helper = fakeHelper();
        const h = setup(
          helper,
          restarting ? { restartingOf: (deviceId) => deviceId === "mac-mini" } : {},
        );
        const { taskId } = await h.supervisor.intake.commission({
          title: "Update sweep",
          intent: intentOf("keep working"),
        });
        await tick();
        h.tasks.placement.setDevice(taskId, "mac-mini");
        await h.supervisor.updates.pauseForUpdate("mac-mini");
        const restart = () => h.supervisor.facts.studioStatus(taskId)[0]?.restart;
        const paused = restart();
        await h.supervisor.watch.sweepTaskLane(taskId, Date.now());
        expect(restart()).toEqual(paused);
        await h.supervisor.disposeAll();
      },
    );

    // An earlier task (an earlier task's approved stop-and-resume update): this computer's
    // own update saves its studio's work, and the restart carries it on once.
    describe("saving work before this computer's update", () => {
      /**
       * A helper whose session stops safely, as Pi's and Claude's do: it
       * names the call it still runs, and the test either lets that call
       * finish (`stopped`, which cuts the turn) or sees the stop withdrawn.
       */
      function safelyStoppingHelper(options: FakeSessionOptions = {}) {
        const helper = fakeHelper(options);
        const stops: { signal?: AbortSignal; finish: () => void }[] = [];
        helper.stopSafely = (stop) =>
          new Promise((resolve) => {
            // No prompt is running yet: nothing to wait for, and the next is refused.
            if (!helper.isStreaming()) {
              resolve("stopped");
              return;
            }
            stop?.waiting?.([{ callId: "call-1", toolName: "bash" }]);
            stop?.signal?.addEventListener("abort", () => resolve("withdrawn"), { once: true });
            stops.push({
              signal: stop?.signal,
              finish: () => {
                stop?.waiting?.([]);
                resolve("stopped");
                helper.finishPrompt();
              },
            });
          });
        return Object.assign(helper, { stops });
      }

      const updateRows = (h: ReturnType<typeof setup>, taskId: string) =>
        h.inbox
          .allFor(taskId)
          .filter((row) => row.facts?.kind === "turn-resumed")
          .map((row) => row.facts);

      // A lane sweep while this computer's update holds the lane
      // named the task's subscription instead, replacing the stop's restart record;
      // swept while the stop waits on the turn's call and again once it was cut.
      it("keeps the stop for this computer's update as the restart record through lane sweeps", async () => {
        const helper = safelyStoppingHelper();
        const h = setup(helper);
        const { taskId } = await h.supervisor.intake.commission({
          title: "Release notes",
          intent: intentOf("write the notes"),
        });
        await tick();
        const saving = h.supervisor.updates.saveForUpdate();
        const restart = () => h.supervisor.facts.studioStatus(taskId)[0]?.restart;
        const stopped = restart();
        await h.supervisor.watch.sweepTaskLane(taskId, Date.now());
        expect(restart()).toEqual(stopped);
        helper.stops[0]?.finish();
        expect(await saving).toBe("saved");
        await h.supervisor.watch.sweepTaskLane(taskId, Date.now());
        expect(restart()).toEqual(stopped);
        await h.supervisor.disposeAll();
      });

      it("waits for the running call, holds new words, and carries the turn on after the restart", async () => {
        let now = 1000;
        const helper = safelyStoppingHelper();
        const h = setup(helper, { now: () => now });
        const { taskId } = await h.supervisor.intake.commission({
          title: "Release notes",
          intent: intentOf("write the notes"),
        });
        await tick();
        expect(helper.promptCalls).toHaveLength(1);
        const waiting: string[][] = [];
        const saving = h.supervisor.updates.saveForUpdate({
          waiting: (tasks) => waiting.push(tasks),
        });
        expect(waiting.at(-1)).toEqual(["Release notes"]);
        // The person's words while it saves wait on the lane, never steered in.
        expect(
          await h.supervisor.steer.steerHelper(taskId, "Mention the new keys too", "person"),
        ).toBe("recorded-held");
        expect(helper.steer).not.toHaveBeenCalled();
        let saved = false;
        void saving.then(() => {
          saved = true;
        });
        await tick();
        expect(saved).toBe(false);
        // The call it ran finishes, and only then is the turn cut.
        helper.stops[0]?.finish();
        expect(await saving).toBe("saved");
        expect(waiting.at(-1)).toEqual([]);
        expect(updateRows(h, taskId)).toEqual([{ kind: "turn-resumed", stopped: "update" }]);
        expect(h.supervisor.updates.resumingAfterUpdate()).toEqual(["Release notes"]);
        // This computer's own update names no computer,
        // so the feed's one line says so instead of "on undefined".
        await tick();
        const paused = h.events.flatMap((event) =>
          event.type === "gm_note" && event.text.startsWith("Release notes paused")
            ? [event.text]
            : [],
        );
        expect(paused).toEqual([updatePauseLine("Release notes", undefined)]);
        expect(paused[0]).not.toContain("undefined");
        // A second ask for the same update joins the first.
        expect(await h.supervisor.updates.saveForUpdate()).toBe("saved");
        expect(helper.stops).toHaveLength(1);

        await h.supervisor.disposeAll();
        h.inbox.resetInFlight();
        const resumed = fakeHelper();
        const fresh = reboot(
          h,
          vi.fn(async () => resumed),
          {
            tasks: new TaskService({ db: h.db, repos: h.repos, strict: true, now: () => now }),
            now: () => now,
          },
        );
        now += 100_000;
        await fresh.watch.sweepInbox(now);
        await tick();
        // One turn carries it on, with why it stopped before the words that waited.
        expect(resumed.promptCalls).toHaveLength(1);
        const served = resumed.promptCalls[0] ?? "";
        expect(served).toContain("while HeyGM was updated");
        expect(served).toContain("Mention the new keys too");
        expect(served.indexOf("while HeyGM was updated")).toBeLessThan(
          served.indexOf("Mention the new keys too"),
        );
        await fresh.disposeAll();
      });

      it("lets the turn go on with Update later and steers in what waited", async () => {
        const helper = safelyStoppingHelper();
        const h = setup(helper);
        const { taskId } = await h.supervisor.intake.commission({
          title: "Release notes",
          intent: intentOf("write the notes"),
        });
        await tick();
        const later = new AbortController();
        const saving = h.supervisor.updates.saveForUpdate({ signal: later.signal });
        await h.supervisor.steer.steerHelper(taskId, "Mention the new keys too", "person");
        later.abort();
        expect(await saving).toBe("withdrawn");
        await tick();
        // Nothing was cut: the turn runs on, and nothing carries it on later.
        expect(helper.isStreaming()).toBe(true);
        expect(updateRows(h, taskId)).toEqual([]);
        expect(h.supervisor.updates.resumingAfterUpdate()).toEqual([]);
        expect(helper.steer).toHaveBeenCalledTimes(1);
        expect(helper.steer.mock.calls[0]?.[0]).toContain("Mention the new keys too");
        await h.supervisor.disposeAll();
      });

      it("leaves an idle task as it was and starts nothing until the update is let go", async () => {
        const helper = safelyStoppingHelper();
        const h = setup(helper);
        const { taskId } = await h.supervisor.intake.commission({
          title: "Release notes",
          intent: intentOf("write the notes"),
        });
        await tick();
        helper.finishPrompt();
        await tick();
        expect(await h.supervisor.updates.saveForUpdate()).toBe("saved");
        // Already idle: no stop, no row that would wake it after the restart.
        expect(helper.stops).toEqual([]);
        expect(updateRows(h, taskId)).toEqual([]);
        await h.supervisor.steer.steerHelper(taskId, "One more paragraph", "person");
        await tick();
        expect(helper.promptCalls).toHaveLength(1);
        // The update did not replace the copy: what waited goes now.
        h.supervisor.updates.releaseUpdate();
        await tick();
        expect(helper.promptCalls).toHaveLength(2);
        expect(helper.promptCalls[1]).toContain("One more paragraph");
        await h.supervisor.disposeAll();
      });

      // From review: a turn a helper carries on by itself after the
      // update stopped its earlier one stops too, and the save waits for it.
      it("stops a turn a helper carries on by itself after its earlier turn stopped, and waits for it before the copy is replaced", async () => {
        const notes = safelyStoppingHelper();
        const keys = safelyStoppingHelper();
        const h = setup(notes, { helpers: [keys] });
        await h.supervisor.intake.commission({
          title: "Release notes",
          intent: intentOf("write the notes"),
        });
        await tick();
        const second = await h.supervisor.intake.commission({
          title: "Key list",
          intent: intentOf("list the keys"),
        });
        await tick();
        let saved = false;
        const saving = h.supervisor.updates.saveForUpdate();
        void saving.then(() => {
          saved = true;
        });
        // The key list's call finishes and its turn stops; its client then goes on by itself.
        keys.stops[0]?.finish();
        await tick();
        keys.emit({ type: "continuation_started" });
        await tick();
        // The release notes' turn stops too, and the save still waits for the later turn.
        notes.stops[0]?.finish();
        await tick();
        expect(saved).toBe(false);
        keys.emit({ type: "continuation_ended" });
        expect(await saving).toBe("saved");
        // One row carries the key list on after the restart, for both its turns.
        expect(updateRows(h, second.taskId)).toEqual([{ kind: "turn-resumed", stopped: "update" }]);
        // Both resume after the restart, in no order of their own.
        expect(h.supervisor.updates.resumingAfterUpdate().sort()).toEqual([
          "Key list",
          "Release notes",
        ]);
        await h.supervisor.disposeAll();
      });

      // The same review: a computer that runs work stops such a turn there,
      // and this Mac holds it as the update's, carried on by the same row.
      it("holds a turn a helper carries on by itself on a computer whose update stopped its earlier turn", async () => {
        const helper = fakeHelper();
        const h = setup(helper);
        const { taskId } = await h.supervisor.intake.commission({
          title: "Release notes",
          intent: intentOf("write the notes"),
        });
        await tick();
        h.tasks.placement.setDevice(taskId, "mac-mini");
        let save = () => {};
        const there: SaveThere = {
          save: () =>
            new Promise((resolve) => {
              save = () => resolve({ stopped: [taskId] });
            }),
          release: async () => ({ stopped: [taskId], withdrawn: [] }),
        };
        const wakes = h.ops.length;
        const saving = h.supervisor.updates.pauseForUpdate("mac-mini", { there });
        // The computer stops the turn there, then the one its client carries on by itself.
        helper.failPrompt("The turn was stopped for the update.");
        await tick();
        helper.emit({ type: "continuation_started" });
        await tick();
        helper.emit({
          type: "continuation_ended",
          error: "The turn was stopped for the update.",
        });
        await tick();
        save();
        expect(await saving).toBe("saved");
        // Both ends were the update's pause: nothing failed, nobody was woken, one row carries it on.
        expect(h.tasks.timeline(taskId).some((event) => event.kind === "failed")).toBe(false);
        expect(h.ops).toHaveLength(wakes);
        expect(updateRows(h, taskId)).toEqual([
          { kind: "turn-resumed", stopped: "update", computer: "mac-mini" },
        ]);
        await h.supervisor.disposeAll();
      });

      // This Mac lost the update while a call there still ran. On its return
      // the computer's let-go names that stop withdrawn, or names nothing
      // when the drop took the save before it arrived there.
      it.each([
        ["that stop withdrawn", true],
        ["no save there", false],
      ])(
        "takes back a held turn's pause and row when a computer that lost its update comes back with %s",
        async (_case, withdrawn) => {
          const helper = fakeHelper();
          const h = setup(helper);
          const { taskId } = await h.supervisor.intake.commission({
            title: "Release notes",
            intent: intentOf("write the notes"),
          });
          await tick();
          h.tasks.placement.setDevice(taskId, "mac-mini");
          // The computer drops while it saves and stays away past the update's wait.
          const away: SaveThere = {
            save: async () => {
              throw new Error("That computer is out of reach.");
            },
            release: async () => undefined,
          };
          await expect(
            h.supervisor.updates.pauseForUpdate("mac-mini", { there: away }),
          ).rejects.toThrow();
          h.supervisor.updates.resumeAfterUpdate("mac-mini");
          await tick();
          expect(updateRows(h, taskId)).toHaveLength(1);
          // Back in reach with its call still running: its let-go stopped nothing.
          await h.supervisor.updates.letGoReturned("mac-mini", {
            save: async () => ({ stopped: [] }),
            release: async () => ({ stopped: [], withdrawn: withdrawn ? [taskId] : [] }),
          });
          expect(updateRows(h, taskId)).toEqual([]);
          // The same turn ends with its own words, and nothing carries it on.
          helper.emit({ type: "assistant_delta", taskId, text: "Wrote the notes." });
          helper.finishPrompt();
          await tick();
          expect(h.tasks.get(taskId)?.outcome).toBe("Wrote the notes.");
          expect(helper.promptCalls).toHaveLength(1);
          await h.supervisor.disposeAll();
        },
      );

      // Review an earlier task: the let-go a computer's return asks for speaks only for
      // the rows and restart record there were when it was asked; a turn Update
      // now cut while that answer was on its way keeps its carry-on row and the
      // newer update's restart record, whether its cut turn ends before or after the answer.
      it.each([
        ["after", false],
        ["before", true],
      ])(
        "keeps the row and restart record of a turn Update now cut while a returning computer's let-go was answered, the cut turn ending %s the answer",
        async (_when, endsFirst) => {
          const helper = fakeHelper();
          const h = setup(helper);
          const { taskId } = await h.supervisor.intake.commission({
            title: "Release notes",
            intent: intentOf("write the notes"),
          });
          await tick();
          h.tasks.placement.setDevice(taskId, "mac-mini");
          let answer = () => {};
          const answered = new Promise<void>((resolve) => {
            answer = resolve;
          });
          const returned = h.supervisor.updates.letGoReturned("mac-mini", {
            save: async () => ({ stopped: [] }),
            release: async () => {
              await answered;
              return { stopped: [], withdrawn: [taskId] };
            },
          });
          await h.supervisor.updates.pauseForUpdate("mac-mini");
          const cutRow = [{ kind: "turn-resumed", stopped: "update", computer: "mac-mini" }];
          expect(updateRows(h, taskId)).toEqual(cutRow);
          if (endsFirst) {
            helper.finishPrompt();
            await tick();
          }
          answer();
          await returned;
          expect(updateRows(h, taskId)).toEqual(cutRow);
          expect(h.supervisor.facts.studioStatus(taskId)[0]?.restart?.text).toContain(
            "is being updated",
          );
          // The cut turn ends as its pause, and the carried-on request starts: the
          // record of that newer update says it resumed.
          if (!endsFirst) {
            helper.finishPrompt();
            await tick();
          }
          helper.emit({ type: "request_started" });
          expect(h.supervisor.facts.studioStatus(taskId)[0]?.restart?.text).toBe(
            RESTART_RESUMED_WORDS,
          );
          await h.supervisor.disposeAll();
        },
      );

      it("sends a turn's words again when the update holds it before its model takes it", async () => {
        const helper = safelyStoppingHelper();
        const h = setup(helper);
        const { taskId } = await h.supervisor.intake.commission({
          title: "Release notes",
          intent: intentOf("write the notes"),
        });
        await tick();
        helper.finishPrompt();
        await tick();
        // Its next turn has begun and not reached its model when the save begins.
        let saving: Promise<string> | undefined;
        const setActivity = h.tasks.turns.setActivity.bind(h.tasks.turns);
        vi.spyOn(h.tasks.turns, "setActivity").mockImplementation((...args) => {
          const result = setActivity(...args);
          if (args[0] === taskId && args[1] === "running" && !saving)
            saving = h.supervisor.updates.saveForUpdate();
          return result;
        });
        await h.supervisor.steer.steerHelper(taskId, "One more paragraph", "person");
        await tick();
        expect(saving).toBeDefined();
        expect(await saving).toBe("saved");
        await tick();
        expect(helper.promptCalls).toHaveLength(1);
        expect(updateRows(h, taskId)).toEqual([]);
        expect(h.inbox.allFor(taskId).map((row) => [row.text, row.deliveredAt])).toEqual([
          [expect.stringContaining("One more paragraph"), null],
        ]);
        h.supervisor.updates.releaseUpdate();
        await tick();
        expect(helper.promptCalls).toHaveLength(2);
        expect(helper.promptCalls[1]).toContain("One more paragraph");
        await h.supervisor.disposeAll();
      });
    });

    // An earlier task also covers a work computer restarting while its home stays open.
    it("records restart recovery without a wake when the work computer reopens", async () => {
      const helper = fakeHelper();
      const h = setup(helper);
      const { taskId } = await h.supervisor.intake.commission({
        title: "Work computer recovery",
        intent: intentOf("keep working"),
      });
      await tick();
      h.tasks.placement.setDevice(taskId, "mac-mini");
      const wakesBefore = h.ops.length;
      h.supervisor.placedReopened(taskId);
      expect(h.supervisor.facts.studioStatus(taskId)[0]?.restart?.text).toContain(
        "has not confirmed a new request",
      );
      helper.emit({ type: "request_started" });
      expect(h.supervisor.facts.studioStatus(taskId)[0]?.restart?.text).toBe(RESTART_RESUMED_WORDS);
      expect(h.ops).toHaveLength(wakesBefore);
      expect(helper.steer).not.toHaveBeenCalled();
      await h.supervisor.disposeAll();
    });

    // Answer from recorded recovery, without steering the studio.
    it.each(["resumed", "refused", "no saved conversation", "held", "remote running", "guided"])(
      "records restart recovery without a wake: %s",
      async (outcome) => {
        let now = 1000;
        const original = fakeHelper();
        const h = setup(original, { now: () => now });
        const { taskId } = await h.supervisor.intake.commission({
          title: "Restart observation",
          intent: intentOf("keep working"),
        });
        await tick();
        await h.supervisor.disposeAll();
        h.inbox.resetInFlight();
        const recoveredTasks = new TaskService({
          db: h.db,
          repos: h.repos,
          strict: true,
          now: () => now,
        });
        if (outcome === "no saved conversation") h.tasks.turns.setSessionFile(taskId, null);
        if (outcome === "remote running") {
          h.tasks.placement.setDevice(taskId, "mac-mini");
          h.tasks.turns.setActivity(taskId, "running");
          h.inbox.deleteFor(taskId);
        }
        const resumed = fakeHelper();
        const open = vi.fn(async () => {
          if (outcome === "refused") throw new Error("The saved conversation could not be opened.");
          return resumed;
        });
        const wake = vi.fn();
        const fresh = reboot(h, open, {
          tasks: recoveredTasks,
          now: () => now,
          ...(outcome === "held"
            ? {
                serveability: {
                  cutOff: () => ({ class: "signed_out" as const, since: 500 }),
                  providerName: () => "Claude",
                },
              }
            : {}),
        });
        fresh.setGmHooks({ notifyOp: wake, retryConverse: vi.fn() });
        // Before the sweep there is no evidence of an automatic continuation.
        fresh.watch.announceCarryOn();
        expect(fresh.facts.studioStatus(taskId)[0]?.restart?.text).toContain(
          "has not started a request yet",
        );
        if (outcome === "held") h.tasks.placement.setAccountId(taskId, "test-account");
        now += 100_000;
        if (outcome === "guided")
          await fresh.steer.steerHelper(taskId, "Please check the restart", "person");
        else await fresh.watch.sweepInbox(now);
        // #1083: with no saved conversation it opens a new one and goes on there.
        if (outcome === "resumed" || outcome === "no saved conversation") {
          await tick();
          expect(resumed.promptCalls).toHaveLength(1);
          resumed.emit({
            type: "input_read",
            textSha256: createHash("sha256").update(resumed.promptCalls[0]!).digest("hex"),
          });
          resumed.emit({ type: "request_started" });
          expect(fresh.facts.studioStatus(taskId)[0]?.restart).toEqual({
            at: new Date(now).toISOString(),
            text: RESTART_RESUMED_WORDS,
          });
          expect(
            h.tasks
              .timeline(taskId)
              .filter(
                (row) =>
                  (row.data?.restartOutcome as { outcome?: string } | undefined)?.outcome ===
                  "resumed",
              ),
          ).toHaveLength(1);
        } else {
          const expected =
            outcome === "held"
              ? "sign-in or allowance"
              : outcome === "remote running"
                ? "computer is out of reach"
                : outcome === "guided"
                  ? "new guidance arrived"
                  : "could not be opened";
          expect(fresh.facts.studioStatus(taskId)[0]?.restart?.text).toContain(expected);
        }
        expect(wake).not.toHaveBeenCalled();
        expect(resumed.steer).not.toHaveBeenCalled();
        const recorded = fresh.facts.studioStatus(taskId)[0]?.restart;
        await fresh.disposeAll();
        const readOnly = reboot(
          h,
          vi.fn(async () => fakeHelper()),
          { tasks: recoveredTasks },
        );
        expect(readOnly.facts.studioStatus(taskId)[0]?.restart).toEqual(recorded);
        await readOnly.disposeAll();
      },
    );

    it("reopens a task on a computer that runs work asking for its own model and effort", async () => {
      const helper = fakeHelper({ model: fable });
      const h = setup(helper, {
        routeResult: { choice: fable, bucket: "premium", rule: "R0" },
        reasoningChoice: () => "xhigh",
      });
      const { taskId } = await h.supervisor.intake.commission({
        title: "Skill packs",
        intent: intentOf("build it on fable"),
      });
      await tick();
      helper.finishPrompt();
      await tick();
      await h.supervisor.disposeAll();
      // The record now names the Mac mini, where its working copy lives.
      h.tasks.placement.setDevice(taskId, "mac-mini");
      const boot = fakeHelper({ model: fable });
      const opened: SessionSpec[] = [];
      const factory = {
        backend: "claude" as const,
        controlProfile: PI_CONTROL_PROFILE,
        open: async (spec: SessionSpec) => {
          opened.push(spec);
          return boot;
        },
      };
      const machines = {
        computers: () => [],
        folders: () => ({ work: "/Users/kun/work/wt", sessions: "/Users/kun/work/sessions" }),
        factories: () => ({ claude: factory, pi: { ...factory, backend: "pi" as const } }),
        ready: () => true,
        nameOf: () => "Kun's Mac mini",
        placeOf: () => ({ where: "on Kun's Mac mini", name: "Kun's Mac mini" }),
        served: async () => ({ accounts: new Map() }),
        // It has said nothing of its sign-ins yet.
        signInsOf: async () => null,
        servingAccount: () => undefined,
        accountOf: () => undefined,
        cutOffOf: () => undefined,
        knows: () => false,
      } as unknown as StudioMachines;
      const { fresh, specs } = relaunch(h, boot, machines);
      await fresh.steer.steerHelper(taskId, "carry on");
      await tick();
      expect(specs[0]).toMatchObject({
        machineId: "mac-mini",
        model: fable,
        thinkingLevel: "xhigh",
      });
      expect(opened[0]).toMatchObject({ machine: "mac-mini", model: fable });
      await fresh.disposeAll();
    });
    // The person's claude-midtask answer (stay): a conversation on a
    // computer's Claude account stays on it, waiting out a spent allowance,
    // rather than moving to whichever account there ranks first now.
    // It keeps that account only while it still lists the task's model there
    // (docs/work-mode.md, "Its own sign-ins").
    it.each([
      { workLists: "claude-fable-5-1", binds: "claude-work", moves: false },
      { workLists: "claude-sonnet-5-5", binds: "claude-personal", moves: true },
    ])(
      "reopens a task on a computer that runs work on the Claude account it ran on there while it lists the model ($workLists binds $binds)",
      async ({ workLists, binds, moves }) => {
        const helper = fakeHelper({ model: fable });
        const h = setup(helper, {
          routeResult: { choice: fable, bucket: "premium", rule: "R0" },
        });
        const { taskId } = await h.supervisor.intake.commission({
          title: "Skill packs",
          intent: intentOf("build it on fable"),
        });
        await tick();
        helper.finishPrompt();
        await tick();
        await h.supervisor.disposeAll();
        h.tasks.placement.setDevice(taskId, "mac-mini");
        const boot = fakeHelper({ model: fable });
        const opened: SessionSpec[] = [];
        const factory = {
          backend: "claude" as const,
          controlProfile: PI_CONTROL_PROFILE,
          open: async (spec: SessionSpec) => {
            opened.push(spec);
            return boot;
          },
        };
        const claudeRow = (id: string) => ({
          id,
          providerId: CLAUDE_PROVIDER_ID,
          kind: "subscription_oauth" as const,
          label: id,
          enabled: true,
          connected: true,
          pinned: false,
          createdAt: 1,
          claudeLogin: "own-folder" as const,
        });
        const resetsAt = Date.now() + 3_600_000;
        const report: ComputerSignIns = {
          providers: [],
          quota: null,
          accounts: [
            {
              ...claudeRow("claude-work"),
              cutOff: { class: "no_headroom", since: Date.now(), resetsAt },
            },
            claudeRow("claude-personal"),
          ],
          served: [
            {
              accountId: "claude-work",
              models: [{ provider: CLAUDE_PROVIDER_ID, id: workLists }],
            },
            { accountId: "claude-personal", models: [fable] },
          ],
        };
        // The resume is chosen by that computer's selector, over what it said, as the home wires it.
        // Its ledger names the model the task routed to, which a resume picks again for.
        const recordAccount = vi.fn(() => 0);
        const selectors = computerSelectors(() => report, {
          decisions: {
            recordAccount,
            latestRouting: () => ({ provider: CLAUDE_PROVIDER_ID, model: fable.id }) as never,
          },
        });
        const accounts: AccountAttachment = {
          selectForSpawn: () => undefined,
          reselectForResume: (id, accountId, model, deviceId) =>
            selectors.at(deviceId ?? null).reselectForResume(id, accountId, model),
          labelOf: vi.fn((accountId: string, deviceId?: string | null) =>
            selectors.at(deviceId ?? null).labelOf(accountId),
          ),
        };
        const machines = {
          computers: () => [],
          folders: () => ({ work: "/Users/kun/work/wt", sessions: "/Users/kun/work/sessions" }),
          factories: () => ({ claude: factory, pi: { ...factory, backend: "pi" as const } }),
          ready: () => true,
          nameOf: () => "Kun's Mac mini",
          placeOf: () => ({ where: "on Kun's Mac mini", name: "Kun's Mac mini" }),
          // The work account's allowance there is spent, so the personal one ranks first now.
          served: async () => ({ accounts: new Map([[CLAUDE_PROVIDER_ID, "claude-personal"]]) }),
          signInsOf: async () => report,
          servingAccount: () => undefined,
          accountOf: () => "claude-work@mac-mini",
          cutOffOf: () => undefined,
          knows: () => false,
        } as unknown as StudioMachines;
        const { fresh } = relaunch(h, boot, machines, accounts);
        await fresh.steer.steerHelper(taskId, "carry on");
        await tick();
        expect(opened[0]?.binding).toMatchObject({ backend: "claude", accountId: binds });
        // A move there is written to the record by that computer's id for the
        // account, and its note names the account as that computer labels it.
        if (moves) expect(h.tasks.get(taskId)?.accountId).toBe("claude-personal");
        expect(recordAccount).toHaveBeenCalledTimes(moves ? 1 : 0);
        if (moves)
          expect(recordAccount).toHaveBeenCalledWith(
            expect.objectContaining({ accountId: "claude-personal@mac-mini" }),
          );
        expect(accounts.labelOf).toHaveBeenCalledTimes(moves ? 1 : 0);
        if (moves) expect(accounts.labelOf).toHaveBeenCalledWith("claude-personal", "mac-mini");
        await fresh.disposeAll();
      },
    );
  });

  it("reopens a recorded conversation only in its own backend's shape, and says when it starts fresh", async () => {
    const helper = fakeHelper();
    const { supervisor, specs, sessionSpecs, tasks } = setup(helper);
    // A record whose token is not a Pi session file (another backend's id):
    // Pi cannot reopen it, so the helper starts over rather than failing.
    seedTask(tasks, {
      id: "t-foreign",
      title: "Old task",
      prompt: "old work",
      repoId: null,
      repoDir: "/tmp/repo",
      worktreeDir: "/tmp/wt",
      branch: "heygm/task-t-foreign",
      sessionFile: "0f3a2c1e-5b6d-4e7f-8a9b-0c1d2e3f4a5b",
      status: "idle",
      createdAt: Date.now(),
    });

    const earlierToken = tasks.get("t-foreign")?.sessionFile ?? "";
    tasks.turns.setSessionFile("t-foreign", earlierToken, {
      file: `/tmp/records/${earlierToken}.jsonl`,
      computer: HOME.the,
      device_id: "local",
      provider: CLAUDE_PROVIDER_ID,
      model: "claude-fable-5",
      account_id: null,
      began: "start",
    });
    await supervisor.steer.steerHelper("t-foreign", "carry on");
    await tick();
    expect(specs[0]?.resumeToken).toBe("0f3a2c1e-5b6d-4e7f-8a9b-0c1d2e3f4a5b");
    expect(sessionSpecs[0]?.shape).toMatchObject({ turns: "rolling" });
    expect(sessionSpecs[0]?.shape.turns === "rolling" && sessionSpecs[0].shape.record.resume).toBe(
      undefined,
    );
    const notes = tasks.timeline("t-foreign").filter((event) => event.kind === "note");
    expect(notes.map((event) => event.text)).toContain(
      "its earlier conversation could not be reopened, so it starts a fresh one",
    );
    expect(helper.promptCalls.at(-1)).toContain("carry on");
    const replacedSessions = tasks.archive.sessions("t-foreign");
    expect(replacedSessions).toMatchObject([
      { conversation: earlierToken, began: "start", current: false },
      { conversation: "s1", began: "unopenable", current: true },
    ]);
    helper.finishPrompt();
    await tick();
    await supervisor.steer.steerHelper("t-foreign", "Inspect the header too.");
    await tick();
    expect(tasks.archive.sessions("t-foreign")).toHaveLength(2);
    expect(tasks.archive.sessions("t-foreign").filter((session) => session.current)).toHaveLength(
      1,
    );
    console.info(
      "HGM-1295 failed reopen association lifecycle",
      JSON.stringify({ replacedSessions, continuedSessions: tasks.archive.sessions("t-foreign") }),
    );
  });

  // The person's choice on a review: a recorded conversation the
  // backend could not reopen starts a new one visibly - noted on the record,
  // with the brief and the restart notice - never silently. A Claude client
  // with no transcript for the id, and an Antigravity program that cannot
  // reopen it, each open under another id.
  const OLD_CLAUDE = "0f3a2c1e-5b6d-4e7f-8a9b-0c1d2e3f4a5b";
  const NEW_CLAUDE = "7d1e2f30-4a5b-4c6d-8e9f-a0b1c2d3e4f5";
  it.each([
    {
      backend: "antigravity",
      from: "antigravity:conv-old",
      old: "conv-old",
      now: "conv-new",
      token: "antigravity:conv-new",
    },
    { backend: "claude", from: OLD_CLAUDE, old: OLD_CLAUDE, now: NEW_CLAUDE, token: NEW_CLAUDE },
  ] as const)(
    "says so and carries the brief when a $backend session opens a new conversation instead of the recorded one",
    async ({ backend, from, old, now, token }) => {
      const helper = fakeHelper({ sessionId: now, resume: { backend, sessionId: now } });
      const { supervisor, tasks, sessionSpecs } = setup(helper, {
        alsoServes: [backend],
        bind: async (accountId) => ({ backend, accountId: accountId ?? "" }),
      });
      seedTask(tasks, {
        id: "t-lost",
        title: "Old task",
        prompt: "old work",
        repoId: null,
        repoDir: "/tmp/repo",
        worktreeDir: "/tmp/wt",
        branch: "heygm/task-t-lost",
        sessionFile: from,
        accountId: "acct_signed_in",
        status: "idle",
        createdAt: Date.now(),
      });
      tasks.recordBrief("t-lost", ["Goal: count the rivets."]);

      await supervisor.steer.steerHelper("t-lost", "carry on");
      await tick();
      // It asked for the recorded conversation, and the backend opened another.
      expect(
        sessionSpecs[0]?.shape.turns === "rolling" && sessionSpecs[0].shape.record.resume,
      ).toEqual({ backend, sessionId: old });
      expect(
        tasks
          .timeline("t-lost")
          .filter((event) => event.kind === "note")
          .map((event) => event.text),
      ).toContain("its earlier conversation could not be reopened, so it starts a fresh one");
      expect(tasks.get("t-lost")?.sessionFile).toBe(token);
      expect(helper.promptCalls[0]).toContain(
        helperRestartText({
          restart: { from, changed: "unopenable" },
          taskKey: tasks.get("t-lost")?.key ?? "",
          brief: "Goal: count the rivets.",
        }).split("\n\n")[0] ?? "",
      );
      expect(helper.promptCalls[0]).toContain("Goal: count the rivets.");
      expect(helper.promptCalls[0]).toMatch(/carry on$/);
    },
  );

  it("carries a helper whose conversation renewed under changed instructions into its new one", async () => {
    // The earlier conversation's saved transcript, which the helper is pointed at.
    const earlier = join(scratchDir("heygm-renewed-"), "earlier.jsonl");
    writeFileSync(earlier, "");
    const renewal = { from: earlier, changed: ["prompt"] as const };
    const helper = fakeHelper({
      sessionId: "s-new",
      resume: { backend: "pi", sessionFile: "/tmp/s-new.jsonl" },
      renewal,
    });
    const { supervisor, tasks } = setup(helper);
    seedTask(tasks, {
      id: "t-renew",
      title: "Old task",
      prompt: "old work",
      repoId: null,
      repoDir: "/tmp/repo",
      worktreeDir: "/tmp/wt",
      branch: "heygm/task-t-renew",
      sessionFile: earlier,
      status: "idle",
      createdAt: Date.now(),
    });
    tasks.recordBrief("t-renew", ["Goal: count the rivets."]);
    tasks.turns.setSessionFile("t-renew", earlier, {
      file: earlier,
      computer: HOME.the,
      device_id: "local",
      provider: "gm-mock",
      model: "mock-1",
      account_id: null,
      began: "start",
    });

    await supervisor.steer.steerHelper("t-renew", "carry on");
    await tick();
    // The record says so, and names the new conversation before its turn ends.
    const note = tasks
      .timeline("t-renew")
      .find((event) => event.kind === "note" && event.text === helperRenewedNote(renewal).text);
    expect(note?.data).toMatchObject({
      said: { m: "taskRecordRenewedBoth" },
      conversation: { from: earlier, changed: ["prompt"] },
    });
    expect(tasks.get("t-renew")?.sessionFile).toBe("/tmp/s-new.jsonl");
    // Renewal is recorded before the first turn completes.
    expect(tasks.archive.sessions("t-renew")).toMatchObject([
      { conversation: "earlier", began: "start", file: earlier, current: false },
      { conversation: "s-new", began: "renewal", file: "/tmp/s-new.jsonl", current: true },
    ]);
    console.info(
      "HGM-1295 local renewal associations",
      JSON.stringify(tasks.archive.sessions("t-renew")),
    );
    // Its first prompt says why, where its record and earlier conversation
    // are, and its brief, then the message that woke it.
    expect(helper.promptCalls).toHaveLength(1);
    // After the brief, the task's yeses and policies as they stand now (#1523): none recorded.
    const policies = tasks.policiesOf(tasks.get("t-renew"));
    expect(helper.promptCalls[0]).toBe(
      `${helperRestartText({
        restart: renewal,
        taskKey: tasks.get("t-renew")?.key ?? "",
        brief: "Goal: count the rivets.",
        earlier,
        now: { allowed: { allowances: [] }, ...(policies ? { policies } : {}) },
      })}\n\ncarry on`,
    );
    // Once a turn took it in, the next prompt is the message alone.
    helper.finishPrompt();
    await tick();
    await supervisor.steer.steerHelper("t-renew", "and then this");
    await tick();
    expect(helper.promptCalls.at(-1)).toBe("and then this");
  });

  it("serves a renewed conversation's reason once after a restart before a clean turn", async () => {
    // The reason is a once-named lane wake, not memory, so a
    // quit before the turn ends clean still serves it, and only on that turn.
    const earlier = join(scratchDir("heygm-renewed-restart-"), "earlier.jsonl");
    writeFileSync(earlier, "");
    const renewal = { from: earlier, changed: ["prompt"] as const };
    const helper = fakeHelper({
      sessionId: "s-new",
      resume: { backend: "pi", sessionFile: "/tmp/s-new.jsonl" },
      renewal,
    });
    let now = Date.now();
    const clock = () => now;
    const { supervisor, tasks, db, paths, workspace, cardStore } = setup(helper, { now: clock });
    seedTask(tasks, {
      id: "t-renew-restart",
      title: "Old task",
      prompt: "old work",
      repoId: null,
      repoDir: "/tmp/repo",
      worktreeDir: "/tmp/wt",
      branch: "heygm/task-t-renew-restart",
      sessionFile: earlier,
      status: "idle",
      createdAt: now,
    });
    tasks.recordBrief("t-renew-restart", ["Goal: count the rivets."]);
    // After the brief, the task's yeses and policies as they stand now (#1523): none recorded.
    const policies = tasks.policiesOf(tasks.get("t-renew-restart"));
    const reason = helperRestartText({
      restart: renewal,
      taskKey: tasks.get("t-renew-restart")?.key ?? "",
      brief: "Goal: count the rivets.",
      earlier,
      now: { allowed: { allowances: [] }, ...(policies ? { policies } : {}) },
    });

    await supervisor.steer.steerHelper("t-renew-restart", "carry on");
    await tick();
    // The words are the same as the in-memory prefix they replace.
    expect(helper.promptCalls).toEqual([`${reason}\n\ncarry on`]);

    // The app quits before that turn ends clean. A fresh supervisor over the
    // same database is the next boot, and its session reports no renewal.
    supervisor.disposeAll();
    const bootHelper = fakeHelper();
    const fresh = reboot(
      { paths, db, workspace },
      vi.fn(async () => bootHelper),
      { now: clock, cardStore },
    );
    fresh.setGmHooks({ notifyOp: vi.fn(), retryConverse: vi.fn() });
    expect(new InboxStore(db, { now: clock }).resetInFlight()).toBe(2);
    now += 120_000;
    await fresh.watch.sweepInbox(now);
    await tick();

    const served = bootHelper.promptCalls[0] ?? "";
    expect(served).toBe(
      `${RESTART_REPLAY_NOTE}\n\n${reason}\n\n${RESTART_REPLAY_NOTE}\n\ncarry on`,
    );
    expect(served.split(reason)).toHaveLength(2);

    bootHelper.emit({ type: "turn_end", taskId: "t-renew-restart" });
    bootHelper.finishPrompt();
    await tick();
    await fresh.steer.steerHelper("t-renew-restart", "and then this");
    await tick();
    expect(bootHelper.promptCalls.at(-1)).toBe("and then this");
    expect(bootHelper.promptCalls.at(-1)).not.toContain(reason);
    fresh.disposeAll();
  });

  it("refuses to start a helper on a backend nothing serves, rather than guessing", async () => {
    const helper = fakeHelper();
    const { supervisor, sessions, ops } = setup(helper, {
      accounts: {
        selectForSpawn: () => "acct_claude",
        reselectForResume: () => ({ changed: false }),
        labelOf: () => "Claude",
      },
      routedModel: { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-5-5" },
      // The account binds to Claude, and this supervisor has only Pi's factory.
      bind: async (accountId) => ({ backend: "claude", accountId: accountId ?? "" }),
    });
    const handle = await supervisor.intake.commission({ title: "Job", intent: intentOf("Start") });
    expect(await startWakes(ops, handle)).toEqual([
      startFailed(handle.taskId, "Job", 'No backend is registered to serve account "acct_claude".'),
    ]);
    expect(sessions.open).not.toHaveBeenCalled();
  });

  it("keeps a session's own bookkeeping off the feed, and its turns on it", async () => {
    const helper = fakeHelper();
    const { supervisor, events } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Job",
      intent: intentOf("Start"),
    });
    await tick();
    helper.emit({ type: "request_started" });
    helper.emit({ type: "assistant_delta", taskId, text: "On it." });
    helper.emit({ type: "turn_end", taskId });
    helper.emit({ type: "turn_closed", text: "On it." });
    await tick();
    const types = events.map((event) => event.type);
    expect(types).toContain("assistant_delta");
    expect(types).toContain("turn_end");
    expect(types).not.toContain("turn_closed");
    expect(types).not.toContain("request_started");
  });

  it("never resumes a task that ran on a subscription this build no longer offers", async () => {
    // An idle task a Cursor helper left behind: its resume token is
    // Cursor's own chat id, which no remaining transport can reopen.
    const helper = fakeHelper();
    const { supervisor, specs, tasks, inbox } = setup(helper, {
      routedModel: { provider: "cursor", id: "composer-2.5" },
    });
    seedTask(tasks, {
      id: "t-cursor",
      title: "Tidy the README",
      prompt: "old work",
      repoId: null,
      repoDir: "/tmp/repo",
      worktreeDir: "/tmp/wt",
      branch: "heygm/task-t-cursor",
      sessionFile: "chat-0f3a",
      accountId: "acct_cursor",
      status: "idle",
      createdAt: Date.now(),
    });

    // A steer is refused as text, with the way out.
    await expect(supervisor.steer.steerHelper("t-cursor", "carry on")).rejects.toThrow(
      /no longer offers.*Spawn a follow-up/,
    );
    // Guidance a previous process left on its lane is kept on the record,
    // never retried into a transport that cannot hold it.
    inbox.enqueue("t-cursor", "also fix the links");
    await supervisor.watch.sweepInbox(Date.now());
    await tick();
    expect(specs).toEqual([]);
    expect(inbox.allFor("t-cursor")).toEqual([]);
    const note = tasks.timeline("t-cursor").find((event) => event.kind === "note");
    expect(note).toMatchObject({ feed: true, data: { undelivered: 1 } });
    expect(note?.text).toContain("also fix the links");
    expect(tasks.get("t-cursor")).toMatchObject({ status: "active", activity: "idle" });
  });

  it("restores unresolved cards across restarts", async () => {
    const helper = fakeHelper();
    const { supervisor, specs, db, paths } = setup(helper);
    await supervisor.intake.commission({
      title: "persist",
      intent: intentOf("show every card kind"),
    });
    await tick();
    specs[0]?.onCard?.({
      title: "Persisted note",
      body: "Still here.",
      actions: [],
    });
    await tick();
    const fresh = reboot(
      {
        paths,
        db,
        workspace: { removeTaskWorktree: vi.fn(async () => {}) } as unknown as WorkspaceService,
      },
      vi.fn(async () => helper),
    );
    const titles = fresh.cards.snapshot().map((card) => card.title);
    expect(titles).toContain("Persisted note");
  });
});
