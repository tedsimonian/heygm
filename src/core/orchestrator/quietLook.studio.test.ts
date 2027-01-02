/**
 * The quiet look under a real supervisor (docs/report-sort.md, "The quiet
 * look"), from the approved plan's build part and the try-quiet-look
 * check's three musts: a look keeps the check-back and the gate that times
 * it, it neither ends the idle episode nor starts the stall clock again,
 * and its one-line reply reaches neither the record nor the GM. A
 * report in a look makes it an ordinary turn.
 */

import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { placedEventSchema } from "@shared/work";
import { describe, expect, it } from "vitest";
import { type Frame, framedPlaced, through } from "../../../tests/helpers/framedLink";
import {
  failTurn,
  idleLadderHarness,
  minutes,
  settle,
  wakesThroughInbox,
} from "../../../tests/helpers/idleLadderHarness";
import {
  endTurn,
  type FakeHelper,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  workComputer,
} from "../../../tests/helpers/studioHarness";
import { seedDelivery } from "../../../tests/helpers/taskDelivery";
import type { AppDatabase } from "../storage/db";
import { UsageStore } from "../storage/usageStore";

fakeStudioTimersEachTest();

const LOOK_WORDS = "Nothing new has arrived; this message only keeps your conversation ready.";
const WAITING_FOR = "the release run";
const MINI = "studio-mac-mini";
const HEAD = "4f1c2a9e7b3d5c8a0e6f2b1d9c7a5e3f1b0d8c6a";

describe("the quiet look (docs/report-sort.md)", () => {
  const { clock, hostClock, clockedSetup } = idleLadderHarness();

  /** One Claude request: it begins now and reads or writes the cache as given. */
  function request(
    helper: FakeHelper,
    taskId: string,
    counts: { cacheRead: number; cacheWrite: number },
  ) {
    helper.emit({ type: "request_started" });
    return () =>
      helper.emit({
        type: "turn_end",
        taskId,
        usage: { input: 6, output: 38, ...counts, cacheLifetime: "1h" },
      });
  }

  /**
   * A decision question's ledger row as the decision service records it,
   * under the helper's task id and naming the question, at the size issue
   * #2123's live measurement found for Haiku 5.5's steady review on a
   * subscription: its instruction read back and the rest written, for the
   * lifetime given.
   */
  function questionRow(
    db: AppDatabase,
    taskId: string,
    question: string,
    cacheLifetime: "1h" | "5m",
  ): void {
    new UsageStore(db).record({
      taskId,
      accountId: "acct_claude",
      model: { provider: CLAUDE_PROVIDER_ID, id: "claude-haiku-5-5" },
      usage: { input: 3, output: 6, cacheRead: 735, cacheWrite: 5_018, cacheLifetime },
      question,
      at: hostClock(),
    });
  }

  /** An action review's row: the reviewer writes the five-minute lifetime. */
  function reviewRow(db: AppDatabase, taskId: string): void {
    questionRow(db, taskId, "action-review", "5m");
  }

  /**
   * A Claude helper that reported a check-back 90 minutes out, its turn's
   * last request begun at `start`; `reviewed`, that request follows a shell
   * call the action reviewer read first.
   */
  async function waiting(personWait?: { reason: string }, reviewed = false) {
    const helper = fakeHelper({
      model: { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-5-5" },
    });
    const h = wakesThroughInbox(clockedSetup(helper, { usageLedger: { at: hostClock } }));
    const { taskId } = await h.supervisor.intake.commission({
      title: "Release",
      intent: intentOf("Publish the release once its run passes"),
    });
    await settle();
    if (reviewed) {
      request(helper, taskId, { cacheRead: 0, cacheWrite: 41_200 })();
      reviewRow(h.db, taskId);
    }
    const start = clock.now;
    const ended = request(
      helper,
      taskId,
      reviewed ? { cacheRead: 41_200, cacheWrite: 30 } : { cacheRead: 0, cacheWrite: 41_200 },
    );
    h.specs[0]?.onReport?.("The release run is still going.", undefined, {
      ...(personWait
        ? { wait: personWait }
        : { checkBack: { minutes: 90, waitingFor: WAITING_FOR } }),
    });
    ended();
    await endTurn(helper, taskId);
    // Waiting on the person, it waits for its change's checks too, which the check watch times.
    if (personWait)
      seedDelivery(h.tasks, taskId, {
        headSha: HEAD,
        ciWatch: { head: HEAD, since: start, nextAt: start + minutes(240), tries: 0 },
      });
    const record = () => h.tasks.get(taskId);
    const kept = () => ({
      checkBack: record()?.delivery?.checkBack,
      gate: record()?.gate,
      idleSince: record()?.idleSince,
      recoveryRung: record()?.recoveryRung,
      recoveryAt: record()?.recoveryAt,
      personWait: record()?.delivery?.personWait,
    });
    const steers = () => h.tasks.timeline(taskId).filter((event) => event.kind === "steered");
    const looks = () => helper.promptCalls.filter((text) => text.includes(LOOK_WORDS));
    const tick = async (at: number) => {
      clock.now = start + at;
      h.supervisor.watch.reconcileIdle(clock.now);
      h.supervisor.watch.sendQuietLooks();
      await settle();
    };
    return { ...h, helper, taskId, start, record, kept, steers, looks, tick };
  }

  it("goes once inside the window and leaves the check-back, its gate and the idle episode as they were", async () => {
    const h = await waiting();
    const before = h.kept();
    expect(before.checkBack?.waitingFor).toBe(WAITING_FOR);
    expect(before.gate?.kind).toBe("at-time");
    const reports = h.tasks.timeline(h.taskId).filter((event) => event.kind === "report").length;
    const sorts = h.sorts.length;
    const ops = h.ops.length;
    const steers = h.steers().length;

    await h.tick(minutes(49));
    expect(h.looks()).toHaveLength(0);
    await h.tick(minutes(54));
    expect(h.looks()).toHaveLength(1);
    expect(h.looks()[0]).toContain(`You still wait for your check-back: "${WAITING_FOR}"`);
    expect(h.looks()[0]).toContain("in about 36 minutes");
    // The look's turn runs: a second tick in the same window sends nothing.
    await h.tick(minutes(55));
    expect(h.looks()).toHaveLength(1);

    const ended = request(h.helper, h.taskId, { cacheRead: 41_200, cacheWrite: 30 });
    ended();
    await endTurn(h.helper, h.taskId, "Waiting.");

    expect(h.kept()).toEqual(before);
    expect(h.tasks.timeline(h.taskId).filter((event) => event.kind === "report")).toHaveLength(
      reports,
    );
    expect(h.sorts).toHaveLength(sorts);
    expect(h.ops).toHaveLength(ops);
    // No steered event: none shows on the timeline or counts as the GM acting.
    expect(h.steers()).toHaveLength(steers);
    expect(h.record()?.activity).toBe("idle");

    // Its ledger row names the look; the next look would come 50 minutes on,
    // past the check-back's own time, so none goes before the check-back wakes it.
    const [newest] = new UsageStore(h.db).cacheReadings(h.taskId, 5);
    expect(newest?.quietLook).not.toBeNull();
    expect(newest?.requestStartedAt).toBe(h.start + minutes(55));
    await h.tick(minutes(64));
    await h.tick(minutes(89) + 59_000);
    expect(h.looks()).toHaveLength(1);
    expect(h.helper.promptCalls).toHaveLength(2);
    expect(h.ops).toHaveLength(ops);

    clock.now = h.start + minutes(91);
    await h.supervisor.watch.sweepGates(clock.now);
    await settle();
    expect(h.helper.promptCalls).toHaveLength(3);
    expect(h.helper.promptCalls.at(-1)).toContain(WAITING_FOR);
  });

  // An earlier task's intent, kept for issue #2123: the action reviewer's rows share
  // the helper's task id and now write the five-minute lifetime, which is
  // the reviewer's own conversation and never the helper's.
  it("still goes when the action reviewer wrote a five-minute row in the helper's turn", async () => {
    const h = await waiting(undefined, true);
    // The review's row names its question, so the look reads only the helper's two requests.
    expect(
      new UsageStore(h.db).cacheReadings(h.taskId, 5).map((reading) => reading.cacheLifetime),
    ).toEqual(["1h", "1h"]);
    await h.tick(minutes(49));
    expect(h.looks()).toHaveLength(0);
    await h.tick(minutes(54));
    expect(h.looks()).toHaveLength(1);
  });

  // An earlier task's side finding (b): a decision question asked about the task
  // while its helper waits, such as Check existing tasks reading its tags,
  // lands in the ledger after the helper's last request, and a question
  // that keeps the client's one-hour lifetime looked like that request.
  it("still goes when a decision question about the task lands after the helper's last request", async () => {
    const h = await waiting();
    clock.now = h.start + minutes(10);
    questionRow(h.db, h.taskId, "task-tags", "1h");
    await h.tick(minutes(49));
    expect(h.looks()).toHaveLength(0);
    await h.tick(minutes(54));
    expect(h.looks()).toHaveLength(1);
    expect(h.looks()[0]).toContain(`You still wait for your check-back: "${WAITING_FOR}"`);
  });

  it("becomes an ordinary turn when the helper reports in it", async () => {
    const h = await waiting();
    const sorts = h.sorts.length;
    await h.tick(minutes(54));
    expect(h.looks()).toHaveLength(1);
    const ended = request(h.helper, h.taskId, { cacheRead: 41_200, cacheWrite: 30 });
    h.specs[0]?.onReport?.("The release run failed; I am looking at its log.");
    ended();
    await endTurn(h.helper, h.taskId);

    expect(h.record()?.delivery?.checkBack).toBeUndefined();
    expect(h.record()?.gate ?? null).toBeNull();
    expect(h.sorts.length).toBeGreaterThan(sorts);
  });

  it("drops a look its provider failed, waking nobody and keeping the wait", async () => {
    const h = await waiting();
    const before = h.kept();
    const ops = h.ops.length;
    await h.tick(minutes(54));
    expect(h.looks()).toHaveLength(1);
    await failTurn(h.helper, h.taskId, "upstream 529");

    expect(h.inbox.allFor(h.taskId)).toEqual([]);
    expect(h.kept()).toEqual(before);
    expect(h.ops).toHaveLength(ops);
  });

  it("keeps a person wait while the check watch times the change's checks", async () => {
    const h = await waiting({ reason: "Read the release notes" });
    // The idle ladder moves on its own clock under a person wait; the look is read against
    // the record as the ladder left it at the look's own minute.
    clock.now = h.start + minutes(54);
    h.supervisor.watch.reconcileIdle(clock.now);
    await settle();
    const before = h.kept();
    expect(before.personWait?.reason).toBe("Read the release notes");
    h.supervisor.watch.sendQuietLooks();
    await settle();
    expect(h.looks()).toHaveLength(1);
    expect(h.looks()[0]).toContain("the checks on your change, which the app watches");
    const ended = request(h.helper, h.taskId, { cacheRead: 41_200, cacheWrite: 30 });
    ended();
    await endTurn(h.helper, h.taskId, "Waiting.");
    expect(h.kept()).toEqual(before);
  });

  it("drops a look an update paused, leaving no row, note, feed line or restart watch", async () => {
    const h = await waiting();
    const before = h.kept();
    const ops = h.ops.length;
    const timeline = h.tasks.timeline(h.taskId).length;
    const events = h.events.length;
    h.helper.stopSafely = async () => "stopped";
    await h.tick(minutes(54));
    expect(h.looks()).toHaveLength(1);
    const saving = h.supervisor.updates.saveForUpdate();
    await settle();
    expect(h.inbox.allFor(h.taskId).filter((row) => row.facts?.kind === "turn-resumed")).toEqual(
      [],
    );
    await endTurn(h.helper, h.taskId, "Waiting.");
    expect(await saving).toBe("saved");
    expect(h.supervisor.updates.resumingAfterUpdate()).toEqual([]);
    h.supervisor.updates.releaseUpdate();
    await settle();

    expect(h.inbox.allFor(h.taskId)).toEqual([]);
    expect(h.helper.promptCalls).toHaveLength(2);
    expect(h.kept()).toEqual(before);
    expect(h.ops).toHaveLength(ops);
    expect(h.tasks.timeline(h.taskId)).toHaveLength(timeline);
    expect(h.events.slice(events).filter((event) => event.type === "gm_note")).toEqual([]);
  });

  it("goes from the home to a helper on a computer that runs work, read from the rows its events record", async () => {
    const helper = fakeHelper({
      model: { provider: CLAUDE_PROVIDER_ID, id: "claude-opus-5-5" },
    });
    const h = wakesThroughInbox(
      clockedSetup(helper, {
        usageLedger: { at: hostClock },
        machines: workComputer(MINI, "Studio Mac mini", {
          servingAccount: () => undefined,
          folders: () => ({
            work: "/Users/mini/heygm/work",
            sessions: "/Users/mini/heygm/work/sessions",
            evidence: "/Users/mini/heygm/work/evidence",
            temp: "/Users/mini/heygm/work/temp",
          }),
        }),
      }),
    );
    const { taskId } = await h.supervisor.intake.commission({
      title: "Release",
      intent: intentOf("Publish the release once its run passes"),
    });
    await settle();
    h.tasks.placement.setDevice(taskId, MINI);
    const frames: Frame[] = [];
    const placed = framedPlaced(taskId, frames);
    through(helper, placed);
    // The computer's events, as its link carries them to the home.
    const there = (event: unknown) => placed.take(placedEventSchema.parse(event));
    const start = clock.now;
    await there({ type: "request_started" });
    h.specs[0]?.onReport?.("The release run is still going.", undefined, {
      checkBack: { minutes: 90, waitingFor: WAITING_FOR },
    });
    await there({
      type: "turn_end",
      taskId,
      usage: { input: 6, output: 38, cacheRead: 0, cacheWrite: 41_200, cacheLifetime: "1h" },
    });
    await endTurn(helper, taskId);
    const [newest] = new UsageStore(h.db).cacheReadings(taskId, 5);
    expect(newest).toMatchObject({ cacheLifetime: "1h", requestStartedAt: start });

    clock.now = start + minutes(54);
    h.supervisor.watch.sendQuietLooks();
    await settle();
    const looks = frames.filter(
      (frame) => frame.channel === "gm:session:prompt" && frame.text.includes(LOOK_WORDS),
    );
    expect(looks).toHaveLength(1);
  });
});
