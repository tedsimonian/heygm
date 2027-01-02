import { describe, expect, it, vi } from "vitest";
import {
  fakeClockEachTest,
  notifyProse,
  setup,
  tick,
  toolsOf,
} from "../../../tests/helpers/gmHarness";
import { GM_RECIPIENT, InboxStore } from "../storage/inboxStore";
import type { TypedWake } from "./wakes";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeClockEachTest();

/*
 * A plan, "Per action", on the person's ask that a message that is
 * not theirs is never treated as theirs: each action takes the authority of
 * the one source it names, whatever else shares its turn.
 */

const WORDS = "hold the merge until the docs land";

type Harness = ReturnType<typeof setup>;

const askOf = (f: Harness, words: string) =>
  f.tasks.capture.listAsks().find((ask) => ask.text === words)?.id;

const end = async (f: Harness) => {
  f.session.emitTurnEnd("Done.");
  f.session.resolveNextPrompt();
  await tick();
};

describe("a steer takes the person's words only from the message it names", () => {
  // The person's words steered into a report's turn
  // left the GM's steer recorded as not theirs, so it never held a
  // kept merge.
  it.each([
    ["names the steered message", "named", true],
    ["names no message", "", false],
  ] as const)("a steer that %s is recorded with personWords %s", async (_, naming, expected) => {
    const f = setup({
      silent: true,
      seedTasks: [
        { id: "t1", title: "Ship the docs", status: "idle", sessionFile: "/tmp/t1.jsonl" },
      ],
    });
    const steerHelper = vi.spyOn(f.supervisor.steer, "steerHelper");
    notifyProse(
      f.db,
      f.agent,
      "[gm-op] helper 1 reported on task t1: the docs are drafted.",
      "helper-report",
      "t1",
    );
    await tick();
    expect(f.session.prompts).toHaveLength(1);
    await f.agent.converse(WORDS);
    expect(f.session.steers).toHaveLength(1);
    f.session.readSteers();
    await tick();
    const ask_id = naming === "named" ? askOf(f, WORDS) : "";
    await toolsOf(f.specs)
      .get("steer_helper")
      ?.execute("s1", { task_id: "t1", message: "Hold the merge until the docs land.", ask_id });
    const source = steerHelper.mock.calls.at(-1)?.[3];
    expect(source?.personWords).toBe(expected);
    await end(f);
  });
});

/** A helper's report on t1 passing on the person's words the host read. */
function relayedReport(): TypedWake {
  return {
    facts: {
      kind: "report",
      task: { id: "t1", title: "Find the Acme MCP address" },
      helper: "helper",
      excerpt: "The address is found.",
      filed: [],
      cards: [],
      personWords: { text: "give me the filled-in form for Acme EU", at: Date.now() },
    },
  } as unknown as TypedWake;
}

describe("relayed words and a click keep their own authority beside another source", () => {
  const EU = { kind: "mcp", name: "Acme EU", runs: "https://eu.mcp.acme.example/mcp" };
  const view = { integrations: [], addable: [{ kind: "mcp", name: "MCP server" }] };

  // The hands card a relayed ask asks for goes up only on the action that
  // names that report; the notice beside it lends it nothing and takes
  // nothing from it.
  it("offers the hands card only on the action naming the report that relays the words", async () => {
    const f = setup({
      seedTasks: [{ id: "t1", title: "Find the Acme MCP address", status: "idle" }],
    });
    f.agent.bindAppDispatch(
      async (channel) => (channel === "gm:integrations:list" ? view : true) as never,
    );
    const inbox = new InboxStore(f.db);
    inbox.enqueueWake(GM_RECIPIENT, relayedReport(), "helper-report", "t1");
    inbox.enqueueWake(GM_RECIPIENT, "[gm-op] the nightly sweep found nothing", "agent");
    f.agent.pokeInbox();
    await vi.advanceTimersByTimeAsync(3_100);
    await tick();
    expect(f.session.prompts).toHaveLength(1);
    // app_change answers a refusal its consent read meets in words.
    const add = async (named: Record<string, unknown>) =>
      (
        await toolsOf(f.specs)
          .get("app_change")
          ?.execute("add", {
            action: "integration-add",
            value: EU,
            evidence: "give me the filled-in form for Acme EU",
            ...named,
          })
      )?.content[0]?.text ?? "";
    const titles = () => f.supervisor.cards.snapshot().map((card) => card.title);
    // The report grants what the notice does not, so the host picks neither;
    // work answering none of the person's messages takes the least they give.
    expect(await add({})).toContain("several sources that carry different authority");
    expect(await add({ ask_id: "" })).toMatch(/^This action stays with the user in Settings\./);
    expect(titles()).toEqual([]);
    await add({ origin: f.tasks.get("t1")?.key });
    expect(titles()).toEqual(["Add Acme EU"]);
    await end(f);
  });

  // A review, G1: an action naming an earlier turn's message beside
  // the report's origin takes the report's authority, which the hands card
  // shows and the least the sources give does not.
  it("gives an action naming an earlier message and the report the report's hands card", async () => {
    const f = setup({
      seedTasks: [{ id: "t1", title: "Find the Acme MCP address", status: "idle" }],
    });
    f.agent.bindAppDispatch(
      async (channel) => (channel === "gm:integrations:list" ? view : true) as never,
    );
    const earlierWords = "keep the integration list tidy";
    await f.agent.converse(earlierWords);
    const earlier = askOf(f, earlierWords);
    await toolsOf(f.specs).get("create_task")?.execute("file", {
      title: "Tidy the integration list",
      goal: "The integration list holds only servers in use.",
      user_words: earlierWords,
      ask_id: earlier,
    });
    await end(f);
    const inbox = new InboxStore(f.db);
    inbox.enqueueWake(GM_RECIPIENT, relayedReport(), "helper-report", "t1");
    inbox.enqueueWake(GM_RECIPIENT, "[gm-op] the nightly sweep found nothing", "agent");
    f.agent.pokeInbox();
    await vi.advanceTimersByTimeAsync(3_100);
    await tick();
    expect(f.session.prompts.at(-1)).not.toContain(earlierWords);
    const add = async (named: Record<string, unknown>) =>
      (
        await toolsOf(f.specs)
          .get("app_change")
          ?.execute("add", {
            action: "integration-add",
            value: EU,
            evidence: "give me the filled-in form for Acme EU",
            ...named,
          })
      )?.content[0]?.text ?? "";
    const titles = () => f.supervisor.cards.snapshot().map((card) => card.title);
    expect(await add({ ask_id: earlier })).toContain(
      "several sources that carry different authority",
    );
    expect(titles()).toEqual([]);
    await add({ ask_id: earlier, origin: f.tasks.get("t1")?.key });
    expect(titles()).toEqual(["Add Acme EU"]);
    await end(f);
  });

  // A click is that card's choice: the person's message steered into its
  // turn gives an action naming the message the person's typed authority,
  // and the click keeps its own for the action naming the card.
  it("keeps a click's choice beside the person's message steered into its turn", async () => {
    const f = setup({ silent: true });
    const calls: unknown[][] = [];
    f.agent.bindAppDispatch(async (channel, args, actor) => {
      calls.push([channel, args, actor]);
      return true as never;
    });
    const card = f.supervisor.addGmCard({
      title: "The work is blocked",
      body: "<p>Retry the work or use an on demand model.</p>",
      actions: [
        { id: "retry", label: "Try again", default: true },
        { id: "premium", label: "Try an on demand model" },
      ],
    });
    f.supervisor.cardActions.act(card, "premium");
    await tick();
    expect(f.session.prompts).toHaveLength(1);
    await f.agent.converse("and turn notifications off");
    expect(f.session.steers).toHaveLength(1);
    f.session.readSteers();
    await tick();
    const change = async (named: Record<string, unknown>) =>
      (
        await toolsOf(f.specs)
          .get("app_change")
          ?.execute("n", {
            action: "notifications",
            value: { enabled: false },
            evidence: "turn notifications off",
            ...named,
          })
      )?.content[0]?.text ?? "";
    const wakes = () =>
      calls
        .filter((call) => call[0] === "gm:settings:notifications:set")
        .map((call) => (call[2] as { wake?: string }).wake);
    // Left to the turn beside the person's message, the host refuses before the change runs.
    await expect(change({})).rejects.toThrow("name the one this action answers");
    expect(wakes()).toEqual([]);
    await change({ ask_id: askOf(f, "and turn notifications off") });
    await change({ origin: card });
    expect(wakes()).toEqual(["person", "person-choice"]);
    await end(f);
  });
});
