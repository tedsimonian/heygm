/**
 * A computer that cannot reach the provider (docs/inbox.md): the person's
 * "Start a task now to build it" on the Dec 22 session audit's finding 3. On
 * Dec 20 the GM's computer lost its network, every helper there
 * failed the same way, and each failure, each still-down and each recovery
 * woke the GM on its own: about 250 wakes for one outage. Each case
 * runs helpers through a real StudioSupervisor and its inbox
 * (tests/helpers/idleLadderHarness.ts) and reads the GM's wakes.
 */
import { describe, expect, it } from "vitest";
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
} from "../../../tests/helpers/studioHarness";

fakeStudioTimersEachTest();

/** The words the Claude client gave the failed studio turns on Dec 21, verbatim from the task record. */
const NO_DNS = "API Error: Can't reach the API server — check your internet or DNS (ENOTFOUND)";
/** The words Pi's Codex client gave the same night's failed studio turns, verbatim. */
const NO_CONNECT =
  "fetch failed: Connect Timeout Error (attempted address: chatgpt.com:443, timeout: 10000ms) (UND_ERR_CONNECT_TIMEOUT)";

describe("a computer that cannot reach the provider", () => {
  const { clock, clockedSetup, sweepWhenDue } = idleLadderHarness();

  const TITLES = ["Merge cards", "Test audit", "Docs pass"];

  /** Three helpers on this computer, each with guidance in flight. */
  async function threeHere() {
    const studio = TITLES.map(() => fakeHelper());
    const [first, ...rest] = studio as [FakeHelper, ...FakeHelper[]];
    const harness = wakesThroughInbox(clockedSetup(first, { helpers: rest }));
    const ids: string[] = [];
    for (const [index, helper] of studio.entries()) {
      const { taskId } = await harness.supervisor.intake.commission({
        title: TITLES[index] as string,
        intent: intentOf("Start"),
      });
      await settle();
      await endTurn(helper, taskId, "Done with step one.");
      ids.push(taskId);
    }
    for (const [index, helper] of studio.entries()) {
      await harness.supervisor.steer.steerHelper(ids[index] as string, "carry on");
      await settle();
      expect(helper.promptCalls.at(-1)).toContain("carry on");
    }
    return { ...harness, studio, ids };
  }

  const failedWakes = (ops: string[]) => ops.filter((op) => /failed( at the provider)?:/.test(op));
  const stillDown = (ops: string[]) =>
    ops.filter((op) => op.includes("is still failing at the provider after"));
  const recovered = (ops: string[]) => ops.filter((op) => op.includes("is answering again"));
  const backWakes = (ops: string[]) =>
    ops.filter((op) => op.includes("reached the provider again"));

  it("wakes the GM once for the computer, naming each helper waiting there", async () => {
    const { studio, ids, ops, tasks } = await threeHere();
    const [one, two, three] = ids as [string, string, string];

    await failTurn(studio[0] as FakeHelper, one, NO_DNS);
    await failTurn(studio[1] as FakeHelper, two, NO_CONNECT);
    await failTurn(studio[2] as FakeHelper, three, NO_DNS);

    expect(failedWakes(ops)).toEqual([
      `[gm-op] helper 1's turn on task ${one} "Merge cards" failed at the provider: ${NO_DNS}. This computer could not reach the provider. The other open helpers there wait on it too: task ${two} "Test audit", task ${three} "Docs pass". Until a turn there goes through, a helper's turn there that fails to reach the provider wakes you no more, and each failure stays on its task's timeline; the first turn there that goes through wakes you once, naming the helpers that go on. Nothing was set aside: the host keeps its guidance and retries it on its own, backing off to every 15 minutes, so do not resend it. You will hear when it answers again, and if it is still failing in 15 minutes. You can still steer or interrupt it.`,
    ]);
    expect(tasks.timeline(two).some((event) => event.text === `hit a problem: ${NO_CONNECT}`)).toBe(
      true,
    );
    expect(tasks.timeline(three).some((event) => event.text === `hit a problem: ${NO_DNS}`)).toBe(
      true,
    );
  });

  it("keeps later failures and still-down quiet, then names the helpers that go on once", async () => {
    const harness = await threeHere();
    const { studio, ids, ops, inbox } = harness;
    const [one, two, three] = ids as [string, string, string];
    for (const [index, id] of ids.entries())
      await failTurn(studio[index] as FakeHelper, id, NO_DNS);

    // The retries keep failing past the still-down bound: only the lane the
    // first wake named says it is still down.
    for (let retry = 0; retry < 3; retry++)
      for (const [index, id] of ids.entries()) {
        await sweepWhenDue(harness, id);
        await failTurn(studio[index] as FakeHelper, id, NO_DNS);
      }
    clock.now += minutes(16);
    harness.supervisor.watch.reconcileIdle(clock.now);
    await settle();
    expect(failedWakes(ops)).toHaveLength(1);
    expect(stillDown(ops)).toHaveLength(1);
    expect(stillDown(ops)[0]).toContain(`task ${one} "Merge cards"`);

    // The second helper's retry goes through: the others' kept guidance is
    // due at once and goes out, and the GM hears it once.
    await sweepWhenDue(harness, two);
    await endTurn(studio[1] as FakeHelper, two, "Carried on with the audit.");
    expect(backWakes(ops)).toEqual([
      `[gm-op] helper 2 on task ${two} "Test audit" reached the provider again from this computer, so its lost connection is over. The kept guidance of the other helpers that failed there goes out now: task ${one} "Merge cards", task ${three} "Docs pass". Their own recoveries wake you no more. A failure to reach the provider there wakes you again.`,
    ]);
    for (const id of [one, three])
      expect(inbox.allFor(id).every((row) => row.nextAttemptAt === null)).toBe(true);
    expect((studio[0] as FakeHelper).promptCalls.at(-1)).toContain("carry on");
    await endTurn(studio[0] as FakeHelper, one, "Carried on with the cards.");
    await endTurn(studio[2] as FakeHelper, three, "Carried on with the docs.");
    expect(recovered(ops)).toEqual([]);
    expect(
      harness.tasks
        .timeline(three)
        .some((event) => event.text.startsWith("Answering again after 4 failed tries")),
    ).toBe(true);

    // The next outage there is heard again.
    await harness.supervisor.steer.steerHelper(three, "one more step");
    await settle();
    await failTurn(studio[2] as FakeHelper, three, NO_CONNECT);
    expect(failedWakes(ops)).toHaveLength(2);
    expect(failedWakes(ops)[1]).toContain(`task ${three} "Docs pass" failed at the provider`);
  });

  it("sends again the carry-on of a helper whose own turn failed there", async () => {
    const { studio, ids, ops } = await threeHere();
    const [one, two, three] = ids as [string, string, string];
    // The third helper's guidance went through before the outage; a turn
    // its client began on its own, such as after a background command
    // ended, then fails, and the host keeps a carry-on for it.
    await endTurn(studio[2] as FakeHelper, three, "Carried on.");
    await failTurn(studio[0] as FakeHelper, one, NO_DNS);
    (studio[2] as FakeHelper).emit({ type: "continuation_started" });
    await settle();
    (studio[2] as FakeHelper).emit({ type: "continuation_ended", error: NO_DNS });
    await settle();
    expect(failedWakes(ops)).toHaveLength(1);
    const prompts = (studio[2] as FakeHelper).promptCalls.length;

    await endTurn(studio[1] as FakeHelper, two, "Carried on with the audit.");
    expect(backWakes(ops)).toEqual([
      `[gm-op] helper 2 on task ${two} "Test audit" reached the provider again from this computer, so its lost connection is over. The kept guidance of the other helpers that failed there goes out now: task ${one} "Merge cards", task ${three} "Docs pass". Their own recoveries wake you no more. A failure to reach the provider there wakes you again.`,
    ]);
    await settle();
    expect((studio[2] as FakeHelper).promptCalls).toHaveLength(prompts + 1);
    expect((studio[2] as FakeHelper).promptCalls.at(-1)).toContain("this turn is the app's retry");
  });

  it("keeps each helper's own wake for a failure the provider answered", async () => {
    const { studio, ids, ops } = await threeHere();
    for (const [index, id] of ids.entries())
      await failTurn(studio[index] as FakeHelper, id, "upstream 529 overloaded");
    expect(failedWakes(ops)).toHaveLength(3);
    expect(failedWakes(ops).join("\n")).not.toContain("could not reach the provider");
  });
});
