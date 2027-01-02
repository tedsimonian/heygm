/**
 * Closing work as the settle owners do it (docs/task-record.md): a
 * discard that closes the record and its cards, the GM's closing
 * note, work another task carries on, the pull request a discard closes, an
 * external release, an idle task landed through the workspace, and an
 * answer task another task builds on.
 * Each case drives a real StudioSupervisor through the studio harness
 * (tests/helpers/studioHarness.ts) and reads what it answers, the cards and the record.
 */

import type { Card } from "@shared/cards";
import { deliveryFactsOf } from "@shared/deliveryFacts";
import { describe, expect, it, vi } from "vitest";
import {
  type FakeHelper,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  type SetupExtras,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { seedDelivery } from "../../../tests/helpers/taskDelivery";
import { ForgeError, type ForgePull } from "../forge";
import type { KindInput } from "../routing/kindClassifier";
import type { TaskEvent } from "../storage/taskEventStore";
import type { TaskRecord } from "../storage/taskRecords";
import { legacyStateOf, seedTask } from "../tasks/seedTask";
import { taskFeedLine } from "../tasks/taskFeed";
import type { TaskService } from "../tasks/taskService";
import type { SpawnIntent } from "./intentBrief";
import { closingNoteTitle, discardedText, droppedLine } from "./settleWords";
import { FLEET_STARTED_CHANGE_WORDS } from "./studioStartedWords";

fakeStudioTimersEachTest();

describe("StudioSupervisor", () => {
  it("discarding closes the record, retires its cards, and drops only the worktree (D2)", async () => {
    const helper = fakeHelper();
    const { supervisor, cards, workspace, tasks, cardStore } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "c",
      intent: intentOf("clean up later"),
    });
    await tick();
    helper.finishPrompt();
    await tick();
    expect(legacyStateOf(tasks.get(taskId))).toBe("idle");

    expect(await supervisor.settling.settle.settleTask(taskId, "discard")).toBe("Discarded.");
    await tick();
    // The row survives, closed; its timeline says why; the card row stays
    // resolved rather than deleted.
    expect(tasks.get(taskId)).toMatchObject({
      status: "dropped",
      closedReason: "discarded",
      workspaceState: "removed",
    });
    expect(tasks.get(taskId)?.closedAt).toBeGreaterThan(0);
    expect(tasks.timeline(taskId).map((event) => event.kind)).toEqual([
      "created",
      "dispatched",
      "briefed",
      "status",
      "note",
    ]);
    expect(cards().filter((card) => card.taskId === taskId)).toEqual([]);
    expect(cardStore.listOpen().filter((card) => card.taskId === taskId)).toEqual([]);
    expect(workspace.removeTaskWorktree).toHaveBeenCalledWith(
      expect.objectContaining({ taskId, branch: `heygm/task-${taskId}` }),
    );
    expect(await supervisor.settling.settle.settleTask(taskId, "discard")).toContain(
      "already discarded",
    );
  });

  // The person's words: "the tasks were done but i never got any
  // update". Started work the GM closes without their click leaves its
  // one sentence as the GM's own note when nothing else of the task
  // is on their stack, and Activity's line for a drop says "Dropped:" and the
  // same sentence.
  describe("the GM's closing note", () => {
    const SENTENCE = "Moved to the app project, where the notice fix belongs.";
    const left = (cards: Card[], taskId: string) =>
      cards
        .filter((card) => card.taskId === taskId)
        .map((card) => ({ author: card.author, title: card.title, actions: card.actions }));
    // The person asked for the work: its close answers their message
    // (docs/task-capture.md "How a message ends").
    const askedFor = (tasks: TaskService, taskId: string, words: string) => {
      const ask = tasks.capture.openAsk({ id: `ask-${taskId}`, text: words });
      tasks.capture.attachAsk(ask.id, taskId, "tool:spawn_helper");
      tasks.capture.closeAsk(ask.id, "closed");
    };

    async function idleTask() {
      const helper = fakeHelper();
      const harness = setup(helper);
      const { taskId } = await harness.supervisor.intake.commission({
        title: "Rename the notice",
        intent: intentOf("rename the notice"),
      });
      askedFor(harness.tasks, taskId, "rename the notice");
      await tick();
      helper.finishPrompt();
      await tick();
      expect(legacyStateOf(harness.tasks.get(taskId))).toBe("idle");
      return { ...harness, helper, taskId, key: harness.tasks.get(taskId)?.key ?? "" };
    }

    it("puts up the GM's sentence when it discards started work, and Activity says Dropped: and the same words", async () => {
      const h = await idleTask();
      await h.supervisor.settling.closing.withClosingSentence(h.taskId, SENTENCE, () =>
        h.supervisor.settling.settle.settleTask(h.taskId, "discard"),
      );
      await tick();
      expect(left(h.cards(), h.taskId)).toEqual([
        { author: "gm", title: closingNoteTitle(h.key, "dropped"), actions: [] },
      ]);
      expect(h.cards().find((card) => card.taskId === h.taskId)?.body).toContain(SENTENCE);
      // The app's closing note heads with its task, never as the
      // GM's own answer (an earlier task review).
      expect(h.cards().find((card) => card.taskId === h.taskId)?.meta).toBe("Rename the notice");
      const record = h.tasks.get(h.taskId);
      const close = h.tasks.timeline(h.taskId).find((event) => event.kind === "status");
      if (!record || !close) throw new Error("The discard left no close");
      expect(taskFeedLine(record, close)?.text).toBe(droppedLine(SENTENCE));
    });

    // The person's words: "tasks the fleet decided to start that
    // the person didn't ask for should not report to the person". An earlier task
    // was a change step the GM opened itself for an earlier task's helper
    // and discarded with its sentence once its files were handed over.
    it("puts no note up when it drops or cancels work it marked its own, and Activity still says Dropped:", async () => {
      const helper = fakeHelper();
      const h = setup(helper);
      const step = async (title: string) => {
        const { taskId } = await h.supervisor.intake.commission({
          title,
          intent: intentOf(title.toLowerCase()),
          shape: { internal_step: true },
        });
        await tick();
        helper.finishPrompt();
        await tick();
        expect(legacyStateOf(h.tasks.get(taskId))).toBe("idle");
        return taskId;
      };
      const discarded = await step("Bring HGM-643's branch up to date on the Mac mini");
      const sentence =
        "HGM-1461 handed HGM-643's updated branch over as a bundle, so its own copy on the Mac mini is no longer needed.";
      await h.supervisor.settling.closing.withClosingSentence(discarded, sentence, () =>
        h.supervisor.settling.settle.settleTask(discarded, "discard"),
      );
      await tick();
      expect(h.tasks.get(discarded)?.status).toBe("dropped");
      expect(left(h.cards(), discarded)).toEqual([]);
      const record = h.tasks.get(discarded);
      const close = h.tasks.timeline(discarded).find((event) => event.kind === "status");
      if (!record || !close) throw new Error("The discard left no close");
      expect(taskFeedLine(record, close)?.text).toBe(droppedLine(sentence));

      const cancelled = await step("Rebuild the runner image");
      await h.supervisor.sessions.interruptHelper(cancelled, "cancel", undefined, SENTENCE);
      await tick();
      expect(legacyStateOf(h.tasks.get(cancelled))).toBe("cancelled");
      expect(left(h.cards(), cancelled)).toEqual([]);
    });

    // The person's answer: "Also a note when it finds something
    // you should see" - the helper on a change the person did not ask for
    // is told what it may still put in front of them.
    it("tells the helper on a change the GM marked its own what it may show the person", async () => {
      for (const internalStep of [true, false]) {
        const helper = fakeHelper();
        const h = setup(helper);
        await h.supervisor.intake.commission({
          title: "Bring the branch up to date",
          intent: intentOf("bring the branch up to date"),
          ...(internalStep ? { shape: { internal_step: true } } : {}),
        });
        await tick();
        expect(helper.promptCalls[0]?.includes(FLEET_STARTED_CHANGE_WORDS)).toBe(internalStep);
      }
    });

    it("lets the GM mark a filing its own before it starts, and refuses once it has", async () => {
      const h = await idleTask();
      expect(() => h.tasks.updateFields(h.taskId, { internalStep: true }, "gm")).toThrow(
        "internal_step can only change on open work that has not started.",
      );
      h.tasks.create({ id: "t-filed", title: "A helper's filing", prompt: "p", repoId: null });
      h.tasks.updateFields("t-filed", { internalStep: true }, "gm");
      expect(h.tasks.get("t-filed")?.shape?.internal_step).toBe(true);
    });

    it("adds nothing when the person's own click closes the work", async () => {
      const h = await idleTask();
      await h.supervisor.settling.closing.withClosingSentence(h.taskId, SENTENCE, () =>
        h.supervisor.settling.settle.settleTask(h.taskId, "discard", undefined, "person"),
      );
      await tick();
      expect(h.tasks.get(h.taskId)?.status).toBe("dropped");
      expect(left(h.cards(), h.taskId)).toEqual([]);
    });

    // INI-10, DOP-56, DOP-58 and DOP-63 each
    // got a "released", "merged" or "dropped" note right after the person
    // had closed the helper's own outcome card - the same news twice.
    it("adds nothing when the person already closed the helper's outcome card and it reported finished", async () => {
      const helper = fakeHelper();
      const h = setup(helper);
      const { taskId } = await h.supervisor.intake.commission({
        title: "Rebuild the runner image",
        intent: intentOf("rebuild the runner image"),
      });
      await tick();
      h.specs[0]?.onCard?.({
        title: "The rebuilt image passed its live proof",
        body: "<p>The rebuilt image passed its live proof.</p>",
        actions: [],
      });
      h.specs[0]?.onReport?.("The rebuilt image passed its live proof.");
      helper.finishPrompt();
      await tick();
      const note = h.cards().find((card) => card.taskId === taskId) as Card;
      h.supervisor.close(note.id);
      await h.supervisor.steer.steerHelper(taskId, "I read the outcome; report what is left.");
      await tick();
      h.specs[0]?.onReport?.("The user read my note and nothing is left.", undefined, {
        finished: true,
      });
      helper.finishPrompt();
      await tick();
      expect(h.tasks.get(taskId)?.delivery?.finishedAt).toBeDefined();

      await h.supervisor.settling.closing.withClosingSentence(taskId, SENTENCE, () =>
        h.supervisor.settling.settle.settleTask(taskId, "discard"),
      );
      await tick();
      expect(h.tasks.get(taskId)?.status).toBe("dropped");
      expect(left(h.cards(), taskId)).toEqual([]);
    });

    // The person's pick "Its own note": the person chose on
    // the helper's answering card, then the GM dropped the work.
    // The card they chose on stays down; the drop is told once, on its own
    // short note named for the dropped task, beside the answer they accepted.
    it("keeps the answer the person chose on down on a later drop, and tells it on one note of its own", async () => {
      const h = await idleTask();
      await h.supervisor.steer.steerHelper(h.taskId, "Show the final outcome for my choice.");
      await tick();
      h.specs[0]?.onCard?.({
        title: "The notice is renamed",
        body: "<p>The notice now reads Your GM has not answered your message.</p>",
        actions: [
          { id: "read", label: "I read the outcome", default: true },
          { id: "question", label: "Explain further" },
        ],
        answering: true,
      });
      await tick();
      h.helper.finishPrompt();
      await tick();
      const answer = h.cards().find((card) => card.taskId === h.taskId) as Card;
      h.supervisor.cardActions.act(answer.id, "read");
      await tick();
      // The explicit choice reaches the helper, whose turn ends idle.
      h.helper.finishPrompt();
      await tick();
      expect(left(h.cards(), h.taskId)).toEqual([]);

      await h.supervisor.settling.closing.withClosingSentence(h.taskId, SENTENCE, () =>
        h.supervisor.settling.settle.settleTask(h.taskId, "discard"),
      );
      await tick();
      const up = h.cards().filter((card) => card.taskId === h.taskId);
      expect(up.map((card) => ({ title: card.title, actions: card.actions }))).toEqual([
        { title: closingNoteTitle(h.key, "dropped"), actions: [] },
      ]);
      expect(up[0]?.id).not.toBe(answer.id);
      expect(up[0]?.body).toContain(SENTENCE);
      // The message already has its answer, so the note is not marked as one.
      expect(up[0]?.answering).toBeUndefined();
    });

    // From the person's pick "Refuse re-showing a closed note"
    // and DOP-201's note raised again with its "dropped" line: an ordinary
    // note read through the actual corner stays down on a later drop, and
    // no closing note goes up beside it.
    it("keeps a read note closed on a later drop, and adds no note", async () => {
      const h = await idleTask();
      await h.supervisor.steer.steerHelper(h.taskId, "Show the final outcome for me to read.");
      await tick();
      const words = "The notice now reads Your GM has not answered your message.";
      h.specs[0]?.onCard?.({
        title: "The notice is renamed",
        body: `<p>${words}</p>`,
        actions: [],
        answering: true,
      });
      await tick();
      h.helper.finishPrompt();
      await tick();
      const answer = h.cards().find((card) => card.taskId === h.taskId) as Card;
      const prompts = h.helper.promptCalls.length;
      h.supervisor.pressNote(answer.id);
      await tick();
      expect(h.helper.promptCalls).toHaveLength(prompts + 1);
      expect(h.tasks.get(h.taskId)?.status).toBe("active");
      h.helper.finishPrompt();
      await tick();
      expect(left(h.cards(), h.taskId)).toEqual([]);

      await h.supervisor.settling.closing.withClosingSentence(h.taskId, SENTENCE, () =>
        h.supervisor.settling.settle.settleTask(h.taskId, "discard"),
      );
      await tick();
      expect(h.tasks.get(h.taskId)?.status).toBe("dropped");
      expect(left(h.cards(), h.taskId)).toEqual([]);
      expect(h.supervisor.cards.stored(answer.id)?.body).not.toContain(SENTENCE);
    });

    it("puts up the sentence when the GM cancels idle work", async () => {
      const h = await idleTask();
      await h.supervisor.sessions.interruptHelper(h.taskId, "cancel", undefined, SENTENCE);
      await tick();
      expect(legacyStateOf(h.tasks.get(h.taskId))).toBe("cancelled");
      expect(left(h.cards(), h.taskId)).toEqual([
        { author: "gm", title: closingNoteTitle(h.key, "dropped"), actions: [] },
      ]);
    });

    it("carries a running helper's cancel to the close its stopped turn brings", async () => {
      const helper = fakeHelper();
      const { supervisor, cards, tasks } = setup(helper);
      const { taskId } = await supervisor.intake.commission({
        title: "long",
        intent: intentOf("long running work"),
      });
      askedFor(tasks, taskId, "long running work");
      await tick();
      await supervisor.sessions.interruptHelper(taskId, "cancel", undefined, SENTENCE);
      helper.failPrompt("aborted");
      await tick();
      expect(legacyStateOf(tasks.get(taskId))).toBe("cancelled");
      expect(left(cards(), taskId)).toEqual([
        {
          author: "gm",
          title: closingNoteTitle(tasks.get(taskId)?.key ?? "", "dropped"),
          actions: [],
        },
      ]);
    });

    it("adds no note for work no helper started, though Activity still says what the drop was", async () => {
      const helper = fakeHelper();
      const { supervisor, cards, tasks } = setup(helper);
      tasks.create({ id: "t-open", title: "Never started", prompt: "p", repoId: null });
      await supervisor.settling.closing.withClosingSentence("t-open", SENTENCE, () =>
        supervisor.settling.settle.settleTask("t-open", "discard"),
      );
      await tick();
      const record = tasks.get("t-open");
      const close = tasks.timeline("t-open").find((event) => event.kind === "status");
      if (!record || !close) throw new Error("The discard left no close");
      expect(record.status).toBe("dropped");
      expect(taskFeedLine(record, close)?.text).toBe(droppedLine(SENTENCE));
      expect(left(cards(), "t-open")).toEqual([]);
    });
  });

  // An earlier task (Finding 3 of an earlier task), the person's words: "A task closes as
  // \"carried on by\" another task through its typed replaced-by link, its
  // record reads \"Done through HGM-1737\", and no note is posted. The word
  // \"dropped\" is kept for work that was really abandoned." an earlier task's work
  // moved to an earlier task, and the GM could only cancel it.
  describe("work another task carries on", () => {
    const SENTENCE = "HGM-1737 carries the notice fix on in its own pull request.";
    const left = (cards: Card[], taskId: string) =>
      cards.filter((card) => card.taskId === taskId).map((card) => card.title);

    async function carriedWork(extras: SetupExtras = {}) {
      const helper = fakeHelper();
      const harness = setup(helper, extras);
      const { taskId } = await harness.supervisor.intake.commission({
        title: "Fix the notice",
        intent: intentOf("fix the notice"),
      });
      const ask = harness.tasks.capture.openAsk({ id: `ask-${taskId}`, text: "fix the notice" });
      harness.tasks.capture.attachAsk(ask.id, taskId, "tool:spawn_helper");
      harness.tasks.capture.closeAsk(ask.id, "closed");
      await tick();
      helper.finishPrompt();
      await tick();
      expect(legacyStateOf(harness.tasks.get(taskId))).toBe("idle");
      // Closing on its own, the GM closes reported work (an earlier task's proof hold).
      harness.tasks.turns.recordReport(taskId, {
        text: "The notice fix moves to its own pull request.",
      });
      const carrier = seedTask(harness.tasks, {
        id: "carrier",
        title: "Fix the notice in its own pull request",
        status: "running",
      });
      return { ...harness, helper, taskId, ask, carrier };
    }

    it("closes started work as done through the task carrying it: waits move, its own pull request closes, and no note goes up", async () => {
      const closePullRequest = vi.fn(async () => ({ ok: true, text: "Closed PR #9." }));
      const h = await carriedWork({ closePullRequest });
      vi.spyOn(h.supervisor.facts, "taskDelivery").mockReturnValue("direct-pr");
      seedDelivery(h.tasks, h.taskId, { prNumber: 9 });
      const waiter = seedTask(h.tasks, { id: "waiter", title: "Ship the notice", status: "idle" });
      h.tasks.graph.link(h.taskId, waiter.id, "blocks", "gm");

      const text = await h.supervisor.settling.closing.withClosingSentence(h.taskId, SENTENCE, () =>
        h.supervisor.settling.done
          .close(h.taskId, { why: "carried_on", carriedBy: h.carrier.key })
          .then((result) => result.text),
      );
      await tick();

      expect(text).toContain(`${h.carrier.key} carries on its work.`);
      expect(h.tasks.get(h.taskId)).toMatchObject({ status: "done", closedReason: "superseded" });
      expect(h.tasks.graph.replacementOf(h.taskId)).toBe(h.carrier.key);
      // Done clears a wait, so the wait moved before the close.
      expect(h.tasks.graph.linksTo(waiter.id)).toEqual([
        expect.objectContaining({ fromId: h.carrier.id, type: "blocks" }),
      ]);
      expect(closePullRequest).toHaveBeenCalledExactlyOnceWith(h.taskId);
      expect(h.workspace.removeTaskWorktree).toHaveBeenCalledWith(
        expect.objectContaining({ taskId: h.taskId }),
      );
      expect(left(h.cards(), h.taskId)).toEqual([]);
      const record = h.tasks.get(h.taskId);
      const close = h.tasks.timeline(h.taskId).find((event) => event.kind === "status");
      if (!record || !close) throw new Error("The close left no event");
      expect(taskFeedLine(record, close)?.text).toBe(`Carried on by ${h.carrier.key}`);
    });

    it("keeps the pull request open when the task carrying the work carries that same pull request", async () => {
      const closePullRequest = vi.fn(async () => ({ ok: true, text: "Closed PR #9." }));
      const h = await carriedWork({ closePullRequest });
      vi.spyOn(h.supervisor.facts, "taskDelivery").mockReturnValue("direct-pr");
      const prUrl = "https://github.com/acme/app/pull/9";
      seedDelivery(h.tasks, h.taskId, { prNumber: 9, prUrl });
      seedDelivery(h.tasks, h.carrier.id, { prNumber: 9, prUrl });

      (
        await h.supervisor.settling.done.close(h.taskId, {
          why: "carried_on",
          carriedBy: h.carrier.key,
        })
      ).text;
      await tick();

      expect(h.tasks.get(h.taskId)?.status).toBe("done");
      expect(closePullRequest).not.toHaveBeenCalled();
    });

    it("refuses the task itself, a dropped task and a task whose card waits on the person, writing nothing", async () => {
      const h = await carriedWork();
      const gone = seedTask(h.tasks, { id: "gone", title: "Gone", status: "cancelled" });
      const key = h.tasks.get(h.taskId)?.key ?? "";
      expect(
        (
          await h.supervisor.settling.done.close(h.taskId, {
            why: "carried_on",
            carriedBy: h.taskId,
          })
        ).text,
      ).toBe(`Refused: ${key} cannot be replaced by itself.`);
      expect(
        (
          await h.supervisor.settling.done.close(h.taskId, {
            why: "carried_on",
            carriedBy: gone.key,
          })
        ).text,
      ).toBe(`Refused: ${gone.key} is dropped itself, so it does not do ${key}'s work.`);
      h.specs[0]?.onCard?.({
        title: "Which notice wording?",
        body: "<p>Pick one.</p>",
        actions: [
          { id: "a", label: "Short", default: true },
          { id: "b", label: "Long" },
        ],
      });
      await tick();
      expect(
        (
          await h.supervisor.settling.done.close(h.taskId, {
            why: "carried_on",
            carriedBy: h.carrier.key,
          })
        ).text,
      ).toContain('its card "Which notice wording?" still asks the user');
      expect(h.tasks.get(h.taskId)?.status).toBe("active");
      expect(h.tasks.graph.allLinks().filter((link) => link.type === "replaced-by")).toEqual([]);
    });

    it("places the outcome of a carrier that closed first once, where it would have gone", async () => {
      const h = await carriedWork();
      // The carrier worked for the same message, so the old task held its outcome back.
      h.tasks.capture.attachAsk(h.ask.id, h.carrier.id, "tool:spawn_helper");
      const merged = "The notice fix merged in PR #12.";
      await h.supervisor.settling.closing.withClosingSentence(h.carrier.id, merged, () =>
        h.supervisor.settling.closing.closeTask(h.carrier.id, {
          status: "done",
          reason: "merged",
          actor: "gm",
        }),
      );
      await tick();
      expect(left(h.cards(), h.carrier.id)).toEqual([]);

      (
        await h.supervisor.settling.done.close(h.taskId, {
          why: "carried_on",
          carriedBy: h.carrier.key,
        })
      ).text;
      await tick();

      expect(left(h.cards(), h.taskId)).toEqual([]);
      expect(left(h.cards(), h.carrier.id)).toEqual([closingNoteTitle(h.carrier.key, "merged")]);
      expect(h.cards().find((card) => card.taskId === h.carrier.id)?.body).toContain(merged);
    });

    it("closes unstarted work named by update_task drop with replaced_by as done, not dropped", async () => {
      const helper = fakeHelper();
      const { supervisor, tasks } = setup(helper);
      tasks.create({ id: "planned", title: "Planned fix", prompt: "p", repoId: null });
      const carrier = seedTask(tasks, { id: "carrier", title: "Carrier", status: "running" });
      expect(
        supervisor.intake.dropTask("planned", {
          reason: "moved to its carrier",
          replacedBy: carrier.key,
        }),
      ).toContain(`${carrier.key} carries on its work.`);
      expect(tasks.get("planned")).toMatchObject({ status: "done", closedReason: "superseded" });
      tasks.create({ id: "stopped", title: "Stopped fix", prompt: "p", repoId: null });
      supervisor.intake.dropTask("stopped", { reason: "not needed" });
      expect(tasks.get("stopped")).toMatchObject({ status: "dropped", closedReason: "cancelled" });
    });
  });

  it("closes the task's open PR on GitHub when a direct-pr task is discarded", async () => {
    const helper = fakeHelper();
    const closePullRequest = vi.fn(async () => ({
      ok: true,
      text: "Closed PR #9 on GitHub. https://github.com/x/y/pull/9",
    }));
    const { supervisor, workspace, tasks } = setup(helper, { closePullRequest });
    const { taskId } = await supervisor.intake.commission({
      title: "Shipped elsewhere",
      intent: intentOf("open a PR"),
    });
    await tick();
    helper.finishPrompt();
    await tick();
    vi.spyOn(supervisor.facts, "taskDelivery").mockReturnValue("direct-pr");

    const result = await supervisor.settling.settle.settleTask(taskId, "discard");
    expect(closePullRequest).toHaveBeenCalledWith(taskId);
    expect(result).toBe("Discarded. Closed PR #9 on GitHub. https://github.com/x/y/pull/9");
    expect(tasks.get(taskId)).toMatchObject({ status: "dropped", closedReason: "discarded" });
    expect(workspace.removeTaskWorktree).toHaveBeenCalled();
  });

  it("does not revisit an already-closed attempt's leftover PR on rework", async () => {
    const helper = fakeHelper();
    const closePullRequest = vi.fn(async () => ({ ok: true, text: "Closed PR #9." }));
    const { supervisor, tasks } = setup(helper, { closePullRequest });
    vi.spyOn(supervisor.facts, "taskDelivery").mockReturnValue("direct-pr");
    const previous = seedTask(tasks, {
      id: "closed-attempt",
      title: "Already cancelled",
      status: "cancelled",
      difficulty: "medium",
      branch: "heygm/task-closed-attempt",
      worktreeDir: "/w/closed-attempt",
    });
    seedDelivery(tasks, previous.id, { prNumber: 9 });
    await supervisor.intake.commission({
      title: "Fresh attempt",
      intent: intentOf("try a stronger model"),
      shape: { escalate_from: previous.key },
    });
    await tick();
    expect(closePullRequest).not.toHaveBeenCalled();
    expect(tasks.get(previous.id)?.closedReason).toBe("cancelled");
  });

  // A failed task never closes its PR (settleOwners.keptMerge.test.ts owns that), so it has no close to fail.
  it.each(["rework", "cancel"] as const)(
    "keeps %s cleanup best effort and records a thrown PR close failure",
    async (path) => {
      const helper = fakeHelper();
      const closePullRequest = vi.fn(async () => {
        throw new Error("GitHub unavailable");
      });
      const { supervisor, tasks, workspace } = setup(helper, { closePullRequest });
      vi.spyOn(supervisor.facts, "taskDelivery").mockReturnValue("direct-pr");
      const { taskId } = await supervisor.intake.commission({
        title: "Abandoned",
        intent: intentOf("fix it"),
      });
      await tick();
      helper.finishPrompt();
      await tick();
      if (path === "cancel") await supervisor.sessions.interruptHelper(taskId, "cancel");
      else
        await supervisor.intake.commission({
          title: "Fresh attempt",
          intent: intentOf("try a stronger model"),
          shape: { escalate_from: tasks.get(taskId)?.key },
        });
      await tick();
      expect(tasks.get(taskId)?.status).toBe("dropped");
      expect(workspace.removeTaskWorktree).toHaveBeenCalledWith(
        expect.objectContaining({ taskId }),
      );
      expect(tasks.timeline(taskId)).toContainEqual(
        expect.objectContaining({
          text: "Could not close its PR: GitHub unavailable",
          // News on the record's Activity, as its writer declared.
          data: {
            problem: "GitHub unavailable",
            news: true,
            said: { m: "recordNoteMergeCloseItsPrFailed", a: { error: "GitHub unavailable" } },
          },
        }),
      );
    },
  );

  it.each(["cancel", "failed"] as const)("never closes a local-only PR on %s", async (path) => {
    const helper = fakeHelper();
    const closePullRequest = vi.fn(async () => ({ ok: true, text: "" }));
    const { supervisor } = setup(helper, { closePullRequest });
    const { taskId } = await supervisor.intake.commission({
      title: "Local",
      intent: intentOf("fix it"),
    });
    await tick();
    if (path === "failed") helper.failPrompt("The client exited.");
    else {
      helper.finishPrompt();
      await tick();
      await supervisor.sessions.interruptHelper(taskId, "cancel");
    }
    await tick();
    expect(closePullRequest).not.toHaveBeenCalled();
  });

  it("never asks GitHub to close a PR for a local-only task's discard", async () => {
    const helper = fakeHelper();
    const closePullRequest = vi.fn(async () => ({ ok: true, text: "" }));
    const { supervisor, tasks } = setup(helper, { closePullRequest });
    const { taskId } = await supervisor.intake.commission({
      title: "Local only",
      intent: intentOf("no PR here"),
    });
    await tick();
    helper.finishPrompt();
    await tick();

    const result = await supervisor.settling.settle.settleTask(taskId, "discard");
    expect(closePullRequest).not.toHaveBeenCalled();
    expect(result).toBe(discardedText());
    expect(tasks.get(taskId)).toMatchObject({ status: "dropped", closedReason: "discarded" });
  });

  it("refuses a dirty discard without confirm and never mints a card", async () => {
    const helper = fakeHelper();
    const { supervisor, workspace, tasks, cards } = setup(helper);
    (workspace.taskWorkStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
      dirty: true,
      unlandedCommits: 2,
    });
    const { taskId } = await supervisor.intake.commission({
      title: "Precious",
      intent: intentOf("real work"),
    });
    await tick();
    helper.finishPrompt();
    await tick();

    const refused = await supervisor.settling.settle.settleTask(taskId, "discard");
    expect(refused).toContain("without confirm");
    expect(refused).toContain("2 commits and uncommitted edits");
    expect(legacyStateOf(tasks.get(taskId))).toBe("idle");
    expect(workspace.removeTaskWorktree).not.toHaveBeenCalled();
    expect(cards().find((card) => card.id === `card-discard-${taskId}`)).toBeUndefined();

    const confirmed = await supervisor.settling.settle.settleTask(taskId, "discard", true);
    expect(confirmed).toContain("Discarded");
    expect(tasks.get(taskId)).toMatchObject({ status: "dropped", closedReason: "discarded" });
    expect(workspace.removeTaskWorktree).toHaveBeenCalled();
  });

  it("lands through settle_task", async () => {
    const helper = fakeHelper();
    const { supervisor, workspace, tasks } = setup(helper);
    (workspace.taskWorkStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
      dirty: false,
      unlandedCommits: 1,
    });
    const { taskId } = await supervisor.intake.commission({
      title: "Land it",
      intent: intentOf("work"),
    });
    await tick();
    helper.finishPrompt();
    await tick();
    const result = await supervisor.settling.settle.settleTask(taskId, "land", undefined, "person");
    expect(result).toContain("into main.");
    expect(workspace.landTaskWork).toHaveBeenCalled();
    expect(tasks.get(taskId)).toMatchObject({
      status: "done",
      closedReason: "landed",
      workspaceState: "removed",
    });
    expect(
      supervisor.facts.studioStatus().find((entry) => entry.taskId === taskId),
    ).toBeUndefined();
    expect(
      await supervisor.settling.settle.settleTask(taskId, "land", undefined, "person"),
    ).toContain("already landed");
  });

  // The answer names the branch the merge went into.
  it("names the branch a local merge went into", async () => {
    const helper = fakeHelper();
    const { supervisor, workspace } = setup(helper);
    vi.mocked(workspace.landTaskWork).mockResolvedValue({ mode: "merge", into: "master" });
    const { taskId } = await supervisor.intake.commission({
      title: "Land it",
      intent: intentOf("work"),
    });
    await tick();
    helper.finishPrompt();
    await tick();
    expect(await supervisor.settling.settle.settleTask(taskId, "land", undefined, "person")).toBe(
      'Merged "Land it" into master.',
    );
  });

  it("closes only explicitly verified external release work and keeps the evidence on its record", async () => {
    const { supervisor, tasks, workspace } = setup(fakeHelper());
    seedTask(tasks, {
      id: "release",
      title: "Publish version",
      status: "idle",
      outcome: "Published through release-please",
      worktreeDir: "/work",
    });
    expect(
      (await supervisor.settling.done.close("release", { why: "released", evidence: "" })).text,
    ).toContain("released needs evidence");
    expect(tasks.get("release")?.status).toBe("active");
    // The release names where the work went, so edits the
    // close saves before the working copy goes no longer hold it; the record says so.
    vi.mocked(workspace.taskWorkStatus).mockResolvedValueOnce({ dirty: true, unlandedCommits: 2 });
    const settled = await supervisor.settling.done.close("release", {
      why: "released",
      evidence: "v1.2.3 published",
    });
    expect(settled.text).toContain("v1.2.3 published");
    expect(settled.text).toContain("2 commits not on the main branch and uncommitted edits, saved");
    expect(tasks.get("release")).toMatchObject({ status: "done", closedReason: "released" });
    expect(
      tasks.timeline("release").find((entry) => entry.text.includes("v1.2.3 published"))?.data,
    ).toMatchObject({ releaseEvidence: "v1.2.3 published" });
    expect(workspace.landTaskWork).not.toHaveBeenCalled();
    expect(workspace.removeTaskWorktree).toHaveBeenCalledOnce();
    expect(
      (
        await supervisor.settling.done.close("release", {
          why: "released",
          evidence: "v1.2.3 published",
        })
      ).text,
    ).toContain("already released");
  });

  it("holds an external release for unreported work and its own open pull request, and records what it could not read", async () => {
    // Its own pull request holds the close only while it
    // reads open; one the app cannot read is recorded as unread.
    const pulls = new Map<number, ForgePull | Error>();
    const { supervisor, tasks, workspace } = setup(fakeHelper(), {
      readPull: async (_id, number) => {
        const pull = pulls.get(number);
        if (pull instanceof Error) throw pull;
        return pull;
      },
    });
    seedTask(tasks, {
      id: "release",
      title: "Publish version",
      status: "idle",
      worktreeDir: "/work",
    });
    expect(
      (
        await supervisor.settling.done.close("release", {
          why: "released",
          evidence: "v1.2.3 published",
        })
      ).text,
    ).toContain("has not reported");
    tasks.turns.recordReport("release", { text: "Published externally" });
    seedDelivery(tasks, "release", { prUrl: "https://github.com/o/r/pull/1", prNumber: 1 });
    const pull: ForgePull = {
      number: 1,
      state: "open",
      merged: false,
      headSha: "abc",
      base: "main",
      readiness: "clean",
    };
    pulls.set(1, pull);
    expect(
      (
        await supervisor.settling.done.close("release", {
          why: "released",
          evidence: "v1.2.3 published",
        })
      ).text,
    ).toContain("is still open");
    expect(tasks.get("release")?.status).toBe("active");
    pulls.set(1, new ForgeError("transient", "GitHub answered 502 to GET /repos/o/r/pulls/1"));
    vi.mocked(workspace.taskWorkStatus).mockRejectedValueOnce(new Error("cannot inspect"));
    const unread = await supervisor.settling.done.close("release", {
      why: "released",
      evidence: "v1.2.3 published",
    });
    expect(unread.text).toContain("#1 could not be read");
    expect(unread.text).toContain("working copy could not be read");
    expect(tasks.get("release")).toMatchObject({ status: "done", closedReason: "released" });
    expect(
      deliveryFactsOf(
        tasks.timeline("release").find((entry) => entry.data?.deliveryFacts)?.data ?? undefined,
      )
        .filter((fact) => fact.basis === "unread")
        .map((fact) => fact.kind),
    ).toEqual(["pull-request", "work"]);
  });

  it("lands an idle task through the workspace and cleans up (Q5)", async () => {
    const helper = fakeHelper();
    const { supervisor, workspace, tasks, events, cards } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Land me",
      intent: intentOf("do and land"),
    });
    await tick();
    helper.finishPrompt();
    await tick();
    expect(cards()).toEqual([]);

    const result = await supervisor.settling.settle.settleTask(taskId, "land", undefined, "person");
    expect(result).toContain("into main.");
    expect(workspace.landTaskWork).toHaveBeenCalledWith(
      expect.objectContaining({ taskId, branch: `heygm/task-${taskId}` }),
      expect.any(Function),
    );
    expect(events).toContainEqual({
      type: "task_landed",
      taskId,
      title: "Land me",
      mode: "fast-forward",
    });
    expect(tasks.get(taskId)).toMatchObject({ status: "done", closedReason: "landed" });
    expect(cards().filter((card) => card.taskId === taskId)).toEqual([]);
  });

  it("queues a streaming task's land intent instead of refusing it", async () => {
    const helper = fakeHelper();
    const { supervisor, workspace, tasks, cards } = setup(helper);
    const { taskId } = await supervisor.intake.commission({
      title: "Busy",
      intent: intentOf("still going"),
    });
    await tick();
    const settling = supervisor.settling.settle.settleTask(taskId, "land", undefined, "person");
    await tick();
    expect(workspace.landTaskWork).not.toHaveBeenCalled();
    expect(tasks.get(taskId)?.pendingSettle?.mode).toBe("land");

    helper.finishPrompt();
    expect(await settling).toContain("into main.");
    expect(workspace.landTaskWork).toHaveBeenCalledTimes(1);
    expect(cards().find((card) => card.title === "Cannot merge")).toBeUndefined();
  });

  it("keeps the task and returns the reason when landing is refused", async () => {
    const helper = fakeHelper();
    const { supervisor, workspace, tasks, cards } = setup(helper);
    (workspace.landTaskWork as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error("The repository has uncommitted changes; commit or stash them first."),
    );
    const { taskId } = await supervisor.intake.commission({
      title: "Refused",
      intent: intentOf("land later"),
    });
    await tick();
    helper.finishPrompt();
    await tick();
    const result = await supervisor.settling.settle.settleTask(taskId, "land", undefined, "person");
    expect(result).toContain("uncommitted changes");
    expect(legacyStateOf(tasks.get(taskId))).toBe("idle");
    expect(cards().find((card) => card.title === "Cannot merge")).toBeUndefined();
  });
});

/**
 * settle_task mode `answered` (the person's call C of 2026-09-24): whether
 * an answer task is the GM's own internal step is its judgment,
 * declared when it creates the task (`internal_step`). The host infers
 * nothing: it stores the declaration and honours it - a declared step closes
 * done/answered on the GM's word once a live task builds on it, and
 * anything else stays the person's to close, whatever its kind.
 */
describe("closing an answer task another task builds on", () => {
  /** The classifier sorts by title: Plan -> plan, Reproduce -> reproduce, else implement. */
  const byTitle = {
    classify: async (input: KindInput) =>
      input.title.startsWith("Plan")
        ? ({ kind: "plan", source: "classifier:test", version: "kc1" } as const)
        : input.title.startsWith("Reproduce")
          ? ({ kind: "reproduce", source: "classifier:test", version: "kc1" } as const)
          : ({ kind: "implement", source: "classifier:test", version: "kc1" } as const),
  };

  /** A plan or reproduce step carries typed read-only, as the sequences document says. */
  const stepIntent = (text: string): SpawnIntent => ({
    ...intentOf(text),
    constraints: [{ kind: "read-only" }],
  });

  async function reportAndIdle(studio: FakeHelper, taskId: string, text: string) {
    studio.emit({ type: "assistant_delta", taskId, text });
    studio.emit({ type: "turn_end", taskId });
    studio.finishPrompt();
    await tick();
  }

  async function answered(
    harness: ReturnType<typeof setup>,
    studio: FakeHelper,
    title: string,
    internalStep: boolean,
  ) {
    const { supervisor, tasks } = harness;
    const spawned = await supervisor.intake.commission({
      title,
      intent: /^(Plan|Reproduce)/.test(title)
        ? stepIntent(title.toLowerCase())
        : intentOf(title.toLowerCase()),
      ...(internalStep ? { shape: { internal_step: true } } : {}),
    });
    await tick();
    await reportAndIdle(studio, spawned.taskId, `${title}: done.`);
    const key = tasks.get(spawned.taskId)?.key ?? spawned.taskId;
    const next = supervisor.intake.plan({
      title: `Build on ${title}`,
      intent: intentOf("build on it"),
      shape: { basis: key },
    });
    return { taskId: spawned.taskId, key, next };
  }

  it("stores a direct-build skip declaration on the task without judging its text", async () => {
    const harness = setup(fakeHelper(), { classifier: byTitle });
    const reason = "One label; no rule changes; inspect the screen";
    const built = await harness.supervisor.intake.commission({
      title: "Rename a label",
      intent: intentOf("rename the label"),
      shape: { skipped_plan_because: reason },
    });
    expect(harness.tasks.get(built.taskId)?.shape?.skipped_plan_because).toBe(reason);
    expect(harness.events).toContainEqual({
      type: "gm_note",
      text: `Plan skipped for this work: ${reason}`,
    });
  });

  it("closes a declared step - plan or reproduce - as answered, with a feed line naming where it went", async () => {
    const planner = fakeHelper();
    const reproducer = fakeHelper();
    const harness = setup(planner, { helpers: [reproducer], classifier: byTitle });
    const { supervisor, tasks, workspace } = harness;
    const plan = await answered(harness, planner, "Plan the settings", true);
    const reproduce = await answered(harness, reproducer, "Reproduce the meter reset", true);

    for (const step of [plan, reproduce]) {
      expect(tasks.get(step.taskId)?.shape).toMatchObject({
        deliverable: "answer",
        internal_step: true,
      });
      const result = await supervisor.settling.done.close(step.key, { why: "answered" });
      expect(result.ok).toBe(true);
      expect(tasks.get(step.taskId)).toMatchObject({ status: "done", closedReason: "answered" });
      const closed = tasks.get(step.taskId) as TaskRecord;
      const close = tasks
        .timeline(step.taskId)
        .find((event) => (event.data as { reason?: string } | null)?.reason === "answered");
      const line = taskFeedLine(closed, close as TaskEvent);
      expect(line?.kind).toBe("ok");
      expect(line?.text).toBe(
        `Answered: its answer carries on in ${step.next.key} "${step.next.title}"`,
      );
      expect(line?.text).not.toContain("discard");
      expect((await supervisor.settling.done.close(step.key, { why: "answered" })).text).toContain(
        "already",
      );
    }
    // Their scratch copies go with them, like any answer task's.
    expect(workspace.removeTaskWorktree).toHaveBeenCalledTimes(2);
  });

  it("closes a step a live task waits on through a blocks link into that task, clearing the wait", async () => {
    const checker = fakeHelper();
    const builder = fakeHelper();
    const lateChecker = fakeHelper();
    const harness = setup(checker, { helpers: [builder, lateChecker], classifier: byTitle });
    const { supervisor, tasks } = harness;
    // An earlier task's shape: a check run for a build already under way, which
    // names no basis of the check, linked as a recorded wait.
    const check = await supervisor.intake.commission({
      title: "Reproduce the live cases on the meter",
      intent: stepIntent("run the live cases"),
      shape: { internal_step: true },
    });
    await tick();
    const build = await supervisor.intake.commission({
      title: "Implement the meter",
      intent: intentOf("build the meter"),
    });
    await tick();
    tasks.graph.link(check.taskId, build.taskId, "blocks", "gm");
    await reportAndIdle(checker, check.taskId, "checks: pass - ten of ten.");
    const checkKey = tasks.get(check.taskId)?.key ?? check.taskId;
    const buildKey = tasks.get(build.taskId)?.key ?? build.taskId;
    // A recorded wait holds the start and the merge until the step closes
    // (the person's choice A).
    expect(tasks.graph.blocking(check.taskId).map((row) => row.id)).toEqual([build.taskId]);
    expect(tasks.graph.blockerRefusal(build.taskId)?.tasks.map((row) => row.id)).toEqual([
      check.taskId,
    ]);

    const result = await supervisor.settling.done.close(checkKey, { why: "answered" });
    expect(result).toMatchObject({ ok: true });
    expect(result.text).toContain(`Its answer carries on in ${buildKey} "Implement the meter"`);
    const closed = tasks.get(check.taskId) as TaskRecord;
    expect(closed).toMatchObject({ status: "done", closedReason: "answered" });
    const close = tasks
      .timeline(check.taskId)
      .find((event) => (event.data as { reason?: string } | null)?.reason === "answered");
    expect(close?.data).toMatchObject({ waitedOnBy: build.taskId });
    const line = taskFeedLine(closed, close as TaskEvent);
    expect(line?.kind).toBe("ok");
    expect(line?.text).toBe(`Answered: its answer carries on in ${buildKey} "Implement the meter"`);
    // Done is what clears a wait: the build carries on, and nothing holds its merge.
    expect(tasks.graph.blockerRefusal(build.taskId)).toBeUndefined();
    expect(tasks.graph.waitingOn(build.taskId)).toEqual([]);
    expect(tasks.get(build.taskId)?.status).toBe("active");

    // A link to work that already closed carries the answer nowhere: the
    // step closes on its own report, never into the dropped task.
    const late = await supervisor.intake.commission({
      title: "Reproduce the live cases on the dock",
      intent: stepIntent("run the dock's live cases"),
      shape: { internal_step: true },
    });
    await tick();
    const gone = supervisor.intake.plan({
      title: "Fix the dock",
      intent: intentOf("fix the dock"),
    });
    tasks.graph.link(late.taskId, gone.id, "blocks", "gm");
    tasks.close(gone.id, { status: "dropped", reason: "cancelled", actor: "host" });
    await reportAndIdle(lateChecker, late.taskId, "checks: pass - eight of eight.");
    const closedLate = await supervisor.settling.done.close(late.taskId, { why: "answered" });
    expect(closedLate).toMatchObject({ ok: true });
    expect(closedLate.text).toContain("Its helper reported the answer");
    expect(closedLate.text).not.toContain("Fix the dock");
  });

  // An earlier task and DOP-60 reported their full answers,
  // which the GM passed on by a steer to a task already under way.
  // No task named them as basis, so answered was refused and the GM
  // discarded them, announcing two finished investigations as "dropped".
  it("closes a reported step nothing builds on as answered, never as a drop", async () => {
    const checker = fakeHelper();
    const harness = setup(checker, { classifier: byTitle });
    const { supervisor, tasks, cards } = harness;
    const check = await supervisor.intake.commission({
      title: "Check the card-maximize journey on main",
      intent: stepIntent("run the card-maximize journey on untouched main"),
      shape: { internal_step: true },
    });
    await tick();
    await reportAndIdle(
      checker,
      check.taskId,
      "Answer: main does not fail the same way. All five runs passed.",
    );
    const key = tasks.get(check.taskId)?.key ?? check.taskId;

    const result = await supervisor.settling.done.close(key, { why: "answered" });
    expect(result).toMatchObject({ ok: true });
    const closed = tasks.get(check.taskId) as TaskRecord;
    expect(closed).toMatchObject({ status: "done", closedReason: "answered" });
    const close = tasks
      .timeline(check.taskId)
      .find((event) => (event.data as { reason?: string } | null)?.reason === "answered");
    const line = taskFeedLine(closed, close as TaskEvent);
    expect(line).toMatchObject({ kind: "ok", text: "Answered: its helper reported the answer" });
    // No GM note announces it: an answer's close takes no sentence.
    expect(cards().filter((card) => card.taskId === check.taskId)).toEqual([]);
  });

  it("leaves an answer not declared a step - a repro or plan the person asked for - to his click", async () => {
    const reproducer = fakeHelper();
    const planner = fakeHelper();
    const harness = setup(reproducer, { helpers: [planner], classifier: byTitle });
    const { supervisor, tasks, cards, specs } = harness;
    const reproduce = await answered(harness, reproducer, "Reproduce the dock flicker", false);
    const plan = await answered(harness, planner, "Plan the dock", false);
    for (const asked of [reproduce, plan]) {
      expect(tasks.get(asked.taskId)?.shape?.internal_step).toBeUndefined();
      const refused = await supervisor.settling.done.close(asked.key, { why: "answered" });
      expect(refused).toMatchObject({ ok: false });
      expect(refused.text).toContain("the user asked for its answer");
      expect(tasks.get(asked.taskId)?.status).toBe("active");
    }
    specs[0]?.onCard?.({
      title: "The dock flicker reproduces",
      body: "<p>The dock flickers on resize.</p><ul><li>Seen three times.</li></ul>",
      actions: [
        { id: "leave", label: "Leave it" },
        { id: "fix", label: "Fix it", default: true },
      ],
    });
    await tick();
    const card = cards().find((entry) => entry.taskId === reproduce.taskId) as Card;
    specs[0]?.onReport?.("The decision is ready.");
    supervisor.cardActions.act(card.id, "fix");
    await tick();
    expect(tasks.get(reproduce.taskId)).toMatchObject({ status: "done", closedReason: "answered" });
  });

  it("refuses a step still working, one with no report, and one whose card is up, and closes a reported change", async () => {
    const working = fakeHelper();
    const unused = fakeHelper();
    const builder = fakeHelper();
    const carded = fakeHelper();
    const harness = setup(working, { helpers: [unused, builder, carded], classifier: byTitle });
    const { supervisor, tasks, specs } = harness;
    const step = { shape: { internal_step: true } };

    const busy = await supervisor.intake.commission({
      title: "Reproduce the drift",
      intent: stepIntent("reproduce the drift"),
      ...step,
    });
    await tick();
    const busyKey = tasks.get(busy.taskId)?.key ?? busy.taskId;
    supervisor.intake.plan({
      title: "Fix the drift",
      intent: intentOf("fix"),
      shape: { basis: busyKey },
    });
    const stillWorking = await supervisor.settling.done.close(busyKey, { why: "answered" });
    expect(stillWorking).toMatchObject({ ok: false });
    expect(stillWorking.text).toContain("its helper is still working");

    const lone = await supervisor.intake.commission({
      title: "Plan the rename",
      intent: stepIntent("plan the rename"),
      ...step,
    });
    await tick();
    unused.emit({ type: "turn_end", taskId: lone.taskId });
    unused.finishPrompt();
    await tick();
    expect(tasks.get(lone.taskId)?.outcome).toBeNull();
    const nobody = await supervisor.settling.done.close(
      tasks.get(lone.taskId)?.key ?? lone.taskId,
      { why: "answered" },
    );
    expect(nobody).toMatchObject({ ok: false });
    expect(nobody.text).toContain("its helper has not reported yet");

    // A reported change with nothing unmerged and no pull
    // request of its own closes as answered; no separate close refuses it.
    const change = await answered(harness, builder, "Implement the rename", true);
    expect(await supervisor.settling.done.close(change.key, { why: "answered" })).toMatchObject({
      ok: true,
    });

    const shown = await supervisor.intake.commission({
      title: "Reproduce the flash",
      intent: stepIntent("reproduce the flash"),
      ...step,
    });
    await tick();
    specs[3]?.onCard?.({
      title: "The flash reproduces",
      body: "<p>The screen flashes on wake.</p><ul><li>Seen twice.</li></ul>",
      actions: [
        { id: "leave", label: "Leave it" },
        { id: "fix", label: "Fix it", default: true },
      ],
    });
    await reportAndIdle(carded, shown.taskId, "reproduced: yes");
    const shownKey = tasks.get(shown.taskId)?.key ?? shown.taskId;
    supervisor.intake.plan({
      title: "Fix the flash",
      intent: intentOf("fix"),
      shape: { basis: shownKey },
    });
    const waiting = await supervisor.settling.done.close(shownKey, { why: "answered" });
    expect(waiting).toMatchObject({ ok: false });
    expect(waiting.text).toContain('its card "The flash reproduces" still asks the user');

    for (const id of [busy.taskId, lone.taskId, shown.taskId]) {
      expect(tasks.get(id)?.status).toBe("active");
    }
  });
});
